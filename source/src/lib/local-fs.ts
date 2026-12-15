"use client";

/**
 * Direct in-place Local Device File System Access API manager.
 * Persists FileSystemDirectoryHandle / FileSystemFileHandle in IndexedDB so users
 * can re-authorize permissions cleanly across reloads WITHOUT copying huge media files.
 */

export interface ScannedLocalFile {
  file: File;
  relativePath: string;
  handle: FileSystemFileHandle;
}

const HANDLE_DB_NAME = "use_player_handles_db";
const HANDLE_STORE = "handles";
const MAX_LOCAL_URLS = 60;

// Fast in-memory cache backed by IndexedDB persistence
const directoryHandles = new Map<string, FileSystemDirectoryHandle>();
const fileHandlesByPath = new Map<string, FileSystemFileHandle>();
const localBlobUrls = new Map<string, string>();

type FsPermissionDescriptor = { mode?: "read" | "readwrite" };
type ExtendedHandle = FileSystemDirectoryHandle & {
  queryPermission?: (desc?: FsPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (desc?: FsPermissionDescriptor) => Promise<PermissionState>;
  entries?: () => AsyncIterable<[string, FileSystemHandle]>;
};

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export function isSingleFilePickerSupported(): boolean {
  return typeof window !== "undefined" && "showOpenFilePicker" in window;
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(HANDLE_STORE)) {
        req.result.createObjectStore(HANDLE_STORE, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function persistHandle(key: string, handle: FileSystemHandle): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, "readwrite");
      tx.objectStore(HANDLE_STORE).put({ key, handle, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
  }
}

async function loadPersistedHandle<T extends FileSystemHandle>(key: string): Promise<T | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openHandleDb();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(HANDLE_STORE, "readonly");
      const req = tx.objectStore(HANDLE_STORE).get(key);
      req.onsuccess = () => resolve((req.result?.handle as T) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function cacheLocalUrl(key: string, url: string) {
  if (localBlobUrls.has(key)) {
    const old = localBlobUrls.get(key)!;
    if (old !== url) URL.revokeObjectURL(old);
    localBlobUrls.delete(key);
  }
  localBlobUrls.set(key, url);
  while (localBlobUrls.size > MAX_LOCAL_URLS) {
    const first = localBlobUrls.keys().next().value as string | undefined;
    if (!first) break;
    const oldUrl = localBlobUrls.get(first);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    localBlobUrls.delete(first);
  }
}

export async function pickLocalDirectory(
  mode: "read" | "readwrite" = "readwrite",
  id?: string
): Promise<FileSystemDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) return null;
  try {
    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: { mode?: "read" | "readwrite"; id?: string; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;
    return await picker({ mode, id: id ? id.slice(0, 32) : undefined });
  } catch {
    return null;
  }
}

export async function pickSingleLocalFile(
  multiple = false
): Promise<Array<{ file: File; handle: FileSystemFileHandle }>> {
  if (!isSingleFilePickerSupported()) return [];
  try {
    const picker = (window as unknown as {
      showOpenFilePicker: (opts?: { multiple?: boolean }) => Promise<FileSystemFileHandle[]>;
    }).showOpenFilePicker;
    const handles = await picker({ multiple });
    const out: Array<{ file: File; handle: FileSystemFileHandle }> = [];
    for (const h of handles) {
      const f = await h.getFile();
      out.push({ file: f, handle: h });
    }
    return out;
  } catch {
    return [];
  }
}

export function registerDirectoryHandle(linkedDirId: string, handle: FileSystemDirectoryHandle) {
  directoryHandles.set(linkedDirId, handle);
  void persistHandle(`dir:${linkedDirId}`, handle);
}

export function registerFileHandle(key: string, handle: FileSystemFileHandle) {
  fileHandlesByPath.set(key, handle);
  void persistHandle(`file:${key}`, handle);
}

export async function getDirectoryHandle(linkedDirId: string): Promise<FileSystemDirectoryHandle | null> {
  const mem = directoryHandles.get(linkedDirId);
  if (mem) return mem;
  const persisted = await loadPersistedHandle<FileSystemDirectoryHandle>(`dir:${linkedDirId}`);
  if (persisted) {
    directoryHandles.set(linkedDirId, persisted);
    return persisted;
  }
  return null;
}

export function isDirectoryHandleActive(linkedDirId: string): boolean {
  return directoryHandles.has(linkedDirId);
}

export function getActiveLinkedDirIds(): string[] {
  return Array.from(directoryHandles.keys());
}

export async function queryDirectoryPermission(
  linkedDirId: string,
  mode: "read" | "readwrite" = "read"
): Promise<PermissionState | "missing"> {
  const handle = await getDirectoryHandle(linkedDirId);
  if (!handle) return "missing";
  const ext = handle as ExtendedHandle;
  if (!ext.queryPermission) return "granted";
  try {
    return await ext.queryPermission({ mode });
  } catch {
    return "prompt";
  }
}

export async function ensureHandlePermission(
  handle: FileSystemDirectoryHandle,
  mode: "read" | "readwrite" = "read"
): Promise<boolean> {
  const ext = handle as ExtendedHandle;
  if (!ext.queryPermission) return true;
  const current = await ext.queryPermission({ mode });
  if (current === "granted") return true;
  if (ext.requestPermission) {
    const res = await ext.requestPermission({ mode });
    return res === "granted";
  }
  return false;
}

export async function reauthorizeDirectory(
  linkedDirId: string,
  mode: "read" | "readwrite" = "read"
): Promise<boolean> {
  const handle = await getDirectoryHandle(linkedDirId);
  if (!handle) return false;
  return ensureHandlePermission(handle, mode);
}

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "$RECYCLE.BIN", "System Volume Information", "__MACOSX"]);

export async function scanDirectoryRecursive(
  dirHandle: FileSystemDirectoryHandle,
  linkedDirId: string,
  prefix = "",
  maxFiles = 500,
  results: ScannedLocalFile[] = []
): Promise<ScannedLocalFile[]> {
  if (results.length >= maxFiles) return results;
  const ext = dirHandle as ExtendedHandle;
  if (!ext.entries) return results;

  for await (const [name, handle] of ext.entries()) {
    if (results.length >= maxFiles) break;
    if (name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${name}` : name;

    if (handle.kind === "directory") {
      if (SKIP_DIRS.has(name)) continue;
      await scanDirectoryRecursive(handle as FileSystemDirectoryHandle, linkedDirId, rel, maxFiles, results);
    } else if (handle.kind === "file") {
      try {
        const fh = handle as FileSystemFileHandle;
        const f = await fh.getFile();
        const key = `${linkedDirId}::${rel}`;
        fileHandlesByPath.set(key, fh);
        results.push({ file: f, relativePath: rel, handle: fh });
      } catch {
        // skip unreadable file
      }
    }
  }
  return results;
}

async function resolveFileHandleByRelativePath(
  linkedDirId: string,
  relativePath: string
): Promise<FileSystemFileHandle | null> {
  const dir = await getDirectoryHandle(linkedDirId);
  if (!dir) return null;
  const ok = await ensureHandlePermission(dir, "read");
  if (!ok) return null;
  const parts = relativePath.split("/").filter(Boolean);
  let cur: FileSystemDirectoryHandle = dir;
  for (let i = 0; i < parts.length - 1; i++) {
    cur = await cur.getDirectoryHandle(parts[i], { create: false });
  }
  return cur.getFileHandle(parts[parts.length - 1], { create: false });
}

export async function getLocalFileObjectUrl(
  linkedDirId: string,
  relativePath: string
): Promise<string | null> {
  const key = `${linkedDirId}::${relativePath}`;
  const cached = localBlobUrls.get(key);
  if (cached) return cached;

  let fh: FileSystemFileHandle | null = fileHandlesByPath.get(key) || null;
  if (!fh) {
    fh = await loadPersistedHandle<FileSystemFileHandle>(`file:${key}`);
  }
  if (!fh) {
    try {
      fh = await resolveFileHandleByRelativePath(linkedDirId, relativePath);
      if (fh) fileHandlesByPath.set(key, fh);
    } catch {
      return null;
    }
  }
  if (!fh) return null;
  try {
    const file = await fh.getFile();
    const url = URL.createObjectURL(file);
    cacheLocalUrl(key, url);
    return url;
  } catch {
    return null;
  }
}

export async function saveTextToLocalFile(
  linkedDirId: string,
  relativePath: string,
  content: string
): Promise<boolean> {
  try {
    const fh = await resolveFileHandleByRelativePath(linkedDirId, relativePath);
    if (!fh) return false;
    const writable = await fh.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export interface ClientMediaMeta {
  thumbnailBlob: Blob | null;
  width: number | null;
  height: number | null;
  durationSec: number;
}

export async function extractClientThumbnail(
  file: File,
  category?: string
): Promise<ClientMediaMeta> {
  const cat = category || (file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "other");

  if (cat === "image" || file.type.startsWith("image/")) {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        resolve({ thumbnailBlob: null, width: null, height: null, durationSec: 0 });
      }, 4000);
      img.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement("canvas");
          const max = 360;
          const ratio = Math.min(max / Math.max(img.width, 1), max / Math.max(img.height, 1), 1);
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              resolve({ thumbnailBlob: blob, width: img.width || null, height: img.height || null, durationSec: 0 });
            },
            "image/jpeg",
            0.8
          );
        } catch {
          URL.revokeObjectURL(url);
          resolve({ thumbnailBlob: null, width: img.width || null, height: img.height || null, durationSec: 0 });
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve({ thumbnailBlob: null, width: null, height: null, durationSec: 0 });
      };
      img.src = url;
    });
  }

  if (cat === "video" || file.type.startsWith("video/")) {
    return new Promise((resolve) => {
      const video = document.createElement("video");
      const url = URL.createObjectURL(file);
      let done = false;
      const finish = (meta: ClientMediaMeta) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(meta);
      };
      const timer = setTimeout(() => finish({ thumbnailBlob: null, width: null, height: null, durationSec: 0 }), 4500);
      video.muted = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        if (video.videoWidth > 0) {
          video.currentTime = Math.min(2, dur * 0.25 || 0.2);
        } else {
          finish({ thumbnailBlob: null, width: null, height: null, durationSec: dur });
        }
      };
      video.onseeked = () => {
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 400;
          canvas.height = Math.round((video.videoHeight / Math.max(video.videoWidth, 1)) * 400) || 225;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => finish({ thumbnailBlob: blob, width: video.videoWidth || null, height: video.videoHeight || null, durationSec: dur }),
            "image/jpeg",
            0.78
          );
        } catch {
          finish({ thumbnailBlob: null, width: video.videoWidth || null, height: video.videoHeight || null, durationSec: dur });
        }
      };
      video.onerror = () => finish({ thumbnailBlob: null, width: null, height: null, durationSec: 0 });
      video.src = url;
    });
  }

  if (cat === "audio" || file.type.startsWith("audio/")) {
    const dur = await extractClientDuration(file);
    return { thumbnailBlob: null, width: null, height: null, durationSec: dur };
  }

  return { thumbnailBlob: null, width: null, height: null, durationSec: 0 };
}

export async function extractClientDuration(file: File): Promise<number> {
  if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) return 0;
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = (sec: number) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) ? sec : 0);
    };
    const timer = setTimeout(() => finish(0), 3000);
    el.preload = "metadata";
    el.onloadedmetadata = () => finish(el.duration || 0);
    el.onerror = () => finish(0);
    el.src = url;
  });
}

export function clearLocalBlobCache() {
  for (const url of localBlobUrls.values()) {
    URL.revokeObjectURL(url);
  }
  localBlobUrls.clear();
}
