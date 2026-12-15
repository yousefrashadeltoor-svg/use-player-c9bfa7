"use client";

import { create } from "zustand";
import { toast } from "sonner";
import type {
  AiClientAction,
  AiCorpusStats,
  AiMessageRecord,
  AppTab,
  BookmarkRecord,
  DiagnosticIncident,
  FloatingWindowState,
  FolderItem,
  LinkedDirectoryRecord,
  MediaFileItem,
  PlaybackStateRecord,
  PlaylistItemRecord,
  RepeatMode,
} from "@/lib/types";
import { reportDiagnosticError } from "@/lib/diagnostics";
import {
  grantList,
  grantRemove,
  grantSave,
  idbDeleteFile,
  idbGetFileObjectUrl,
  idbSaveFile,
} from "@/lib/idb-files";
import { pickSingleLocalFile } from "@/lib/local-fs";

export interface ImportQueueItem {
  name: string;
  size: number;
  status: "pending" | "active" | "done" | "error";
}

export interface ImportProgressState {
  active: boolean;
  stage: string;
  currentFile: string;
  completedCount: number;
  totalCount: number;
  bytesLoaded: number;
  bytesTotal: number;
  speedBps: number;
  etaSec: number | null;
  percent: number;
}

let importCancelRequested = false;

let activeImportXhr: XMLHttpRequest | null = null;
import { detectCategory, EQ_PRESETS, getMediaStreamUrl } from "@/lib/utils";
import {
  deleteFileFromOpfs,
  getOpfsObjectUrl,
  isOpfsSupported,
  requestPersistentStorage,
  saveFileToOpfs,
} from "@/lib/opfs-storage";
import {
  extractClientThumbnail,
  getLocalFileObjectUrl,
  isFileSystemAccessSupported,
  pickLocalDirectory,
  registerDirectoryHandle,
  scanDirectoryRecursive,
} from "@/lib/local-fs";
import { audioDsp } from "@/lib/audio-engine";

export interface HistoryRecord {
  id: string;
  mediaFileId: string;
  playedAt: string;
  listenedSec: number;
  completed: boolean;
}

const DEFAULT_PLAYBACK: PlaybackStateRecord = {
  activeMediaId: null,
  activeVideoId: null,
  activeDocId: null,
  queueIds: [],
  currentPositionSec: 0,
  isPlaying: false,
  volume: 0.85,
  isMuted: false,
  volumeBoost: 100,
  playbackRate: 1.0,
  repeatMode: "off",
  abStartSec: null,
  abEndSec: null,
  shuffle: false,
  sleepTimerEndsAt: null,
  sleepTimerMode: "none",
  sleepTimerDurationMin: 0,
  crossfadeSec: 0,
  eqEnabled: true,
  eqPreset: "normal",
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  bassBoost: 0,
  trebleBoost: 0,
  reverbLevel: 0,
  virtualizer: 0,
  balance: 0,
  edgeLighting: true,
  brightness: 100,
  videoAspect: "fit",
  videoRotation: 0,
  videoMirror: false,
  subtitleSize: 18,
  subtitleOffset: 0,
  activeTab: "home",
  openWindows: [],
  playerBgUrl: "/images/player-bg.jpg",
  polarBgUrl: "/images/polar-bg.png",
  userName: "يوسف",
  language: "ar",
  gesturesEnabled: true,
  videoVolume: 0.9,
  videoMuted: false,
  appTheme: "classic-os",
  colorMix: "polar-ice",
  musicSkin: "original",
  videoSkin: "vidlux-cinema",
  visualizerStyle: "bars",
  progressBarStyle: "sleek",
  coverTransition: "smooth",
  customMix: { primary: "#38bdf8", secondary: "#6366f1", accent: "#a5f3fc" },
  aiThinkingMode: false,
  windowPositions: {},
  animationsEnabled: true,
  reducedMotion: false,
  fontScale: 1.0,
  offlineAutoCache: true,
  updatedAt: new Date().toISOString(),
};

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPatch: Partial<PlaybackStateRecord> = {};
let syncChannel: BroadcastChannel | null = null;

function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!syncChannel) {
    syncChannel = new BroadcastChannel("use_player_sync");
  }
  return syncChannel;
}

function schedulePersist(patch: Partial<PlaybackStateRecord>, immediate = false) {
  pendingPatch = { ...pendingPatch, ...patch };
  const flush = () => {
    const body = pendingPatch;
    pendingPatch = {};
    fetch("/api/playback-state", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => {});
  };
  if (persistTimer) clearTimeout(persistTimer);
  if (immediate) {
    flush();
  } else {
    persistTimer = setTimeout(flush, 350);
  }
}

interface MediaStoreState {
  initialized: boolean;
  isLoading: boolean;
  isImporting: boolean;
  importStatusText: string;
  importProgress: ImportProgressState;
  importQueue: ImportQueueItem[];
  activeDiagnostic: DiagnosticIncident | null;
  missingOpfsIds: string[];
  settingsOpen: boolean;
  settingsInitialTab: string;
  externalUrlModalOpen: boolean;
  studioMediaId: string | null;
  media: MediaFileItem[];
  folders: FolderItem[];
  playlists: PlaylistItemRecord[];
  bookmarks: BookmarkRecord[];
  linkedDirectories: LinkedDirectoryRecord[];
  history: HistoryRecord[];
  vaultUsage: { totalBytes: number; fileCount: number; coverBytes: number };
  playback: PlaybackStateRecord;

  // Live audio/video player runtime refs & state
  liveTimeSec: number;
  liveDurationSec: number;
  activeAudioUrl: string | null;
  playVideoAsAudio: boolean;
  resolvedUrls: Record<string, string>;
  seekRequestSec: number | null;

  // Navigation & modals
  selectedFolderId: string | null;
  selectedPlaylistId: string | null;
  selectedArtist: string | null;
  selectedAlbum: string | null;
  lightboxMediaId: string | null;
  editingMedia: MediaFileItem | null;
  searchQuery: string;
  commandPaletteOpen: boolean;
  importModalOpen: boolean;
  sleepTimerModalOpen: boolean;
  sidebarOpen: boolean;
  duplicateGroups: string[][];

  // AI Agent
  aiMessages: AiMessageRecord[];
  aiStats: AiCorpusStats | null;
  aiLoading: boolean;
  lastMatchedFiles: Array<{ id: string; title: string; category: string; artist: string; coverUrl: string | null }>;

  // Actions
  loadLibrary: (preserveRuntime?: boolean) => Promise<void>;
  loadAiHistory: () => Promise<void>;
  updatePlayback: (patch: Partial<PlaybackStateRecord>, immediate?: boolean) => void;
  setActiveTab: (tab: AppTab) => void;
  setLiveTime: (timeSec: number, durationSec?: number) => void;
  requestSeek: (sec: number) => void;
  clearSeekRequest: () => void;

  resolveMediaUrl: (item: MediaFileItem) => Promise<string | null>;
  playAudio: (item: MediaFileItem, customQueueIds?: string[], asVideoAudio?: boolean) => Promise<void>;
  openMedia: (item: MediaFileItem) => Promise<void>;
  togglePlayPause: () => void;
  playNext: () => Promise<void>;
  playPrev: () => Promise<void>;
  cycleRepeatMode: () => void;
  toggleShuffle: () => void;
  setSleepTimer: (mode: "none" | "duration" | "end_of_track", minutes?: number) => void;
  applyEqPreset: (presetKey: string) => void;

  // Floating taskbar windows
  toggleWindow: (type: FloatingWindowState["type"], title: string) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;

  // CRUD
  importFiles: (files: File[], mode: "vault" | "opfs" | "indexeddb", folderId?: string | null) => Promise<number>;
  linkFilesDirect: (folderId?: string | null) => Promise<number>;
  addStreamUrl: (title: string, url: string, category: "video" | "audio") => Promise<void>;
  linkDeviceFolder: (existingId?: string) => Promise<number>;
  updateMedia: (id: string, patch: Record<string, unknown>) => Promise<MediaFileItem | null>;
  uploadMediaCover: (id: string, file: File) => Promise<string | null>;
  uploadMediaSubtitle: (id: string, file: File) => Promise<string | null>;
  deleteMedia: (id: string, permanent?: boolean) => Promise<void>;
  restoreMedia: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  toggleFavorite: (item: MediaFileItem) => Promise<void>;

  createFolder: (name: string, parentId?: string | null, color?: string) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  createPlaylist: (name: string, description?: string) => Promise<void>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addToPlaylist: (playlistId: string, mediaId: string) => Promise<void>;
  removeFromPlaylist: (playlistId: string, mediaId: string) => Promise<void>;

  addBookmark: (mediaFileId: string, label: string, timestampSec?: number, pageNumber?: number | null) => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;

  runLibraryAction: (action: "organize_by_type" | "organize_by_artist" | "find_duplicates") => Promise<void>;

  // AI
  sendAiMessage: (message: string, attachedCoverUrl?: string | null) => Promise<void>;
  clearAiChat: () => Promise<void>;
  executeAiActions: (actions: AiClientAction[]) => Promise<void>;

  cancelImport: () => void;
  relinkMediaFile: (id: string, file: File) => Promise<boolean>;
  triggerDiagnostic: (code: string, extra?: { stage?: string; technicalReason?: string; exceptionName?: string; operation?: string }) => Promise<void>;
  dismissDiagnostic: () => void;
  explainDiagnosticInAi: (code: string) => Promise<void>;
  setSettingsOpen: (open: boolean, initialTab?: string) => void;
  setExternalUrlModalOpen: (open: boolean) => void;
  setStudioMediaId: (id: string | null) => void;
  saveWindowPosition: (key: string, x: number, y: number) => void;

  // Simple UI setters
  setSelectedFolderId: (id: string | null) => void;
  setSelectedPlaylistId: (id: string | null) => void;
  setSelectedArtist: (name: string | null) => void;
  setSelectedAlbum: (name: string | null) => void;
  setLightboxMediaId: (id: string | null) => void;
  setEditingMedia: (item: MediaFileItem | null) => void;
  setSearchQuery: (q: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setImportModalOpen: (open: boolean) => void;
  setSleepTimerModalOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
}

async function grantGetFile(mediaId: string): Promise<FileSystemFileHandle | null> {
  const { grantGet } = await import("@/lib/idb-files");
  return grantGet<FileSystemFileHandle>(`file:${mediaId}`);
}

/** Hide linked (device) files whose access grant was revoked. Nothing is deleted from the DB. */
async function filterByGrants(items: MediaFileItem[]): Promise<MediaFileItem[]> {
  if (!items.some((m) => m.storageMode === "local-handle" || m.storageMode === "local-file")) return items;
  const grants = await grantList();
  const dirIds = new Set(grants.filter((g) => g.key.startsWith("dir:")).map((g) => g.key.slice(4)));
  const fileIds = new Set(grants.filter((g) => g.key.startsWith("file:")).map((g) => g.key.slice(5)));
  return items.filter((m) => {
    if (m.storageMode === "local-handle") return !!m.linkedDirId && dirIds.has(m.linkedDirId);
    if (m.storageMode === "local-file") return fileIds.has(m.id);
    return true;
  });
}

export const useMediaStore = create<MediaStoreState>((set, get) => ({
  initialized: false,
  isLoading: true,
  isImporting: false,
  importStatusText: "",
  importQueue: [],
  importProgress: {
    active: false,
    stage: "",
    currentFile: "",
    completedCount: 0,
    totalCount: 0,
    bytesLoaded: 0,
    bytesTotal: 0,
    speedBps: 0,
    etaSec: null,
    percent: 0,
  },
  activeDiagnostic: null,
  missingOpfsIds: [],
  settingsOpen: false,
  settingsInitialTab: "general",
  externalUrlModalOpen: false,
  studioMediaId: null,
  media: [],
  folders: [],
  playlists: [],
  bookmarks: [],
  linkedDirectories: [],
  history: [],
  vaultUsage: { totalBytes: 0, fileCount: 0, coverBytes: 0 },
  playback: DEFAULT_PLAYBACK,

  liveTimeSec: 0,
  liveDurationSec: 0,
  activeAudioUrl: null,
  playVideoAsAudio: false,
  resolvedUrls: {},
  seekRequestSec: null,

  selectedFolderId: null,
  selectedPlaylistId: null,
  selectedArtist: null,
  selectedAlbum: null,
  lightboxMediaId: null,
  editingMedia: null,
  searchQuery: "",
  commandPaletteOpen: false,
  importModalOpen: false,
  sleepTimerModalOpen: false,
  sidebarOpen: false,
  duplicateGroups: [],

  aiMessages: [],
  aiStats: null,
  aiLoading: false,
  lastMatchedFiles: [],

  loadLibrary: async (preserveRuntime = false) => {
    try {
      const res = await fetch("/api/library", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch library");
      const data = await res.json();

      const current = get();
      let nextPlayback: PlaybackStateRecord = data.playbackState || DEFAULT_PLAYBACK;

      if (preserveRuntime && current.initialized) {
        nextPlayback = {
          ...nextPlayback,
          activeTab: current.playback.activeTab,
          isPlaying: current.playback.isPlaying,
          currentPositionSec: current.liveTimeSec || nextPlayback.currentPositionSec,
          openWindows: current.playback.openWindows,
        };
      } else {
        // Check if persistent sleep timer expired while the browser or device was shut down!
        if (
          nextPlayback.sleepTimerMode === "duration" &&
          nextPlayback.sleepTimerEndsAt &&
          nextPlayback.sleepTimerEndsAt <= Date.now()
        ) {
          nextPlayback = {
            ...nextPlayback,
            isPlaying: false,
            sleepTimerMode: "none",
            sleepTimerEndsAt: null,
            sleepTimerDurationMin: 0,
          };
          schedulePersist(
            { isPlaying: false, sleepTimerMode: "none", sleepTimerEndsAt: null, sleepTimerDurationMin: 0 },
            true
          );
          setTimeout(() => {
            toast.info(
              nextPlayback.language === "ar"
                ? "انتهى مؤقت النوم أثناء إغلاق التطبيق وتم إيقاف التشغيل تلقائياً."
                : "Your sleep timer finished while away — playback stayed paused."
            );
          }, 500);
        } else {
          // On initial reload, keep paused until user presses play (autoplay policies), while restoring exact position & track!
          nextPlayback = { ...nextPlayback, isPlaying: false };
        }
      }

      set({
        media: await filterByGrants(data.media || []),
        folders: data.folders || [],
        playlists: data.playlists || [],
        bookmarks: data.bookmarks || [],
        linkedDirectories: data.linkedDirectories || [],
        history: data.history || [],
        vaultUsage: data.vaultUsage || { totalBytes: 0, fileCount: 0, coverBytes: 0 },
        playback: nextPlayback,
        liveTimeSec: preserveRuntime ? current.liveTimeSec : nextPlayback.currentPositionSec,
        initialized: true,
        isLoading: false,
      });

      audioDsp.applyParams({
        eqEnabled: nextPlayback.eqEnabled,
        eqBands: nextPlayback.eqBands,
        bassBoost: nextPlayback.bassBoost,
        trebleBoost: nextPlayback.trebleBoost,
        reverbLevel: nextPlayback.reverbLevel,
        virtualizer: nextPlayback.virtualizer,
        balance: nextPlayback.balance,
        volumeBoost: nextPlayback.volumeBoost,
      });

      // Restore active audio URL if available and not yet resolved
      if (!preserveRuntime && nextPlayback.activeMediaId) {
        const active = (data.media as MediaFileItem[]).find((m) => m.id === nextPlayback.activeMediaId && !m.isTrashed);
        if (active && (active.storageMode === "vault" || active.storageMode === "stream" || active.storageMode === "opfs")) {
          const url = await get().resolveMediaUrl(active);
          if (url) {
            set({ activeAudioUrl: url, liveDurationSec: active.durationSec || 0 });
          }
        }
      }
    } catch (e) {
      console.error("loadLibrary error:", e);
      set({ isLoading: false, initialized: true });
    }
  },

  loadAiHistory: async () => {
    try {
      const res = await fetch("/api/ai/chat", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      set({ aiMessages: data.messages || [], aiStats: data.stats || null });
    } catch {
      // ignore
    }
  },

  updatePlayback: (patch, immediate = false) => {
    set((state) => {
      const next = { ...state.playback, ...patch, updatedAt: new Date().toISOString() };
      audioDsp.applyParams({
        eqEnabled: next.eqEnabled,
        eqBands: next.eqBands,
        bassBoost: next.bassBoost,
        trebleBoost: next.trebleBoost,
        reverbLevel: next.reverbLevel,
        virtualizer: next.virtualizer,
        balance: next.balance,
        volumeBoost: next.volumeBoost,
      });
      return { playback: next };
    });
    schedulePersist(patch, immediate);
    getSyncChannel()?.postMessage({ type: "PLAYBACK_PATCH", patch });
  },

  setActiveTab: (tab) => {
    get().updatePlayback({ activeTab: tab }, false);
    set({ sidebarOpen: false });
  },

  setLiveTime: (timeSec, durationSec) => {
    set((s) => ({
      liveTimeSec: timeSec,
      liveDurationSec: durationSec !== undefined && Number.isFinite(durationSec) && durationSec > 0 ? durationSec : s.liveDurationSec,
    }));
  },

  requestSeek: (sec) => set({ seekRequestSec: Math.max(0, sec) }),
  clearSeekRequest: () => set({ seekRequestSec: null }),

  resolveMediaUrl: async (item) => {
    if (item.storageMode === "vault") {
      return getMediaStreamUrl(item.id);
    }
    if (item.storageMode === "stream") {
      return item.streamUrl || null;
    }
    const cached = get().resolvedUrls[item.id];
    if (cached) return cached;

    if (item.storageMode === "indexeddb") {
      const url = await idbGetFileObjectUrl(item.id);
      if (url) {
        set((s) => ({ resolvedUrls: { ...s.resolvedUrls, [item.id]: url } }));
        return url;
      }
      await get().triggerDiagnostic("104203", { stage: "idb_resolve", operation: "resolveMediaUrl", technicalReason: `IndexedDB blob missing for ${item.id}` });
      return null;
    }
    if (item.storageMode === "local-file") {
      const fh = await grantGetFile(item.id);
      if (fh) {
        try {
          const url = URL.createObjectURL(await fh.getFile());
          set((s) => ({ resolvedUrls: { ...s.resolvedUrls, [item.id]: url } }));
          return url;
        } catch {
          /* permission lost */
        }
      }
      await get().triggerDiagnostic("104204", { stage: "fs_file_read", operation: "resolveMediaUrl", technicalReason: `File handle unavailable for ${item.id}` });
      return null;
    }
    if (item.storageMode === "opfs" && item.opfsPath) {
      const url = await getOpfsObjectUrl(item.opfsPath);
      if (url) {
        set((s) => ({
          resolvedUrls: { ...s.resolvedUrls, [item.id]: url },
          missingOpfsIds: s.missingOpfsIds.filter((x) => x !== item.id),
        }));
        return url;
      }
      set((s) => ({
        missingOpfsIds: s.missingOpfsIds.includes(item.id) ? s.missingOpfsIds : [...s.missingOpfsIds, item.id],
      }));
      await get().triggerDiagnostic("104203", {
        stage: "opfs_resolve",
        operation: "resolveMediaUrl",
        technicalReason: `OPFS & IndexedDB lookup missed key: ${item.opfsPath}`,
      });
      return null;
    }

    if (item.storageMode === "local-handle" && item.linkedDirId && item.localRelativePath) {
      const url = await getLocalFileObjectUrl(item.linkedDirId, item.localRelativePath);
      if (url) {
        set((s) => ({ resolvedUrls: { ...s.resolvedUrls, [item.id]: url } }));
        return url;
      }
      await get().triggerDiagnostic("104204", {
        stage: "fs_handle_read",
        operation: "resolveMediaUrl",
        technicalReason: `Directory handle permission required for: ${item.localRelativePath}`,
      });
      return null;
    }
    return null;
  },

  playAudio: async (item, customQueueIds, asVideoAudio = false) => {
    const url = await get().resolveMediaUrl(item);
    if (!url) return;

    const allAudioIds = get()
      .media.filter((m) => !m.isTrashed && (m.category === "audio" || (asVideoAudio && m.id === item.id)))
      .map((m) => m.id);
    const queue = customQueueIds && customQueueIds.length > 0 ? customQueueIds : allAudioIds.includes(item.id) ? allAudioIds : [item.id, ...allAudioIds];

    set({
      activeAudioUrl: url,
      liveTimeSec: item.lastPositionSec > 2 && item.lastPositionSec < (item.durationSec || 999999) - 5 ? item.lastPositionSec : 0,
      liveDurationSec: item.durationSec || 0,
      playVideoAsAudio: asVideoAudio || item.category === "video",
    });

    get().updatePlayback(
      {
        activeMediaId: item.id,
        queueIds: queue,
        isPlaying: true,
        currentPositionSec: 0,
        abStartSec: null,
        abEndSec: null,
      },
      true
    );

    fetch(`/api/media/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incrementPlay: true }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.item) {
          set((s) => ({ media: s.media.map((m) => (m.id === item.id ? d.item : m)) }));
        }
      })
      .catch(() => {});
  },

  openMedia: async (item) => {
    if (item.category === "audio") {
      await get().playAudio(item);
      get().setActiveTab("player");
      return;
    }
    if (item.category === "video") {
      const url = await get().resolveMediaUrl(item);
      if (!url) return;
      get().updatePlayback({ activeVideoId: item.id, isPlaying: false, activeTab: "videos" }, true);
      fetch(`/api/media/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ incrementPlay: true }),
      }).catch(() => {});
      return;
    }
    if (item.category === "image") {
      set({ lightboxMediaId: item.id });
      return;
    }
    if (item.category === "document") {
      get().updatePlayback({ activeDocId: item.id, activeTab: "documents" }, true);
      return;
    }
    const url = await get().resolveMediaUrl(item);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  },

  togglePlayPause: () => {
    const s = get();
    if (!s.playback.activeMediaId) {
      const first = s.media.find((m) => !m.isTrashed && m.category === "audio");
      if (first) void s.playAudio(first);
      return;
    }
    s.updatePlayback({ isPlaying: !s.playback.isPlaying }, true);
  },

  playNext: async () => {
    const s = get();
    const activeItems = s.media.filter((m) => !m.isTrashed);
    const byId = new Map(activeItems.map((m) => [m.id, m]));
    const queue = (s.playback.queueIds.length ? s.playback.queueIds : activeItems.filter((m) => m.category === "audio").map((m) => m.id)).filter((id) =>
      byId.has(id)
    );
    if (queue.length === 0) return;

    let nextId: string;
    if (s.playback.shuffle && queue.length > 1) {
      const others = queue.filter((id) => id !== s.playback.activeMediaId);
      nextId = others[Math.floor(Math.random() * others.length)];
    } else {
      const idx = queue.indexOf(s.playback.activeMediaId || "");
      nextId = queue[(idx + 1) % queue.length];
    }
    const nextItem = byId.get(nextId);
    if (nextItem) await s.playAudio(nextItem, queue);
  },

  playPrev: async () => {
    const s = get();
    if (s.liveTimeSec > 4) {
      s.requestSeek(0);
      return;
    }
    const activeItems = s.media.filter((m) => !m.isTrashed);
    const byId = new Map(activeItems.map((m) => [m.id, m]));
    const queue = (s.playback.queueIds.length ? s.playback.queueIds : activeItems.filter((m) => m.category === "audio").map((m) => m.id)).filter((id) =>
      byId.has(id)
    );
    if (queue.length === 0) return;
    const idx = queue.indexOf(s.playback.activeMediaId || "");
    const prevId = queue[(idx - 1 + queue.length) % queue.length];
    const prevItem = byId.get(prevId);
    if (prevItem) await s.playAudio(prevItem, queue);
  },

  cycleRepeatMode: () => {
    const order: RepeatMode[] = ["off", "all", "one"];
    const curr = get().playback.repeatMode;
    const next = curr === "ab" ? "off" : order[(order.indexOf(curr) + 1) % order.length];
    get().updatePlayback({ repeatMode: next, abStartSec: null, abEndSec: null }, true);
    const ar = get().playback.language === "ar";
    const label =
      next === "off"
        ? ar ? "التكرار: متوقف" : "Repeat: Off"
        : next === "all"
          ? ar ? "التكرار الدائم: جميع المقاطع" : "Repeat: All (Saved)"
          : ar ? "التكرار الدائم: المقطع الحالي" : "Repeat: One (Saved)";
    toast.success(label);
  },

  toggleShuffle: () => {
    const next = !get().playback.shuffle;
    get().updatePlayback({ shuffle: next }, true);
    const ar = get().playback.language === "ar";
    toast.success(next ? (ar ? "تم تفعيل التشغيل العشوائي" : "Shuffle On") : (ar ? "تم إيقاف التشغيل العشوائي" : "Shuffle Off"));
  },

  setSleepTimer: (mode, minutes = 30) => {
    const ar = get().playback.language === "ar";
    if (mode === "none") {
      get().updatePlayback({ sleepTimerMode: "none", sleepTimerEndsAt: null, sleepTimerDurationMin: 0 }, true);
      toast.info(ar ? "تم إلغاء مؤقت النوم" : "Sleep timer cancelled");
      return;
    }
    if (mode === "end_of_track") {
      get().updatePlayback({ sleepTimerMode: "end_of_track", sleepTimerEndsAt: null, sleepTimerDurationMin: 0 }, true);
      toast.success(ar ? "سيتوقف التشغيل عند نهاية المقطع الحالي" : "Will stop at end of current track");
      return;
    }
    const endsAt = Date.now() + minutes * 60 * 1000;
    get().updatePlayback({ sleepTimerMode: "duration", sleepTimerEndsAt: endsAt, sleepTimerDurationMin: minutes }, true);
    toast.success(
      ar
        ? `تم ضبط مؤقت النوم الدائم على ${minutes} دقيقة (يظل محفوظاً بعد الإغلاق)`
        : `Persistent sleep timer set for ${minutes} min`
    );
  },

  applyEqPreset: (presetKey) => {
    const preset = EQ_PRESETS[presetKey] || EQ_PRESETS.normal;
    get().updatePlayback({ eqEnabled: true, eqPreset: presetKey, eqBands: [...preset.bands] }, true);
  },

  toggleWindow: (type, title) => {
    const existing = get().playback.openWindows.find((w) => w.type === type);
    if (existing) {
      const next = get().playback.openWindows.map((w) =>
        w.id === existing.id ? { ...w, minimized: !w.minimized } : w
      );
      get().updatePlayback({ openWindows: next }, false);
      return;
    }
    const offset = get().playback.openWindows.length * 28;
    const newWin: FloatingWindowState = {
      id: `win_${type}`,
      type,
      title,
      minimized: false,
      x: 40 + offset,
      y: 84 + offset,
      width: type === "mini-video" ? 380 : 360,
      height: type === "mini-video" ? 240 : 420,
    };
    get().updatePlayback({ openWindows: [...get().playback.openWindows, newWin] }, false);
  },

  closeWindow: (id) => {
    get().updatePlayback({ openWindows: get().playback.openWindows.filter((w) => w.id !== id) }, false);
  },

  minimizeWindow: (id) => {
    get().updatePlayback(
      {
        openWindows: get().playback.openWindows.map((w) => (w.id === id ? { ...w, minimized: !w.minimized } : w)),
      },
      false
    );
  },

  moveWindow: (id, x, y) => {
    set((s) => ({
      playback: {
        ...s.playback,
        openWindows: s.playback.openWindows.map((w) => (w.id === id ? { ...w, x, y } : w)),
      },
    }));
  },

  importFiles: async (files, mode, folderId = null) => {
    if (!files || files.length === 0) return 0;
    const ar = get().playback.language === "ar";
    set({ isImporting: true, importStatusText: ar ? `جارٍ استيراد ${files.length} ملف...` : `Importing ${files.length} file(s)...` });

    importCancelRequested = false;
    set({ importQueue: files.map((f) => ({ name: f.name, size: f.size, status: "pending" as const })) });
    const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
    const startedAt = performance.now();

    const updateProgress = (patch: Partial<ImportProgressState>) => {
      set((s) => {
        const next = { ...s.importProgress, ...patch };
        const elapsedSec = Math.max(0.15, (performance.now() - startedAt) / 1000);
        const speed = next.bytesLoaded > 0 ? next.bytesLoaded / elapsedSec : 0;
        const remaining = Math.max(0, next.bytesTotal - next.bytesLoaded);
        const eta = speed > 0 ? Math.ceil(remaining / speed) : null;
        const pct = next.bytesTotal > 0 ? Math.min(100, Math.round((next.bytesLoaded / next.bytesTotal) * 100)) : 0;
        return {
          importProgress: { ...next, speedBps: speed, etaSec: eta, percent: pct },
          importStatusText: `${next.currentFile || ""} · ${pct}%`,
        };
      });
    };

    set({
      isImporting: true,
      importProgress: {
        active: true,
        stage: ar ? "تحضير الملفات..." : "Preparing files...",
        currentFile: files[0]?.name || "",
        completedCount: 0,
        totalCount: files.length,
        bytesLoaded: 0,
        bytesTotal: totalBytes,
        speedBps: 0,
        etaSec: null,
        percent: 0,
      },
    });

    try {
      if (mode === "indexeddb") {
        const payloadItems: Array<Record<string, unknown>> = [];
        const thumbMap = new Map<number, Blob>();
        const ids: string[] = [];
        let completedBytes = 0;
        set({ importQueue: files.map((f) => ({ name: f.name, size: f.size, status: "pending" as const })) });
        for (let i = 0; i < files.length; i++) {
          if (importCancelRequested) break;
          const f = files[i];
          const id = `med_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
          set((s) => ({ importQueue: s.importQueue.map((q, idx) => (idx === i ? { ...q, status: "active" } : q)) }));
          updateProgress({ stage: ar ? "حفظ الملف داخل IndexedDB..." : "Saving into IndexedDB...", currentFile: f.name, completedCount: i });
          try {
            await idbSaveFile(id, f, (done) => updateProgress({ bytesLoaded: completedBytes + done }));
          } catch (err) {
            set((s) => ({ importQueue: s.importQueue.map((q, idx) => (idx === i ? { ...q, status: "error" } : q)) }));
            throw err;
          }
          completedBytes += f.size;
          ids.push(id);
          const meta = await extractClientThumbnail(f, detectCategory(f.name, f.type));
          if (meta.thumbnailBlob) thumbMap.set(i, meta.thumbnailBlob);
          payloadItems.push({
            id,
            originalName: f.name,
            mimeType: f.type || "application/octet-stream",
            sizeBytes: f.size,
            storageMode: "indexeddb",
            opfsPath: `idb:${id}`,
            folderId,
            durationSec: meta.durationSec || 0,
            width: meta.width ?? null,
            height: meta.height ?? null,
          });
          set((s) => ({ importQueue: s.importQueue.map((q, idx) => (idx === i ? { ...q, status: "done" } : q)) }));
          updateProgress({ completedCount: i + 1, bytesLoaded: completedBytes });
        }
        if (importCancelRequested || payloadItems.length === 0) {
          for (const id of ids) await idbDeleteFile(id);
          toast.info(ar ? "تم إلغاء الاستيراد وحذف الملفات المكتملة جزئيًا" : "Import cancelled");
          return 0;
        }
        updateProgress({ stage: ar ? "تسجيل الملفات في المكتبة..." : "Registering library entries..." });
        const res = await fetch("/api/media/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: payloadItems }),
        });
        if (!res.ok) throw new Error("Failed to register IndexedDB files");
        const data = await res.json();
        const created: MediaFileItem[] = data.items || [];
        for (let i = 0; i < created.length; i++) {
          const blob = thumbMap.get(i);
          if (blob) {
            const fd = new FormData();
            fd.append("file", new File([blob], "thumb.jpg", { type: "image/jpeg" }));
            await fetch(`/api/media/${encodeURIComponent(created[i].id)}/cover`, { method: "POST", body: fd }).catch(() => {});
          }
        }
        await get().loadLibrary(true);
        toast.success(ar ? `تم حفظ ${created.length} ملف داخل IndexedDB` : `Saved ${created.length} file(s) to IndexedDB`);
        return created.length;
      }

      if (mode === "opfs" || !navigator.onLine) {
        await requestPersistentStorage();
        const payloadItems = [];
        const thumbMap = new Map<number, Blob>();
        let completedBytes = 0;

        for (let i = 0; i < files.length; i++) {
          if (importCancelRequested) break;
          const f = files[i];
          const cat = detectCategory(f.name, f.type);
          const key = `${Date.now()}_${i}_${f.name}`;
          updateProgress({
            stage: ar ? "كتابة تدريجية إلى OPFS / IndexedDB..." : "Writing chunks to OPFS / IndexedDB...",
            currentFile: f.name,
            completedCount: i,
          });
          set((s) => ({ importQueue: s.importQueue.map((q, idx) => (idx === i ? { ...q, status: "active" } : q)) }));
          const opfsPath = await saveFileToOpfs(key, f, "media", (loaded) => {
            updateProgress({ bytesLoaded: completedBytes + loaded });
          });
          completedBytes += f.size;
          const meta = await extractClientThumbnail(f, cat);
          if (meta.thumbnailBlob) thumbMap.set(i, meta.thumbnailBlob);

          payloadItems.push({
            originalName: f.name,
            mimeType: f.type || "application/octet-stream",
            sizeBytes: f.size,
            storageMode: "opfs" as const,
            opfsPath,
            folderId,
            durationSec: meta.durationSec || 0,
            width: meta.width ?? null,
            height: meta.height ?? null,
          });
          set((s) => ({ importQueue: s.importQueue.map((q, idx) => (idx === i ? { ...q, status: "done" } : q)) }));
          updateProgress({ completedCount: i + 1, bytesLoaded: completedBytes });
        }

        if (importCancelRequested || payloadItems.length === 0) {
          toast.info(ar ? "تم إلغاء الاستيراد" : "Import cancelled");
          return 0;
        }

        updateProgress({ stage: ar ? "تسجيل البيانات في المكتبة..." : "Registering in library..." });
        const res = await fetch("/api/media/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: payloadItems }),
        });
        if (!res.ok) throw new Error("Failed to register OPFS files");
        const data = await res.json();
        const created: MediaFileItem[] = data.items || [];

        for (let i = 0; i < created.length; i++) {
          const blob = thumbMap.get(i);
          if (blob) {
            const fd = new FormData();
            fd.append("file", new File([blob], "thumb.jpg", { type: "image/jpeg" }));
            await fetch(`/api/media/${encodeURIComponent(created[i].id)}/cover`, { method: "POST", body: fd }).catch(() => {});
          }
        }

        await get().loadLibrary(true);
        toast.success(ar ? `تم حفظ ${created.length} ملف في تخزين OPFS + IndexedDB الدائم!` : `Saved ${created.length} file(s) locally!`);
        return created.length;
      }

      // Vault + PostgreSQL with REAL XHR upload byte progress
      const fd = new FormData();
      for (const f of files) fd.append("files", f);
      if (folderId) fd.append("folderId", folderId);

      updateProgress({ stage: ar ? "رفع الملفات إلى مخزن التطبيق..." : "Uploading to app vault..." });

      const data = await new Promise<{ items?: MediaFileItem[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        activeImportXhr = xhr;
        xhr.open("POST", "/api/media/upload");
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            updateProgress({
              bytesLoaded: evt.loaded,
              bytesTotal: evt.total,
              stage: ar ? "جاري النقل..." : "Transferring...",
            });
          }
        };
        xhr.onload = () => {
          activeImportXhr = null;
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch {
              reject(new Error("Invalid JSON response"));
            }
          } else {
            reject(new Error(`HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => {
          activeImportXhr = null;
          reject(new Error("Network error"));
        };
        xhr.onabort = () => {
          activeImportXhr = null;
          reject(new Error("ABORTED"));
        };
        xhr.send(fd);
      });

      const created: MediaFileItem[] = data.items || [];
      updateProgress({
        stage: ar ? "تحليل المعاينات والبيانات الوصفية..." : "Extracting thumbnails & metadata...",
        completedCount: created.length,
        bytesLoaded: totalBytes,
      });

      for (let i = 0; i < created.length; i++) {
        const item = created[i];
        const origFile = files[i];
        if (!origFile) continue;
        if (item.category === "video" || item.category === "image") {
          const meta = await extractClientThumbnail(origFile, item.category);
          if (meta.width || meta.durationSec) {
            await fetch(`/api/media/${encodeURIComponent(item.id)}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                width: meta.width ?? null,
                height: meta.height ?? null,
                durationSec: meta.durationSec || undefined,
              }),
            }).catch(() => {});
          }
          if (item.category === "video" && meta.thumbnailBlob) {
            const cfd = new FormData();
            cfd.append("file", new File([meta.thumbnailBlob], "thumb.jpg", { type: "image/jpeg" }));
            await fetch(`/api/media/${encodeURIComponent(item.id)}/cover`, { method: "POST", body: cfd }).catch(() => {});
          }
        }
      }

      await get().loadLibrary(true);
      toast.success(ar ? `تم استيراد ${created.length} ملف بنجاح!` : `Imported ${created.length} file(s)!`);
      return created.length;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === "ABORTED") {
        toast.info(ar ? "تم إلغاء عملية الاستيراد" : "Import cancelled");
        return 0;
      }
      console.error("importFiles error:", e);
      const isQuota = /quota/i.test(msg);
      await get().triggerDiagnostic(isQuota ? "104507" : "103101", {
        stage: mode === "opfs" ? "opfs_write" : "vault_upload",
        operation: "importFiles",
        technicalReason: msg,
        exceptionName: e instanceof Error ? e.name : "Error",
      });
      return 0;
    } finally {
      activeImportXhr = null;
      set({
        isImporting: false,
        importStatusText: "",
        importProgress: {
          active: false,
          stage: "",
          currentFile: "",
          completedCount: 0,
          totalCount: 0,
          bytesLoaded: 0,
          bytesTotal: 0,
          speedBps: 0,
          etaSec: null,
          percent: 0,
        },
      });
    }
  },

  addStreamUrl: async (title, url, category) => {
    const ar = get().playback.language === "ar";
    const ext = url.includes(".m3u8") ? "m3u8" : category === "video" ? "mp4" : "mp3";
    const res = await fetch("/api/media/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          {
            title: title.trim() || "Live Stream",
            originalName: `${title.trim() || "stream"}.${ext}`,
            mimeType: ext === "m3u8" ? "application/vnd.apple.mpegurl" : category === "video" ? "video/mp4" : "audio/mpeg",
            sizeBytes: 0,
            storageMode: "stream",
            streamUrl: url.trim(),
          },
        ],
      }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(ar ? "تمت إضافة رابط البث بنجاح" : "Stream URL added");
    } else {
      toast.error(ar ? "تعذر إضافة الرابط" : "Failed to add stream");
    }
  },

  linkDeviceFolder: async (existingId) => {
    const ar = get().playback.language === "ar";
    if (!isFileSystemAccessSupported()) {
      toast.info(
        ar
          ? "متصفحك الحالي لا يدعم File System Access API (يعمل على Chrome/Edge). يمكنك استخدام «استيراد ملفات» أو «OPFS»."
          : "File System Access API requires Chrome/Edge. Use Import Files or OPFS instead."
      );
      return 0;
    }
    const handle = await pickLocalDirectory("readwrite", existingId);
    if (!handle) return 0;

    const dirId = existingId || `ld_${handle.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10)}_${Date.now().toString(36)}`;
    registerDirectoryHandle(dirId, handle);
    set({ isImporting: true, importStatusText: ar ? `جارٍ قراءة مجلد «${handle.name}» مباشرة بدون نسخ...` : `Scanning "${handle.name}" in-place...` });

    try {
      const scanned = await scanDirectoryRecursive(handle, dirId);
      if (existingId) {
        // Just reconnected existing linked folder!
        const existingMedia = get().media.filter((m) => m.linkedDirId === existingId);
        const nextResolved = { ...get().resolvedUrls };
        for (const m of existingMedia) {
          delete nextResolved[m.id];
        }
        set({ resolvedUrls: nextResolved });
        toast.success(ar ? `تمت إعادة ربط مجلد «${handle.name}» بنجاح (${scanned.length} ملف)` : `Reconnected "${handle.name}" (${scanned.length} files)`);
        return scanned.length;
      }

      if (scanned.length === 0) {
        toast.info(ar ? "المجلد فارغ أو لا يحتوي على ملفات قابلة للقراءة." : "Folder is empty.");
        return 0;
      }

      const items = scanned.map((s) => ({
        originalName: s.file.name,
        mimeType: s.file.type || "application/octet-stream",
        sizeBytes: s.file.size,
        storageMode: "local-handle" as const,
        localRelativePath: s.relativePath,
        linkedDirId: dirId,
      }));

      const res = await fetch("/api/media/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkedDirectory: { id: dirId, name: handle.name, permissionMode: "readwrite" },
          items,
        }),
      });
      if (!res.ok) throw new Error("Failed to register local folder");
      const data = await res.json();
      const created: MediaFileItem[] = data.items || [];

      // Generate lightweight preview thumbnails for first 12 image/video files so 3D folder shows real user covers!
      let thumbCount = 0;
      for (let i = 0; i < created.length && thumbCount < 12; i++) {
        const item = created[i];
        const sf = scanned[i];
        if (!sf) continue;
        if (item.category === "image" || item.category === "video") {
          thumbCount++;
          const meta = await extractClientThumbnail(sf.file, item.category);
          if (meta.thumbnailBlob) {
            const cfd = new FormData();
            cfd.append("file", new File([meta.thumbnailBlob], "thumb.jpg", { type: "image/jpeg" }));
            await fetch(`/api/media/${encodeURIComponent(item.id)}/cover`, { method: "POST", body: cfd }).catch(() => {});
          }
          if (meta.width || meta.durationSec) {
            await fetch(`/api/media/${encodeURIComponent(item.id)}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                width: meta.width ?? null,
                height: meta.height ?? null,
                durationSec: meta.durationSec || undefined,
              }),
            }).catch(() => {});
          }
        }
      }

      await get().loadLibrary(true);
      toast.success(
        ar
          ? `تم ربط «${handle.name}» مباشرة (${created.length} ملف بدون نسخ)!`
          : `Linked "${handle.name}" in-place (${created.length} files)!`
      );
      return created.length;
    } catch (e) {
      console.error("linkDeviceFolder error:", e);
      toast.error(ar ? "تعذر ربط المجلد" : "Failed to link folder");
      return 0;
    } finally {
      set({ isImporting: false, importStatusText: "" });
    }
  },

  updateMedia: async (id, patch) => {
    const res = await fetch(`/api/media/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const data = await res.json();
    await get().loadLibrary(true);
    return data.item ?? null;
  },

  uploadMediaCover: async (id, file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/media/${encodeURIComponent(id)}/cover`, { method: "POST", body: fd });
    if (!res.ok) return null;
    const data = await res.json();
    await get().loadLibrary(true);
    toast.success(get().playback.language === "ar" ? "تم تحديث صورة الغلاف" : "Cover art updated");
    return data.coverUrl ?? null;
  },

  uploadMediaSubtitle: async (id, file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/media/${encodeURIComponent(id)}/cover?kind=subtitle`, { method: "POST", body: fd });
    if (!res.ok) return null;
    const data = await res.json();
    await get().loadLibrary(true);
    toast.success(get().playback.language === "ar" ? "تم تحميل ملف الترجمة" : "Subtitle loaded");
    return data.subtitleUrl ?? null;
  },

  deleteMedia: async (id, permanent = false) => {
    const item = get().media.find((m) => m.id === id);
    if (permanent && item?.storageMode === "opfs" && item.opfsPath) {
      await deleteFileFromOpfs(item.opfsPath);
    }
    if (permanent && item?.storageMode === "indexeddb") {
      await idbDeleteFile(id);
    }
    if (permanent && item?.storageMode === "local-file") {
      await grantRemove(`file:${id}`);
    }
    const res = await fetch(`/api/media/${encodeURIComponent(id)}${permanent ? "?permanent=true" : ""}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await get().loadLibrary(true);
      const ar = get().playback.language === "ar";
      toast.success(permanent ? (ar ? "تم حذف الملف نهائياً" : "Deleted permanently") : (ar ? "تم النقل إلى سلة المحذوفات" : "Moved to Trash"));
    }
  },

  restoreMedia: async (id) => {
    await get().updateMedia(id, { isTrashed: false });
    toast.success(get().playback.language === "ar" ? "تم استرجاع الملف" : "File restored");
  },

  emptyTrash: async () => {
    const trashedOpfs = get().media.filter((m) => m.isTrashed && m.storageMode === "opfs" && m.opfsPath);
    for (const m of trashedOpfs) {
      if (m.opfsPath) await deleteFileFromOpfs(m.opfsPath);
    }
    await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "empty_trash" }),
    });
    await get().loadLibrary(true);
    toast.success(get().playback.language === "ar" ? "تم إفراغ سلة المحذوفات" : "Trash emptied");
  },

  toggleFavorite: async (item) => {
    const next = !item.isFavorite;
    set((s) => ({
      media: s.media.map((m) => (m.id === item.id ? { ...m, isFavorite: next } : m)),
    }));
    await fetch(`/api/media/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: next }),
    });
    await get().loadLibrary(true);
  },

  createFolder: async (name, parentId = null, color = "#38bdf8") => {
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parentId, color }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? `تم إنشاء مجلد «${name}»` : `Created folder "${name}"`);
    }
  },

  renameFolder: async (id, name) => {
    const res = await fetch(`/api/folders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تمت إعادة تسمية المجلد" : "Folder renamed");
    }
  },

  deleteFolder: async (id) => {
    const res = await fetch(`/api/folders/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      if (get().selectedFolderId === id) set({ selectedFolderId: null });
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تم حذف المجلد" : "Folder deleted");
    } else {
      toast.error(get().playback.language === "ar" ? "لا يمكن حذف مجلدات النظام الأساسية" : "Cannot delete system folder");
    }
  },

  createPlaylist: async (name, description = "") => {
    const res = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? `تم إنشاء قائمة «${name}»` : `Created playlist "${name}"`);
    }
  },

  renamePlaylist: async (id, name) => {
    const res = await fetch(`/api/playlists/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تم تحديث اسم القائمة" : "Playlist renamed");
    }
  },

  deletePlaylist: async (id) => {
    const res = await fetch(`/api/playlists/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      if (get().selectedPlaylistId === id) set({ selectedPlaylistId: null });
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تم حذف قائمة التشغيل" : "Playlist deleted");
    }
  },

  addToPlaylist: async (playlistId, mediaId) => {
    const res = await fetch(`/api/playlists/${encodeURIComponent(playlistId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addMediaId: mediaId }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تمت الإضافة لقائمة التشغيل" : "Added to playlist");
    }
  },

  removeFromPlaylist: async (playlistId, mediaId) => {
    const res = await fetch(`/api/playlists/${encodeURIComponent(playlistId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeMediaId: mediaId }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تمت الإزالة من القائمة" : "Removed from playlist");
    }
  },

  addBookmark: async (mediaFileId, label, timestampSec = 0, pageNumber = null) => {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaFileId, label, timestampSec, pageNumber }),
    });
    if (res.ok) {
      await get().loadLibrary(true);
      toast.success(get().playback.language === "ar" ? "تم حفظ العلامة المرجعية" : "Bookmark saved");
    }
  },

  deleteBookmark: async (id) => {
    await fetch(`/api/bookmarks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await get().loadLibrary(true);
  },

  runLibraryAction: async (action) => {
    const ar = get().playback.language === "ar";
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (action === "find_duplicates") {
      set({ duplicateGroups: data.groups || [] });
      toast.info(
        data.groups?.length
          ? ar ? `تم العثور على ${data.groups.length} مجموعة ملفات مكررة` : `Found ${data.groups.length} duplicate group(s)`
          : ar ? "لا توجد ملفات مكررة!" : "No duplicate files found!"
      );
      return;
    }
    await get().loadLibrary(true);
    toast.success(
      ar ? `تم التنظيم التلقائي بنجاح (تم نقل ${data.moved || 0} ملف)` : `Auto-organized (${data.moved || 0} moved)`
    );
  },

  sendAiMessage: async (message, attachedCoverUrl = null) => {
    if (!message.trim()) return;
    set({ aiLoading: true });
    try {
      const thinking = get().playback.aiThinkingMode;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), attachedCoverUrl, thinking }),
      });
      if (!res.ok) throw new Error("AI failed");
      const data = await res.json();
      const cleared = (data.actions as AiClientAction[]).some((a) => a.type === "CLEAR_CHAT");
      set((s) => ({
        aiMessages: cleared
          ? [data.assistantMessage]
          : [...s.aiMessages, ...(data.userMessage ? [data.userMessage] : []), data.assistantMessage],
        aiStats: data.stats || s.aiStats,
        lastMatchedFiles: data.matchedFiles || [],
      }));
      await get().executeAiActions(data.actions || []);
    } catch {
      toast.error(get().playback.language === "ar" ? "تعذر تنفيذ الأمر المحلي" : "Local AI command failed");
    } finally {
      set({ aiLoading: false });
    }
  },

  clearAiChat: async () => {
    await fetch("/api/ai/chat", { method: "DELETE" });
    set({ aiMessages: [], lastMatchedFiles: [] });
  },

  executeAiActions: async (actions) => {
    for (const act of actions) {
      const s = get();
      const p = act.payload || {};
      switch (act.type) {
        case "REFRESH_LIBRARY":
          await s.loadLibrary(true);
          break;
        case "PLAY_FILE": {
          const item = s.media.find((m) => m.id === String(p.id));
          if (item) await s.playAudio(item);
          break;
        }
        case "OPEN_FILE": {
          const item = s.media.find((m) => m.id === String(p.id));
          if (item) await s.openMedia(item);
          break;
        }
        case "PLAY_QUEUE": {
          const pl = s.playlists.find((x) => x.id === String(p.playlistId));
          if (pl && pl.itemIds.length > 0) {
            const first = s.media.find((m) => m.id === pl.itemIds[0]);
            if (first) await s.playAudio(first, pl.itemIds);
          }
          break;
        }
        case "PAUSE":
          s.updatePlayback({ isPlaying: false }, true);
          break;
        case "RESUME":
          s.updatePlayback({ isPlaying: true }, true);
          break;
        case "NEXT":
          await s.playNext();
          break;
        case "PREV":
          await s.playPrev();
          break;
        case "SEEK_DELTA":
          s.requestSeek(Math.max(0, s.liveTimeSec + Number(p.deltaSec || 10)));
          break;
        case "SEEK_TO":
          s.requestSeek(Math.max(0, Number(p.sec || 0)));
          break;
        case "SET_VOLUME":
          s.updatePlayback({ volume: Number(p.volume ?? 0.8), isMuted: Number(p.volume) === 0 }, true);
          break;
        case "VOLUME_DELTA":
          s.updatePlayback({ volume: Math.max(0, Math.min(1, s.playback.volume + Number(p.delta || 0.1))), isMuted: false }, true);
          break;
        case "TOGGLE_MUTE":
          s.updatePlayback({ isMuted: !s.playback.isMuted }, true);
          break;
        case "SET_VOLUME_BOOST":
          s.updatePlayback({ volumeBoost: Number(p.boost || 150) }, true);
          break;
        case "SET_SPEED":
          s.updatePlayback({ playbackRate: Number(p.rate || 1) }, true);
          break;
        case "SET_REPEAT":
          s.updatePlayback({ repeatMode: (p.mode as RepeatMode) || "all" }, true);
          break;
        case "TOGGLE_SHUFFLE":
          s.updatePlayback({ shuffle: Boolean(p.shuffle) }, true);
          break;
        case "SET_SLEEP_TIMER":
          s.updatePlayback(
            {
              sleepTimerMode: (p.mode as "duration" | "end_of_track") || "duration",
              sleepTimerEndsAt: p.endsAt ? Number(p.endsAt) : null,
              sleepTimerDurationMin: Number(p.minutes || 0),
            },
            true
          );
          break;
        case "CANCEL_SLEEP_TIMER":
          s.updatePlayback({ sleepTimerMode: "none", sleepTimerEndsAt: null, sleepTimerDurationMin: 0 }, true);
          break;
        case "SET_EQ_PRESET":
          s.updatePlayback(
            { eqEnabled: true, eqPreset: String(p.preset || "normal"), eqBands: (p.bands as number[]) || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
            true
          );
          break;
        case "SET_BASS":
          s.updatePlayback({ eqEnabled: true, bassBoost: Number(p.value || 0) }, true);
          break;
        case "SET_REVERB":
          s.updatePlayback({ eqEnabled: true, reverbLevel: Number(p.value || 0), virtualizer: Math.min(100, Number(p.value || 0) + 15) }, true);
          break;
        case "SET_BRIGHTNESS":
          s.updatePlayback({ brightness: Number(p.brightness || 100) }, true);
          break;
        case "SET_ASPECT":
          s.updatePlayback({ videoAspect: (p.aspect as PlaybackStateRecord["videoAspect"]) || "fit" }, true);
          break;
        case "ROTATE_VIDEO":
          s.updatePlayback({ videoRotation: (s.playback.videoRotation + 90) % 360 }, true);
          break;
        case "TOGGLE_PIP":
          s.toggleWindow("mini-video", s.playback.language === "ar" ? "المشغل العائم" : "Floating Player");
          break;
        case "TOGGLE_EDGE_LIGHTING":
          s.updatePlayback({ edgeLighting: Boolean(p.enabled) }, true);
          break;
        case "NAVIGATE_TAB":
          if (p.tab) s.setActiveTab(p.tab as AppTab);
          break;
        case "OPEN_IMPORT":
          set({ importModalOpen: true });
          break;
        case "OPEN_FOLDER_PICKER":
          void s.linkDeviceFolder();
          break;
        case "SWITCH_LANGUAGE":
          s.updatePlayback({ language: p.language === "en" ? "en" : "ar" }, true);
          break;
        case "CLEAR_CHAT":
          break;
        case "SET_SEARCH":
          set({ searchQuery: String(p.query || "") });
          break;
        case "SET_THEME":
          if (p.themeId) s.updatePlayback({ appTheme: String(p.themeId) }, true);
          break;
        case "SET_COLOR_MIX":
          if (p.mixId) s.updatePlayback({ colorMix: String(p.mixId) }, true);
          break;
        case "SET_VISUALIZER":
          if (p.style) s.updatePlayback({ visualizerStyle: String(p.style) }, true);
          break;
        case "SET_VIDEO_SKIN":
          if (p.skinId) s.updatePlayback({ videoSkin: String(p.skinId) }, true);
          break;
        case "SET_MUSIC_SKIN":
          if (p.skinId) s.updatePlayback({ musicSkin: String(p.skinId) }, true);
          break;
        case "SET_VIDEO_VOLUME":
          s.updatePlayback({ videoVolume: Math.max(0, Math.min(1, Number(p.volume ?? 0.9))), videoMuted: false }, true);
          break;
        case "OPEN_SETTINGS":
          s.setActiveTab("settings");
          break;
        case "OPEN_STUDIO":
          set({ studioMediaId: p.id ? String(p.id) : null });
          s.setActiveTab("studio");
          break;
        case "UNDO_DELETE":
          if (p.id) await s.restoreMedia(String(p.id));
          break;
      }
    }
  },

  linkFilesDirect: async (folderId = null) => {
    const ar = get().playback.language === "ar";
    const picked = await pickSingleLocalFile(true);
    if (picked.length === 0) return 0;
    const items = picked.map((p) => ({
      originalName: p.file.name,
      mimeType: p.file.type || "application/octet-stream",
      sizeBytes: p.file.size,
      storageMode: "local-file" as const,
      folderId,
      durationSec: 0,
    }));
    const res = await fetch("/api/media/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) {
      await get().triggerDiagnostic("104204", { stage: "link_register", operation: "linkFilesDirect" });
      return 0;
    }
    const data = await res.json();
    const created: MediaFileItem[] = data.items || [];
    for (let i = 0; i < created.length; i++) {
      await grantSave(`file:${created[i].id}`, picked[i].handle);
    }
    await get().loadLibrary(true);
    toast.success(ar ? `تم ربط ${created.length} ملف مباشرة بدون نسخ` : `Linked ${created.length} file(s) directly (no copy)`);
    return created.length;
  },

  cancelImport: () => {
    importCancelRequested = true;
    if (activeImportXhr) {
      activeImportXhr.abort();
      activeImportXhr = null;
    }
  },

  relinkMediaFile: async (id, file) => {
    const ar = get().playback.language === "ar";
    try {
      const target = get().media.find((m) => m.id === id);
      const key = target?.opfsPath?.split("/").pop() || `${Date.now()}_${file.name}`;
      const newPath = await saveFileToOpfs(key, file, "media");
      await fetch(`/api/media/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opfsPath: newPath, sizeBytes: file.size }),
      });
      const url = await getOpfsObjectUrl(newPath);
      set((s) => ({
        resolvedUrls: url ? { ...s.resolvedUrls, [id]: url } : s.resolvedUrls,
        missingOpfsIds: s.missingOpfsIds.filter((x) => x !== id),
      }));
      await get().loadLibrary(true);
      toast.success(ar ? "تمت إعادة ربط الملف بنجاح!" : "File relinked successfully!");
      return true;
    } catch (e) {
      await get().triggerDiagnostic("104203", {
        stage: "relink",
        operation: "relinkMediaFile",
        technicalReason: e instanceof Error ? e.message : String(e),
      });
      return false;
    }
  },

  triggerDiagnostic: async (code, extra) => {
    const incident = await reportDiagnosticError(code, extra);
    set({ activeDiagnostic: incident });
  },

  dismissDiagnostic: () => set({ activeDiagnostic: null }),

  explainDiagnosticInAi: async (code) => {
    const ar = get().playback.language === "ar";
    set({ activeDiagnostic: null });
    get().setActiveTab("ai");
    await get().sendAiMessage(ar ? `اشرح الخطأ ${code}` : `Explain error ${code}`);
  },

  setSettingsOpen: (open, initialTab) =>
    set((s) => ({ settingsOpen: open, settingsInitialTab: initialTab || s.settingsInitialTab })),

  setExternalUrlModalOpen: (open) => set({ externalUrlModalOpen: open }),

  setStudioMediaId: (id) => set({ studioMediaId: id }),

  saveWindowPosition: (key, x, y) => {
    const prev = get().playback.windowPositions || {};
    get().updatePlayback({ windowPositions: { ...prev, [key]: { x: Math.round(x), y: Math.round(y) } } }, false);
  },

  setSelectedFolderId: (id) => set({ selectedFolderId: id }),
  setSelectedPlaylistId: (id) => set({ selectedPlaylistId: id }),
  setSelectedArtist: (name) => set({ selectedArtist: name }),
  setSelectedAlbum: (name) => set({ selectedAlbum: name }),
  setLightboxMediaId: (id) => set({ lightboxMediaId: id }),
  setEditingMedia: (item) => set({ editingMedia: item }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setImportModalOpen: (open) => set({ importModalOpen: open }),
  setSleepTimerModalOpen: (open) => set({ sleepTimerModalOpen: open }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}));
