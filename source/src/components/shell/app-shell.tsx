"use client";

import React, { useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Toaster } from "sonner";
import {
  Disc3,
  FileText,
  Film,
  Folder,
  Home,
  Image as ImageIcon,
  Link2,
  ListMusic,
  Menu,
  Music,
  Music2,
  Search,
  Settings,
  Sliders,
  Star,
  Trash2,
  Upload,
  UserRound,
  Wand2,
  X,
  HardDrive,
} from "lucide-react";
import { useMediaStore } from "@/store/use-media-store";
import type { AppTab } from "@/lib/types";
import { getAppTheme, resolveColorMix } from "@/lib/themes-catalog";
import { MUSIC_TEMPLATE } from "@/lib/templates-catalog";
import { SnowflakeIcon } from "@/components/icons/snowflake-icon";
import { FullpageLoader } from "@/components/folders-ui/fullpage-loader";
import { GlobalAudioEngine } from "./global-audio-engine";
import { TaskbarDock } from "./taskbar-dock";
import { FloatingWindowsLayer } from "./floating-windows";
import { PwaManager } from "./pwa-manager";
import { ErrorDiagnosticBanner } from "./error-diagnostic-toast";
import { ImportProgressOverlay } from "./import-progress-toast";
import { AppModals } from "@/components/modals/app-modals";
import { ExternalUrlModal } from "@/components/modals/external-url-modal";
import { ImageLightbox } from "@/components/gallery/image-lightbox";
import { MusicPlayerUI } from "@/components/music-player/music-player-ui";
import { PolarAiView } from "@/components/polar/polar-ai-view";
import { EqualizerStudio } from "@/components/equalizer/equalizer-studio";
import { FiltersExportStudio } from "@/components/studio/filters-export-studio";
import { SettingsPage } from "@/components/settings/settings-page";
import {
  AlbumsView,
  ArtistsView,
  FoldersView,
  HomeView,
  PlaylistsView,
  SongsView,
} from "@/components/views/library-views";
import {
  DocumentsView,
  FavoritesHistoryView,
  ImagesView,
  StorageSettingsView,
  TrashView,
  VideosView,
} from "@/components/views/media-extra-views";

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function AppShell() {
  const {
    isLoading,
    loadLibrary,
    loadAiHistory,
    playback,
    setActiveTab,
    sidebarOpen,
    setSidebarOpen,
    setCommandPaletteOpen,
    setImportModalOpen,
    setExternalUrlModalOpen,
    linkDeviceFolder,
    media,
    importFiles,
    selectedFolderId,
  } = useMediaStore();

  const lang = playback.language;
  const isAr = lang === "ar";
  const currentTheme = getAppTheme(playback.appTheme);
  const currentMix = resolveColorMix(playback.colorMix, playback.customMix);

  useEffect(() => {
    void loadLibrary(false);
    void loadAiHistory();
  }, [loadLibrary, loadAiHistory]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isAr ? "rtl" : "ltr";
  }, [lang, isAr]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandPaletteOpen, setSidebarOpen]);

  const activeCount = useMemo(() => media.filter((m) => !m.isTrashed).length, [media]);
  const trashCount = useMemo(() => media.filter((m) => m.isTrashed).length, [media]);
  const [windowDragOver, setWindowDragOver] = React.useState(false);

  const groups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: isAr ? "الرئيسية" : "Main",
      items: [
        { id: "home", label: isAr ? "الرئيسية" : "Home", icon: Home },
        { id: "player", label: isAr ? "مشغل الموسيقى" : "Music Player", icon: Music2 },
        { id: "ai", label: isAr ? "Polar AI" : "Polar AI", icon: SnowflakeIcon as React.ComponentType<{ className?: string }> },
      ],
    },
    {
      title: isAr ? "المكتبة" : "Library",
      items: [
        { id: "songs", label: isAr ? "الأغاني" : "Songs", icon: Music },
        { id: "artists", label: isAr ? "الفنانون" : "Artists", icon: UserRound },
        { id: "albums", label: isAr ? "الألبومات" : "Albums", icon: Disc3 },
        { id: "playlists", label: isAr ? "قوائم التشغيل" : "Playlists", icon: ListMusic },
        { id: "equalizer", label: isAr ? "المعادل الصوتي" : "Equalizer", icon: Sliders },
        { id: "favorites", label: isAr ? "المفضلة والسجل" : "Favorites & History", icon: Star },
      ],
    },
    {
      title: isAr ? "الوسائط" : "Media",
      items: [
        { id: "folders", label: isAr ? "المجلدات" : "Folders", icon: Folder },
        { id: "videos", label: isAr ? "الفيديو" : "Videos", icon: Film },
        { id: "images", label: isAr ? "الصور والذكريات" : "Images & Memories", icon: ImageIcon },
        { id: "documents", label: isAr ? "المستندات" : "Documents", icon: FileText },
        { id: "studio", label: isAr ? "الفلاتر والتصدير" : "Filters & Export", icon: Wand2 },
      ],
    },
    {
      title: isAr ? "النظام" : "System",
      items: [
        { id: "storage", label: isAr ? "التخزين والصلاحيات" : "Storage & Access", icon: HardDrive },
        { id: "trash", label: isAr ? "سلة المحذوفات" : "Trash", icon: Trash2 },
        { id: "settings", label: isAr ? "الإعدادات والتطبيق" : "Settings & App", icon: Settings },
      ],
    },
  ];

  const renderView = () => {
    switch (playback.activeTab) {
      case "home":
        return <HomeView />;
      case "player":
        return playback.musicSkin === MUSIC_TEMPLATE.id ? (
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-black">
            <iframe src={MUSIC_TEMPLATE.path} title={MUSIC_TEMPLATE.name} className="h-[calc(100vh-190px)] min-h-[560px] w-full border-0" />
          </div>
        ) : (
          <MusicPlayerUI />
        );
      case "songs":
        return <SongsView />;
      case "artists":
        return <ArtistsView />;
      case "albums":
        return <AlbumsView />;
      case "playlists":
        return <PlaylistsView />;
      case "folders":
        return <FoldersView />;
      case "videos":
        return <VideosView />;
      case "images":
        return <ImagesView />;
      case "documents":
        return <DocumentsView />;
      case "favorites":
        return <FavoritesHistoryView />;
      case "equalizer":
        return <EqualizerStudio />;
      case "ai":
        return <PolarAiView />;
      case "studio":
        return <FiltersExportStudio />;
      case "storage":
        return <StorageSettingsView />;
      case "trash":
        return <TrashView />;
      case "settings":
        return <SettingsPage />;
      default:
        return <HomeView />;
    }
  };

  if (isLoading) return <FullpageLoader />;

  const go = (tab: AppTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      data-theme={currentTheme.id}
      style={
        {
          background: currentTheme.bgStyle,
          color: currentTheme.isLight ? "#0f172a" : "#f5f5f5",
          "--use-primary": currentMix.primary,
          "--use-secondary": currentMix.secondary,
          "--use-accent": currentMix.accent,
        } as React.CSSProperties
      }
      className={`min-h-screen flex flex-col overflow-x-hidden ${playback.reducedMotion ? "motion-reduce" : ""}`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setWindowDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setWindowDragOver(false);
      }}
      onDrop={(e) => {
        setWindowDragOver(false);
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          void importFiles(Array.from(e.dataTransfer.files), "indexeddb", playback.activeTab === "folders" ? selectedFolderId : null);
        }
      }}
    >
      <AnimatePresence>
        {windowDragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[160] flex items-center justify-center bg-black/70 p-6 backdrop-blur-md"
          >
            <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-sky-400 bg-sky-500/10 px-10 py-12 text-center">
              <Upload className="h-10 w-10 text-sky-300" />
              <p className="text-base font-bold text-white">{isAr ? "أفلت الملفات هنا لاستيرادها في IndexedDB" : "Drop files to import into IndexedDB"}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Toaster position="top-center" theme="dark" toastOptions={{ style: { background: "#1b1b1e", border: "1px solid rgba(255,255,255,0.12)", color: "#ffffff", borderRadius: "14px" } }} />
      <GlobalAudioEngine />

      {/* Hidden animated side drawer with every page */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              key="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[3px]"
            />
            <motion.aside
              key="drawer"
              initial={{ x: isAr ? 380 : -380, opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: isAr ? 380 : -380, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 34, mass: 0.9 }}
              className={`fixed inset-y-0 z-[85] flex w-[300px] max-w-[88vw] flex-col border-white/10 bg-[#0f1116]/97 shadow-[0_0_60px_rgba(0,0,0,0.7)] backdrop-blur-2xl ${isAr ? "end-0 border-s" : "start-0 border-e"}`}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <motion.div initial={{ rotate: -90, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.1, type: "spring" }} className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 shadow-lg">
                    <Music2 className="h-5 w-5 text-white" />
                  </motion.div>
                  <div>
                    <p className="text-sm font-black tracking-tight">USE PLAYER</p>
                    <p className="text-[10px] text-white/45">Joseph MR · {activeCount} {isAr ? "ملف" : "files"}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setSidebarOpen(false)} className="rounded-xl p-2 text-white/60 transition hover:bg-white/10 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <motion.nav
                className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
                initial="hidden"
                animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.12 } } }}
              >
                {groups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <p className="px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">{group.title}</p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = playback.activeTab === item.id;
                      const badge =
                        item.id === "trash" && trashCount > 0 ? trashCount : item.id === "songs" ? activeCount : null;
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          variants={{ hidden: { opacity: 0, x: isAr ? 24 : -24 }, show: { opacity: 1, x: 0 } }}
                          whileHover={{ x: isAr ? -4 : 4 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => go(item.id)}
                          className={`relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-start text-[13px] font-medium transition-colors ${
                            active ? "text-white" : "text-white/65 hover:bg-white/[0.06] hover:text-white"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="drawer-active"
                              transition={{ type: "spring", stiffness: 400, damping: 32 }}
                              className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500/25 to-indigo-500/15 ring-1 ring-sky-400/35"
                            />
                          )}
                          <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${active ? "bg-sky-400/20 text-sky-200" : "bg-white/[0.05] text-white/60"}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="relative flex-1 truncate">{item.label}</span>
                          {badge !== null && badge !== undefined && (
                            <span className="relative rounded-full bg-white/10 px-2 py-0.5 text-[10px] tabular-nums text-white/70">{badge}</span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                ))}
              </motion.nav>

              <div className="space-y-2 border-t border-white/[0.07] p-3">
                <button type="button" onClick={() => { setSidebarOpen(false); setCommandPaletteOpen(true); }} className="flex w-full items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-xs text-white/70 hover:bg-white/10">
                  <Search className="h-3.5 w-3.5" /> {isAr ? "بحث سريع" : "Quick search"} <kbd className="ms-auto rounded bg-black/40 px-1.5 text-[10px] text-white/50">Ctrl K</kbd>
                </button>
                <button type="button" onClick={() => { setSidebarOpen(false); setExternalUrlModalOpen(true); }} className="flex w-full items-center gap-2 rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/20">
                  <Link2 className="h-3.5 w-3.5" /> {isAr ? "تشغيل رابط خارجي" : "Open external link"}
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-h-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[#141414]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 max-w-xl flex-1 items-center gap-2.5">
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-white/12 bg-white/5 p-2 text-white/85 hover:bg-white/10"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </motion.button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3.5 py-2 text-xs text-white/50 transition-colors hover:border-white/20 hover:bg-white/[0.07]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{isAr ? "ابحث عن أغنية أو فيديو أو مستند..." : "Search songs, videos, documents..."}</span>
              </span>
              <kbd className="hidden shrink-0 rounded-md border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-white/55 sm:inline-block">Ctrl+K</kbd>
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => void linkDeviceFolder()} className="hidden items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10 md:inline-flex">
              <Folder className="h-3.5 w-3.5 text-emerald-400" /> {isAr ? "ربط مجلد" : "Link folder"}
            </button>
            <button type="button" onClick={() => setImportModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition-transform hover:bg-white/90 active:scale-95">
              <Upload className="h-3.5 w-3.5" /> <span>{isAr ? "استيراد" : "Import"}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-32 pt-5 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={playback.activeTab}
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: playback.reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <PwaManager />
      <ImportProgressOverlay />
      <ErrorDiagnosticBanner />
      <FloatingWindowsLayer />
      <TaskbarDock />
      <ImageLightbox />
      <ExternalUrlModal />
      <AppModals />
    </div>
  );
}
