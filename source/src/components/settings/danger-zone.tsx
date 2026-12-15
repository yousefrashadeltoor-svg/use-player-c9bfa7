"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronDown, Cookie, Database, FolderLock, HardDrive, Loader2, Package, RefreshCw, Trash2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useMediaStore } from "@/store/use-media-store";
import { formatBytes } from "@/lib/utils";
import { IDB_FILES_DB, IDB_HANDLES_DB, grantList, grantRemove, idbClearFiles, idbDeleteFile, queryGrantPermission } from "@/lib/idb-files";

interface IdbInfo {
  name: string;
  version: number;
  stores: Array<{ name: string; count: number }>;
}
interface OpfsEntry {
  path: string;
  name: string;
  kind: "file" | "directory";
  size: number;
}
interface GrantRow {
  key: string;
  name: string;
  kind: "directory" | "file";
  grantedAt: number;
  permission: PermissionState | "unknown";
  linkedCount: number;
}

async function listOpfs(dir: FileSystemDirectoryHandle, prefix = ""): Promise<OpfsEntry[]> {
  const out: OpfsEntry[] = [];
  // @ts-expect-error async iterator
  for await (const [name, handle] of dir.entries()) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "file") {
      const f = await (handle as FileSystemFileHandle).getFile();
      out.push({ path, name, kind: "file", size: f.size });
    } else {
      out.push({ path, name, kind: "directory", size: 0 });
      out.push(...(await listOpfs(handle as FileSystemDirectoryHandle, path)));
    }
  }
  return out;
}

async function removeOpfsPath(path: string) {
  const parts = path.split("/");
  let dir = await navigator.storage.getDirectory();
  for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i]);
  await dir.removeEntry(parts[parts.length - 1], { recursive: true });
}

export function DangerZone() {
  const { media, playback, loadLibrary, deleteMedia } = useMediaStore();
  const isAr = playback.language === "ar";

  const [idbs, setIdbs] = useState<IdbInfo[]>([]);
  const [idbFiles, setIdbFiles] = useState<Array<{ id: string; name: string; size: number; type: string }>>([]);
  const [opfs, setOpfs] = useState<OpfsEntry[]>([]);
  const [opfsSupported, setOpfsSupported] = useState(true);
  const [cookies, setCookies] = useState<string[]>([]);
  const [lsKeys, setLsKeys] = useState<Array<{ key: string; size: number }>>([]);
  const [caches_, setCaches] = useState<Array<{ name: string; count: number }>>([]);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ idb: true, opfs: false, cookies: false, ls: false, cache: false, grants: true });
  const [wipeText, setWipeText] = useState("");

  const refresh = useCallback(async () => {
    // IndexedDB
    try {
      const dbs = (await indexedDB.databases?.()) || [];
      const infos: IdbInfo[] = [];
      for (const d of dbs) {
        if (!d.name) continue;
        const info: IdbInfo = { name: d.name, version: d.version || 0, stores: [] };
        await new Promise<void>((resolve) => {
          const req = indexedDB.open(d.name as string);
          req.onsuccess = () => {
            const db = req.result;
            const names = Array.from(db.objectStoreNames);
            if (names.length === 0) {
              infos.push(info);
              db.close();
              return resolve();
            }
            const tx = db.transaction(names, "readonly");
            let pending = names.length;
            names.forEach((n) => {
              const c = tx.objectStore(n).count();
              c.onsuccess = () => {
                info.stores.push({ name: n, count: c.result });
                if (--pending === 0) {
                  infos.push(info);
                  db.close();
                  resolve();
                }
              };
              c.onerror = () => {
                if (--pending === 0) {
                  infos.push(info);
                  db.close();
                  resolve();
                }
              };
            });
          };
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
        });
      }
      setIdbs(infos);
    } catch {
      setIdbs([]);
    }
    // our blob files
    try {
      const db = await new Promise<IDBDatabase | null>((resolve) => {
        const r = indexedDB.open(IDB_FILES_DB, 1);
        r.onupgradeneeded = () => {
          if (!r.result.objectStoreNames.contains("files")) r.result.createObjectStore("files", { keyPath: "key" });
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => resolve(null);
      });
      if (db) {
        const rows = await new Promise<Array<{ key: string; name: string; size: number; type: string }>>((resolve) => {
          const q = db.transaction("files", "readonly").objectStore("files").getAll();
          q.onsuccess = () => resolve((q.result || []) as Array<{ key: string; name: string; size: number; type: string }>);
          q.onerror = () => resolve([]);
        });
        setIdbFiles(rows.map((r) => ({ id: r.key, name: r.name, size: r.size, type: r.type })));
        db.close();
      }
    } catch {
      setIdbFiles([]);
    }
    // OPFS
    try {
      if (navigator.storage?.getDirectory) {
        setOpfsSupported(true);
        const root = await navigator.storage.getDirectory();
        setOpfs(await listOpfs(root));
      } else setOpfsSupported(false);
    } catch {
      setOpfs([]);
    }
    // Cookies & localStorage
    setCookies(document.cookie ? document.cookie.split(";").map((c) => c.trim()).filter(Boolean) : []);
    const ls: Array<{ key: string; size: number }> = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) ls.push({ key: k, size: (localStorage.getItem(k) || "").length });
    }
    setLsKeys(ls);
    // Cache storage
    try {
      if ("caches" in window) {
        const names = await caches.keys();
        const rows: Array<{ name: string; count: number }> = [];
        for (const n of names) {
          const c = await caches.open(n);
          rows.push({ name: n, count: (await c.keys()).length });
        }
        setCaches(rows);
      }
    } catch {
      setCaches([]);
    }
    // Access grants
    try {
      const list = await grantList();
      const rows: GrantRow[] = [];
      for (const g of list) {
        const perm = await queryGrantPermission(g.handle as FileSystemHandle, "read").catch(() => "unknown" as const);
        const linkedCount = g.key.startsWith("dir:")
          ? media.filter((m) => m.linkedDirId === g.key.slice(4)).length
          : media.filter((m) => m.id === g.key.slice(5)).length;
        rows.push({ key: g.key, name: g.name, kind: g.kind, grantedAt: g.grantedAt, permission: perm, linkedCount });
      }
      setGrants(rows);
    } catch {
      setGrants([]);
    }
  }, [media]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const totalIdbBytes = idbFiles.reduce((a, f) => a + f.size, 0);
  const totalOpfsBytes = opfs.reduce((a, f) => a + f.size, 0);

  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const deleteIdbFile = async (id: string) => {
    setBusy(true);
    await idbDeleteFile(id);
    const linked = media.find((m) => m.id === id);
    if (linked) await deleteMedia(linked.id, true);
    toast.success(isAr ? "تم حذف الملف من IndexedDB ومن المكتبة" : "Deleted from IndexedDB and library");
    setBusy(false);
    await refresh();
    await loadLibrary(true);
  };

  const deleteOpfs = async (entry: OpfsEntry) => {
    setBusy(true);
    try {
      await removeOpfsPath(entry.path);
      const linked = media.find((m) => m.opfsPath === entry.path || (m.opfsPath || "").endsWith(entry.path));
      if (linked) await deleteMedia(linked.id, true);
      toast.success(isAr ? "تم حذف العنصر من OPFS" : "Removed from OPFS");
    } catch {
      toast.error(isAr ? "تعذر الحذف" : "Delete failed");
    }
    setBusy(false);
    await refresh();
  };

  const deleteCookie = (c: string) => {
    const name = c.split("=")[0];
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    toast.success(isAr ? `حُذفت الكوكي ${name}` : `Cookie ${name} removed`);
    void refresh();
  };

  const deleteLs = (key: string) => {
    localStorage.removeItem(key);
    void refresh();
  };

  const deleteCache = async (name: string) => {
    await caches.delete(name);
    void refresh();
  };

  const revokeGrant = async (g: GrantRow) => {
    setBusy(true);
    await grantRemove(g.key);
    toast.success(
      isAr
        ? `سُحبت صلاحية «${g.name}» — اختفى ${g.linkedCount} ملف من التطبيق (الملفات الأصلية لم تُمس)`
        : `Revoked "${g.name}" — ${g.linkedCount} files hidden (originals untouched)`
    );
    setBusy(false);
    await refresh();
    await loadLibrary(true);
  };

  const regrant = async (g: GrantRow) => {
    setBusy(true);
    const { grantGet } = await import("@/lib/idb-files");
    const handle = await grantGet<FileSystemHandle>(g.key);
    if (handle) {
      const h = handle as FileSystemHandle & { requestPermission?: (d: { mode: string }) => Promise<PermissionState> };
      const res = await h.requestPermission?.({ mode: "read" });
      if (res === "granted") toast.success(isAr ? "تم تجديد الصلاحية" : "Permission renewed");
    }
    setBusy(false);
    await refresh();
    await loadLibrary(true);
  };

  const wipeEverything = async () => {
    if (wipeText !== "DELETE") return;
    setBusy(true);
    await idbClearFiles();
    await grantRemove("__none__");
    for (const g of await grantList()) await grantRemove(g.key);
    try {
      if (navigator.storage?.getDirectory) {
        const root = await navigator.storage.getDirectory();
        for (const n of ["use_player_media", "use_player_covers", "musicbox_media", "musicbox_covers"]) {
          await root.removeEntry(n, { recursive: true }).catch(() => {});
        }
      }
    } catch {
      /* ignore */
    }
    localStorage.clear();
    sessionStorage.clear();
    if ("caches" in window) for (const n of await caches.keys()) await caches.delete(n);
    for (const db of ((await indexedDB.databases?.()) || [])) if (db.name) indexedDB.deleteDatabase(db.name);
    toast.success(isAr ? "تم مسح بيانات التطبيق المحلية بالكامل" : "All local app data wiped");
    setWipeText("");
    setBusy(false);
    setTimeout(() => window.location.reload(), 600);
  };

  const Section = ({ id, icon: Icon, title, count, bytes, children }: { id: string; icon: React.ComponentType<{ className?: string }>; title: string; count: string; bytes?: string; children: React.ReactNode }) => (
    <div className="overflow-hidden rounded-2xl border border-rose-500/20 bg-rose-500/[0.03]">
      <button type="button" onClick={() => toggle(id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start hover:bg-rose-500/5">
        <span className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 text-rose-300" />
          <span className="text-sm font-bold">{title}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] tabular-nums text-white/70">{count}</span>
          {bytes && <span className="font-mono text-[10px] text-white/45">{bytes}</span>}
        </span>
        <ChevronDown className={`h-4 w-4 text-white/50 transition-transform ${open[id] ? "rotate-180" : ""}`} />
      </button>
      {open[id] && <div className="space-y-1.5 border-t border-rose-500/15 p-3">{children}</div>}
    </div>
  );

  const Row = ({ label, sub, onDelete, extra }: { label: string; sub?: string; onDelete?: () => void; extra?: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/25 px-3 py-2 text-xs">
      <div className="min-w-0">
        <p className="truncate font-medium text-white/90" dir="auto">{label}</p>
        {sub && <p className="truncate font-mono text-[10px] text-white/45">{sub}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {extra}
        {onDelete && (
          <button type="button" disabled={busy} onClick={onDelete} className="rounded-lg border border-rose-400/30 bg-rose-500/15 px-2 py-1 text-[10px] text-rose-200 hover:bg-rose-500/25 disabled:opacity-40">
            <Trash2 className="inline h-3 w-3" /> {isAr ? "حذف" : "Delete"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
        <div className="text-xs leading-relaxed text-white/80">
          <p className="font-bold text-rose-200">{isAr ? "منطقة الإعدادات الخطرة" : "Danger zone"}</p>
          <p>
            {isAr
              ? "هنا تتصفح كل البيانات التي يخزنها التطبيق في جميع أنواع التخزين وتحذفها. أي حذف لملف مخزن يحذف مرجعه من المكتبة أيضًا، ولا توجد بيانات يتيمة. سحب صلاحية مجلد يخفي ملفاته من التطبيق فقط دون حذفها من جهازك."
              : "Browse and delete everything the app stores in every storage type. Deleting a stored file also removes its library entry. Revoking a folder grant hides its files without touching your originals."}
          </p>
        </div>
        <button type="button" onClick={() => void refresh()} className="ms-auto rounded-lg p-2 text-white/60 hover:bg-white/10" title="Refresh">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={isAr ? "IndexedDB (ملفات)" : "IndexedDB files"} value={`${idbFiles.length}`} sub={formatBytes(totalIdbBytes)} />
        <Stat label="OPFS" value={opfsSupported ? `${opfs.filter((e) => e.kind === "file").length}` : "—"} sub={formatBytes(totalOpfsBytes)} />
        <Stat label={isAr ? "صلاحيات وصول" : "Access grants"} value={`${grants.length}`} sub={`${grants.reduce((a, g) => a + g.linkedCount, 0)} ${isAr ? "ملف مرتبط" : "linked files"}`} />
        <Stat label={isAr ? "عناصر المكتبة" : "Library items"} value={`${media.filter((m) => !m.isTrashed).length}`} sub={isAr ? "نشطة" : "active"} />
      </div>

      <Section id="grants" icon={KeyRound} title={isAr ? "صلاحيات الوصول المحفوظة (IndexedDB)" : "Saved access grants (IndexedDB)"} count={`${grants.length}`}>
        {grants.length === 0 && <p className="p-3 text-center text-[11px] text-white/45">{isAr ? "لا توجد صلاحيات محفوظة. اربط مجلدًا أو ملفًا من الاستيراد." : "No saved grants. Link a folder or file from Import."}</p>}
        {grants.map((g) => (
          <Row
            key={g.key}
            label={`${g.kind === "directory" ? "📁" : "📄"} ${g.name}`}
            sub={`${g.key} · ${g.linkedCount} ${isAr ? "ملف" : "files"} · ${new Date(g.grantedAt).toLocaleString()} · ${g.permission}`}
            extra={g.permission !== "granted" ? (
              <button type="button" onClick={() => void regrant(g)} className="rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-1 text-[10px] text-sky-200">{isAr ? "تجديد" : "Renew"}</button>
            ) : null}
            onDelete={() => void revokeGrant(g)}
          />
        ))}
      </Section>

      <Section id="idb" icon={Database} title={isAr ? "قواعد IndexedDB" : "IndexedDB databases"} count={`${idbs.length}`}>
        {idbs.map((d) => (
          <div key={d.name} className="rounded-xl border border-white/8 bg-black/25 p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-white/90">{d.name} <span className="text-white/40">v{d.version}</span></span>
              {(d.name === IDB_FILES_DB || d.name === IDB_HANDLES_DB || d.name.startsWith("use_player")) && (
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] text-sky-200">USE PLAYER</span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {d.stores.map((s) => <span key={s.name} className="rounded bg-white/8 px-2 py-0.5 font-mono text-[10px] text-white/65">{s.name}: {s.count}</span>)}
            </div>
          </div>
        ))}
        <p className="pt-1 text-[10px] text-white/40">{isAr ? "الملفات المخزنة داخل IndexedDB:" : "Files stored in IndexedDB:"}</p>
        {idbFiles.length === 0 && <p className="p-2 text-center text-[11px] text-white/40">{isAr ? "لا توجد ملفات" : "No files"}</p>}
        {idbFiles.map((f) => (
          <Row key={f.id} label={f.name} sub={`${f.type} · ${formatBytes(f.size)} · ${f.id}`} onDelete={() => void deleteIdbFile(f.id)} />
        ))}
      </Section>

      <Section id="opfs" icon={HardDrive} title={isAr ? "نظام الملفات الخاص OPFS" : "Origin Private File System (OPFS)"} count={`${opfs.length}`} bytes={formatBytes(totalOpfsBytes)}>
        {!opfsSupported && <p className="p-2 text-[11px] text-white/45">OPFS {isAr ? "غير مدعوم في هذا المتصفح" : "unsupported"}</p>}
        {opfs.map((e) => (
          <Row key={e.path} label={`${e.kind === "directory" ? "📁" : "📄"} ${e.path}`} sub={e.kind === "file" ? formatBytes(e.size) : isAr ? "مجلد" : "directory"} onDelete={() => void deleteOpfs(e)} />
        ))}
      </Section>

      <Section id="cookies" icon={Cookie} title={isAr ? "ملفات الكوكيز" : "Cookies"} count={`${cookies.length}`}>
        {cookies.length === 0 && <p className="p-2 text-center text-[11px] text-white/40">{isAr ? "لا توجد كوكيز" : "No cookies"}</p>}
        {cookies.map((c) => <Row key={c} label={c.split("=")[0]} sub={c.slice(c.indexOf("=") + 1, c.indexOf("=") + 80)} onDelete={() => deleteCookie(c)} />)}
      </Section>

      <Section id="ls" icon={Package} title={isAr ? "التخزين المحلي (localStorage)" : "localStorage"} count={`${lsKeys.length}`}>
        {lsKeys.map((k) => <Row key={k.key} label={k.key} sub={formatBytes(k.size)} onDelete={() => deleteLs(k.key)} />)}
      </Section>

      <Section id="cache" icon={Package} title={isAr ? "ذاكرة Service Worker (Cache Storage)" : "Cache Storage"} count={`${caches_.length}`}>
        {caches_.map((c) => <Row key={c.name} label={c.name} sub={`${c.count} ${isAr ? "عنصر" : "entries"}`} onDelete={() => void deleteCache(c.name)} />)}
      </Section>

      <div className="space-y-2 rounded-2xl border border-rose-500/40 bg-rose-950/30 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-rose-200"><FolderLock className="h-4 w-4" /> {isAr ? "مسح كل بيانات التطبيق المحلية" : "Wipe all local app data"}</p>
        <p className="text-[11px] text-white/60">{isAr ? "يحذف ملفات IndexedDB وOPFS والصلاحيات والكوكيز وlocalStorage وCache. اكتب DELETE للتأكيد." : "Deletes IndexedDB files, OPFS, grants, cookies, localStorage and caches. Type DELETE to confirm."}</p>
        <div className="flex gap-2">
          <input value={wipeText} onChange={(e) => setWipeText(e.target.value)} placeholder="DELETE" dir="ltr" className="flex-1 rounded-xl border border-rose-500/30 bg-black/50 px-3 py-2 font-mono text-xs outline-none focus:border-rose-400" />
          <button type="button" disabled={wipeText !== "DELETE" || busy} onClick={() => void wipeEverything()} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-30">
            {isAr ? "مسح الكل" : "Wipe all"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <p className="text-[10px] text-white/50">{label}</p>
      <p className="text-xl font-black tabular-nums">{value}</p>
      {sub && <p className="font-mono text-[10px] text-white/40">{sub}</p>}
    </div>
  );
}
