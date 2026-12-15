"use client";

/**
 * Hybrid Browser Storage Engine: OPFS (Primary) + IndexedDB Fallback + LRU Object URL Manager.
 * Fixes missing-file OPFS errors, prevents Blob URL memory leaks, and supports file:// offline mode.
 */

const MEDIA_DIR = "use_player_media";
const COVERS_DIR = "use_player_covers";
const LEGACY_MEDIA_DIR = "musicbox_media";
const LEGACY_COVERS_DIR = "musicbox_covers";

const IDB_NAME = "use_player_blob_store";
const IDB_STORE = "files";
const MAX_OBJECT_URLS = 80;

export interface OpfsEntryInfo {
  name: string;
  path: string;
  sizeBytes: number;
  lastModified: number;
  type: string;
  backend: "opfs" | "indexeddb";
}

export interface StorageCapabilities {
  estimateSupported: boolean;
  opfsSupported: boolean;
  indexedDbSupported: boolean;
  fsAccessSupported: boolean;
  cacheApiSupported: boolean;
  swSupported: boolean;
  mediaSessionSupported: boolean;
  persisted: boolean;
  isFileProtocol: boolean;
}

export interface StorageEstimateInfo {
  supported: boolean;
  opfsSupported: boolean;
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
  opfsFileCount: number;
  opfsTotalBytes: number;
  capabilities: StorageCapabilities;
}

// LRU-bounded Object URL cache to prevent Aw, Snap! memory leaks
const objectUrlCache = new Map<string, string>();

function setCachedObjectUrl(key: string, url: string) {
  if (objectUrlCache.has(key)) {
    const prev = objectUrlCache.get(key)!;
    if (prev !== url) URL.revokeObjectURL(prev);
    objectUrlCache.delete(key);
  }
  objectUrlCache.set(key, url);
  while (objectUrlCache.size > MAX_OBJECT_URLS) {
    const oldestKey = objectUrlCache.keys().next().value as string | undefined;
    if (!oldestKey) break;
    const oldUrl = objectUrlCache.get(oldestKey);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    objectUrlCache.delete(oldestKey);
  }
}

export function revokeObjectUrlByKey(key: string) {
  const existing = objectUrlCache.get(key);
  if (existing) {
    URL.revokeObjectURL(existing);
    objectUrlCache.delete(key);
  }
}

export function revokeAllCachedObjectUrls() {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
}

export function isOpfsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "storage" in navigator &&
    typeof navigator.storage.getDirectory === "function"
  );
}

export function isIndexedDbSupported(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

export function getStorageCapabilities(): StorageCapabilities {
  if (typeof window === "undefined") {
    return {
      estimateSupported: false,
      opfsSupported: false,
      indexedDbSupported: false,
      fsAccessSupported: false,
      cacheApiSupported: false,
      swSupported: false,
      mediaSessionSupported: false,
      persisted: false,
      isFileProtocol: false,
    };
  }
  return {
    estimateSupported: typeof navigator !== "undefined" && !!navigator.storage?.estimate,
    opfsSupported: isOpfsSupported(),
    indexedDbSupported: isIndexedDbSupported(),
    fsAccessSupported: "showDirectoryPicker" in window,
    cacheApiSupported: "caches" in window,
    swSupported: typeof navigator !== "undefined" && "serviceWorker" in navigator,
    mediaSessionSupported: typeof navigator !== "undefined" && "mediaSession" in navigator,
    persisted: false,
    isFileProtocol: window.location.protocol === "file:",
  };
}

// IndexedDB Fallback Helpers
function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "path" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutFile(path: string, blob: Blob, name: string, type: string): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put({
      path,
      name,
      type,
      sizeBytes: blob.size,
      lastModified: Date.now(),
      blob,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetFile(path: string): Promise<File | null> {
  if (!isIndexedDbSupported()) return null;
  try {
    const db = await openBlobDb();
    return await new Promise<File | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(path);
      req.onsuccess = () => {
        const rec = req.result as { blob: Blob; name: string; type: string; lastModified: number } | undefined;
        if (!rec?.blob) return resolve(null);
        resolve(new File([rec.blob], rec.name || "media", { type: rec.type || rec.blob.type, lastModified: rec.lastModified }));
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbDeleteFile(path: string): Promise<boolean> {
  if (!isIndexedDbSupported()) return false;
  try {
    const db = await openBlobDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(path);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

async function idbListFiles(): Promise<OpfsEntryInfo[]> {
  if (!isIndexedDbSupported()) return [];
  try {
    const db = await openBlobDb();
    return await new Promise<OpfsEntryInfo[]>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as Array<{ path: string; name: string; sizeBytes: number; lastModified: number; type: string }>;
        resolve(
          rows.map((r) => ({
            path: r.path,
            name: r.name,
            sizeBytes: r.sizeBytes || 0,
            lastModified: r.lastModified || 0,
            type: r.type || "application/octet-stream",
            backend: "indexeddb",
          }))
        );
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function idbClearAll(): Promise<void> {
  if (!isIndexedDbSupported()) return;
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

async function getSubDir(dirName: string, create = true): Promise<FileSystemDirectoryHandle> {
  if (!isOpfsSupported()) {
    throw new Error("OPFS is not supported in this browser.");
  }
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(dirName, { create });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    const already = await navigator.storage.persisted();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function isStoragePersisted(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persisted) return false;
  try {
    return await navigator.storage.persisted();
  } catch {
    return false;
  }
}

export async function saveFileToOpfs(
  key: string,
  data: Blob | File | ArrayBuffer,
  bucket: "media" | "covers" = "media",
  onProgress?: (loaded: number, total: number) => void
): Promise<string> {
  const dirName = bucket === "covers" ? COVERS_DIR : MEDIA_DIR;
  const safeKey = key.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = `${dirName}/${safeKey}`;
  const blob = data instanceof Blob ? data : new Blob([data]);
  const fileName = data instanceof File ? data.name : safeKey;
  const fileType = data instanceof File ? data.type : blob.type || "application/octet-stream";

  let savedToOpfs = false;
  if (isOpfsSupported()) {
    try {
      const dir = await getSubDir(dirName, true);
      const fileHandle = await dir.getFileHandle(safeKey, { create: true });
      const writable = await fileHandle.createWritable();

      // Chunked stream write for large files + real progress reporting
      const chunkSize = 1024 * 1024; // 1MB chunks
      if (blob.size > chunkSize && typeof blob.slice === "function") {
        let offset = 0;
        while (offset < blob.size) {
          const end = Math.min(blob.size, offset + chunkSize);
          const chunk = blob.slice(offset, end);
          await writable.write(chunk);
          offset = end;
          onProgress?.(offset, blob.size);
        }
      } else {
        await writable.write(blob);
        onProgress?.(blob.size, blob.size);
      }
      await writable.close();
      savedToOpfs = true;
    } catch {
      savedToOpfs = false;
    }
  }

  // Always mirror smaller files or fallback when OPFS unavailable into IndexedDB for resilience
  if (!savedToOpfs || blob.size <= 35 * 1024 * 1024) {
    try {
      await idbPutFile(fullPath, blob, fileName, fileType);
      if (!savedToOpfs) {
        onProgress?.(blob.size, blob.size);
      }
    } catch {
      if (!savedToOpfs) {
        throw new Error("Both OPFS and IndexedDB storage failed to write file.");
      }
    }
  }

  revokeObjectUrlByKey(fullPath);
  return fullPath;
}

export async function readFileFromOpfs(opfsPath: string): Promise<File | null> {
  if (!opfsPath) return null;
  const [dirName, ...rest] = opfsPath.split("/");
  const fileName = rest.join("/");

  // 1. Check primary OPFS path + legacy musicbox_* directory names
  if (isOpfsSupported() && dirName && fileName) {
    const candidateDirs = [dirName];
    if (dirName === MEDIA_DIR) candidateDirs.push(LEGACY_MEDIA_DIR);
    if (dirName === LEGACY_MEDIA_DIR) candidateDirs.push(MEDIA_DIR);
    if (dirName === COVERS_DIR) candidateDirs.push(LEGACY_COVERS_DIR);
    if (dirName === LEGACY_COVERS_DIR) candidateDirs.push(COVERS_DIR);

    for (const d of candidateDirs) {
      try {
        const root = await navigator.storage.getDirectory();
        const dir = await root.getDirectoryHandle(d, { create: false });
        const fh = await dir.getFileHandle(fileName, { create: false });
        return await fh.getFile();
      } catch {
        // try next
      }
    }
  }

  // 2. Fallback to IndexedDB mirror store
  const fromIdb = await idbGetFile(opfsPath);
  if (fromIdb) return fromIdb;

  // 3. Try legacy IndexedDB key swap
  if (dirName === LEGACY_MEDIA_DIR) {
    return idbGetFile(`${MEDIA_DIR}/${fileName}`);
  }
  return null;
}

export async function getOpfsObjectUrl(opfsPath: string): Promise<string | null> {
  const cached = objectUrlCache.get(opfsPath);
  if (cached) {
    // Refresh LRU order
    objectUrlCache.delete(opfsPath);
    objectUrlCache.set(opfsPath, cached);
    return cached;
  }
  const file = await readFileFromOpfs(opfsPath);
  if (!file) return null;
  const url = URL.createObjectURL(file);
  setCachedObjectUrl(opfsPath, url);
  return url;
}

export async function deleteFileFromOpfs(opfsPath: string): Promise<boolean> {
  let deleted = false;
  if (isOpfsSupported()) {
    try {
      const [dirName, ...rest] = opfsPath.split("/");
      const fileName = rest.join("/");
      if (dirName && fileName) {
        const root = await navigator.storage.getDirectory();
        const dir = await root.getDirectoryHandle(dirName, { create: false });
        await dir.removeEntry(fileName);
        deleted = true;
      }
    } catch {
      // ignore
    }
  }
  const idbDeleted = await idbDeleteFile(opfsPath);
  revokeObjectUrlByKey(opfsPath);
  return deleted || idbDeleted;
}

export async function listOpfsFiles(): Promise<OpfsEntryInfo[]> {
  const entries: OpfsEntryInfo[] = [];
  const seen = new Set<string>();

  if (isOpfsSupported()) {
    for (const dirName of [MEDIA_DIR, COVERS_DIR, LEGACY_MEDIA_DIR, LEGACY_COVERS_DIR]) {
      try {
        const dir = await getSubDir(dirName, false);
        // @ts-expect-error - async iterator is standard on FileSystemDirectoryHandle
        for await (const [name, handle] of dir.entries()) {
          if (handle.kind === "file") {
            const f = await (handle as FileSystemFileHandle).getFile();
            const fullPath = `${dirName}/${name}`;
            seen.add(fullPath);
            entries.push({
              name,
              path: fullPath,
              sizeBytes: f.size,
              lastModified: f.lastModified,
              type: f.type || "application/octet-stream",
              backend: "opfs",
            });
          }
        }
      } catch {
        // directory doesn't exist
      }
    }
  }

  const idbEntries = await idbListFiles();
  for (const e of idbEntries) {
    if (!seen.has(e.path)) entries.push(e);
  }
  return entries.sort((a, b) => b.lastModified - a.lastModified);
}

export async function clearAllOpfsFiles(): Promise<void> {
  if (isOpfsSupported()) {
    const root = await navigator.storage.getDirectory();
    for (const dirName of [MEDIA_DIR, COVERS_DIR, LEGACY_MEDIA_DIR, LEGACY_COVERS_DIR]) {
      try {
        await root.removeEntry(dirName, { recursive: true });
      } catch {
        // ignore
      }
    }
  }
  await idbClearAll();
  revokeAllCachedObjectUrls();
}

export async function getStorageEstimateInfo(): Promise<StorageEstimateInfo> {
  const capabilities = getStorageCapabilities();
  let usageBytes = 0;
  let quotaBytes = 0;
  let persisted = false;

  if (capabilities.estimateSupported) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    } catch {
      // ignore
    }
    persisted = await isStoragePersisted();
  }
  capabilities.persisted = persisted;

  const files = await listOpfsFiles();
  const opfsTotalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);
  const usagePercent = quotaBytes > 0 ? Math.min(100, (usageBytes / quotaBytes) * 100) : 0;

  return {
    supported: capabilities.estimateSupported,
    opfsSupported: capabilities.opfsSupported,
    persisted,
    usageBytes,
    quotaBytes,
    usagePercent,
    opfsFileCount: files.length,
    opfsTotalBytes,
    capabilities,
  };
}
