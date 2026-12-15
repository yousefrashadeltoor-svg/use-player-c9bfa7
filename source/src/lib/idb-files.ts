"use client";

/**
 * Real file storage backed by IndexedDB (Blob storage) + persisted access grants.
 * - "files" store: imported media blobs (key = media id).
 * - "handles" store: File System Access handles (folders & single files) that the
 *   user explicitly granted. Deleting a grant hides its files from the library.
 */

export const IDB_FILES_DB = "use_player_files_db";
export const IDB_HANDLES_DB = "use_player_handles_db";
const FILES_STORE = "files";
const HANDLES_STORE = "handles";

export interface StoredBlobMeta {
  id: string;
  name: string;
  type: string;
  size: number;
  createdAt: number;
}

const urlCache = new Map<string, string>();
const MAX_URLS = 60;

function openDb(name: string, store: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(store)) {
        req.result.createObjectStore(store, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ---------- Blob files ----------

export async function idbSaveFile(
  id: string,
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const db = await openDbFiles();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, "readwrite");
    tx.objectStore(FILES_STORE).put({
      key: id,
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size,
      createdAt: Date.now(),
      blob: file,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted (quota?)"));
  });
  onProgress?.(file.size, file.size);
}

function openDbFiles() {
  return openDb(IDB_FILES_DB, FILES_STORE);
}

export async function idbGetFileObjectUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return cached;
  const db = await openDbFiles();
  const rec = await new Promise<{ blob: Blob; name: string; type: string } | undefined>((resolve) => {
    const req = db.transaction(FILES_STORE, "readonly").objectStore(FILES_STORE).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(undefined);
  });
  if (!rec?.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  urlCache.set(id, url);
  while (urlCache.size > MAX_URLS) {
    const first = urlCache.keys().next().value as string;
    URL.revokeObjectURL(urlCache.get(first)!);
    urlCache.delete(first);
  }
  return url;
}

export async function idbDeleteFile(id: string): Promise<void> {
  const url = urlCache.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    urlCache.delete(id);
  }
  const db = await openDbFiles();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(FILES_STORE, "readwrite");
    tx.objectStore(FILES_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function idbListFiles(): Promise<StoredBlobMeta[]> {
  const db = await openDbFiles();
  return new Promise((resolve) => {
    const req = db.transaction(FILES_STORE, "readonly").objectStore(FILES_STORE).getAll();
    req.onsuccess = () =>
      resolve(
        ((req.result || []) as Array<{ key: string; name: string; type: string; size: number; createdAt: number }>).map(
          (r) => ({ id: r.key, name: r.name, type: r.type, size: r.size, createdAt: r.createdAt })
        )
      );
    req.onerror = () => resolve([]);
  });
}

export async function idbClearFiles(): Promise<void> {
  urlCache.forEach((u) => URL.revokeObjectURL(u));
  urlCache.clear();
  const db = await openDbFiles();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(FILES_STORE, "readwrite");
    tx.objectStore(FILES_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

// ---------- Access grants (directory & file handles) ----------

export interface GrantRecord {
  key: string; // "dir:<id>" | "file:<mediaId>"
  handle: FileSystemDirectoryHandle | FileSystemFileHandle;
  name: string;
  kind: "directory" | "file";
  grantedAt: number;
}

export async function grantSave(key: string, handle: FileSystemHandle): Promise<void> {
  const db = await openDb(IDB_HANDLES_DB, HANDLES_STORE);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLES_STORE, "readwrite");
    tx.objectStore(HANDLES_STORE).put({
      key,
      handle,
      name: handle.name,
      kind: handle.kind,
      grantedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function grantGet<T extends FileSystemHandle>(key: string): Promise<T | null> {
  const db = await openDb(IDB_HANDLES_DB, HANDLES_STORE);
  return new Promise((resolve) => {
    const req = db.transaction(HANDLES_STORE, "readonly").objectStore(HANDLES_STORE).get(key);
    req.onsuccess = () => resolve((req.result?.handle as T) || null);
    req.onerror = () => resolve(null);
  });
}

export async function grantList(): Promise<GrantRecord[]> {
  const db = await openDb(IDB_HANDLES_DB, HANDLES_STORE);
  return new Promise((resolve) => {
    const req = db.transaction(HANDLES_STORE, "readonly").objectStore(HANDLES_STORE).getAll();
    req.onsuccess = () => resolve((req.result || []) as GrantRecord[]);
    req.onerror = () => resolve([]);
  });
}

export async function grantRemove(key: string): Promise<void> {
  const db = await openDb(IDB_HANDLES_DB, HANDLES_STORE);
  await new Promise<void>((resolve) => {
    const tx = db.transaction(HANDLES_STORE, "readwrite");
    tx.objectStore(HANDLES_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

/** Set of linked directory ids whose access grant still exists in IndexedDB. */
export async function activeDirectoryGrantIds(): Promise<Set<string>> {
  const grants = await grantList();
  return new Set(grants.filter((g) => g.key.startsWith("dir:")).map((g) => g.key.slice(4)));
}

export async function queryGrantPermission(handle: FileSystemHandle, mode: "read" | "readwrite" = "read"): Promise<PermissionState> {
  const h = handle as FileSystemHandle & { queryPermission?: (d: { mode: string }) => Promise<PermissionState> };
  if (!h.queryPermission) return "granted";
  try {
    return await h.queryPermission({ mode });
  } catch {
    return "prompt";
  }
}
