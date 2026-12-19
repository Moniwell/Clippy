"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  Download,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  FolderX,
} from "lucide-react";
import { db, getState, useAppState } from "@/lib/store/store";
import { askClippy } from "@/lib/store/ui";
import { setEditorBridge } from "@/lib/services/assistant";
import { analysis, placeholderClips } from "@/lib/services/analysis";
import { readVideoMetadata, storage, validateVideoFile } from "@/lib/services/storage";
import { ASPECT_VALUE } from "@/lib/captions";
import { useMediaQuery } from "@/lib/use-media-query";
import type { Clip } from "@/lib/types";
import { clamp, cn, formatTime, pluralize, uid } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/form";
import { DemoBadge, EmptyState, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Dialog, toast } from "@/components/ui/overlay";
import { ProjectStatusBadge } from "@/components/projects/shared";
import { RenameProjectDialog } from "@/components/projects/rename-dialog";
import { CaptionOverlay } from "./caption-overlay";
import { ClipInspector, validateClip } from "./clip-inspector";
import { ClipList, ExportList } from "./clip-list";
import { ExportDialog } from "./export-dialog";
import { Timeline } from "./timeline";
import { useProjectVideo } from "./use-project-video";

export function ClipWorkspace({ projectId, initialClipId }: { projectId: string; initialClipId?: string | null }) {
  const s = useAppState();
  const project = s.projects.find((p) => p.id === projectId && p.workspaceId === s.activeWorkspaceId);
  const video = useProjectVideo(project);

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialClipId && project?.clips.some((c) => c.id === initialClipId)) return initialClipId;
    return [...(project?.clips ?? [])].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))[0]?.id ?? null;
  });
  const [patch, setPatch] = useState<Partial<Clip>>({});
  const [pendingSelect, setPendingSelect] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<"clips" | "exports">("clips");
  const [mobileTab, setMobileTab] = useState<"clips" | "edit">("edit");
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [renaming, setRenaming] = useState(false);

  const isDesktop = useMediaQuery("(min-width: 1280px)");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(s.preferences.loopClips);
  const boundedRef = useRef(false);

  const storeClip = project?.clips.find((c) => c.id === selectedId) ?? null;
  const clip: Clip | null = useMemo(() => (storeClip ? { ...storeClip, ...patch } : null), [storeClip, patch]);
  const dirty = !!storeClip && (Object.keys(patch) as (keyof Clip)[]).some((k) => patch[k] !== storeClip[k]);
  const duration = project?.source.duration ?? 0;
  const aspect = clip?.aspect ?? project?.aspect ?? "9:16";

  // ---------- selection ----------
  const doSelect = useCallback(
    (id: string) => {
      setSelectedId(id);
      setPatch({});
      // read the latest store so freshly added clips can be selected and seeked to
      const c = getState()?.projects.find((p) => p.id === projectId)?.clips.find((x) => x.id === id);
      const v = videoRef.current;
      if (c && v) {
        v.pause();
        v.currentTime = c.start;
        setTime(c.start);
      }
    },
    [projectId],
  );

  const selectClip = useCallback(
    (id: string) => {
      if (id === selectedId) return;
      if (dirty) setPendingSelect(id);
      else doSelect(id);
      setMobileTab("edit");
    },
    [dirty, selectedId, doSelect],
  );

  // expose the editor to Clippy AI while open
  useEffect(() => {
    setEditorBridge({ projectId, selectedClipId: selectedId, selectClip: doSelect });
    return () => setEditorBridge(null);
  }, [projectId, selectedId, doSelect]);

  // if the selected clip disappears (deleted elsewhere), fall back to the first clip
  useEffect(() => {
    if (!project) return;
    if (selectedId && !project.clips.some((c) => c.id === selectedId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(project.clips[0]?.id ?? null);
      setPatch({});
    } else if (!selectedId && project.clips.length) {
      setSelectedId(project.clips[0].id);
    }
  }, [project, selectedId]);

  // seek to the initial clip once the video is ready
  const seekedInitial = useRef(false);
  const onLoaded = () => {
    if (seekedInitial.current || !videoRef.current) return;
    seekedInitial.current = true;
    if (clip) {
      videoRef.current.currentTime = clip.start;
      setTime(clip.start);
    }
  };

  // ---------- playback ----------
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const v = videoRef.current;
      if (!v) return;
      const t = v.currentTime;
      if (clip && boundedRef.current && t >= clip.end) {
        if (loop) {
          v.currentTime = clip.start;
        } else {
          v.pause();
          v.currentTime = clip.end;
          setTime(clip.end);
          return;
        }
      }
      setTime(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, clip, loop]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused) return v.pause();
    if (clip) {
      if (v.currentTime < clip.start - 0.05 || v.currentTime >= clip.end - 0.1) v.currentTime = clip.start;
      boundedRef.current = true;
    } else boundedRef.current = false;
    v.play().catch(() => toast("Playback was blocked by the browser", { tone: "error" }));
  }, [clip]);

  const seek = useCallback(
    (t: number) => {
      const v = videoRef.current;
      const nt = clamp(t, 0, duration);
      if (v) v.currentTime = nt;
      setTime(nt);
      if (clip) boundedRef.current = nt >= clip.start && nt < clip.end;
    },
    [duration, clip],
  );

  // ---------- editing ----------
  const update = useCallback((p: Partial<Clip>) => setPatch((prev) => ({ ...prev, ...p })), []);

  const save = useCallback(() => {
    if (!project || !clip || !dirty) return;
    const errs = validateClip(clip, duration);
    if (Object.keys(errs).length) {
      toast("Fix the highlighted fields first", { tone: "error" });
      return;
    }
    db.updateClip(project.id, clip.id, patch);
    setPatch({});
    toast("Changes saved");
  }, [project, clip, dirty, patch, duration]);

  const addClipAtPlayhead = () => {
    if (!project) return;
    const start = +clamp(time, 0, Math.max(0, duration - 3)).toFixed(1);
    const end = +Math.min(duration, start + 15).toFixed(1);
    const ts = new Date().toISOString();
    const c: Clip = {
      id: uid("clip"),
      title: `Clip ${project.clips.length + 1}`,
      start,
      end,
      captionText: "",
      captionStyle: s.preferences.captionStyle,
      captionSize: s.preferences.captionSize,
      captionPosition: s.preferences.captionPosition,
      captionsEnabled: true,
      aspect: project.aspect,
      origin: "manual",
      thumbnail: project.thumbnail,
      createdAt: ts,
      updatedAt: ts,
    };
    db.addClips(project.id, [c]);
    doSelect(c.id);
    setLeftTab("clips");
    setMobileTab("edit");
    toast("Clip added", { description: `${formatTime(start)}–${formatTime(end)}. Drag the handles to adjust.` });
  };

  const findMoments = async () => {
    if (!project) return;
    if (project.source.kind !== "demo") return setFindOpen(true);
    if (project.clips.some((c) => c.origin === "demo_suggestion")) {
      const top = [...project.clips].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))[0];
      if (top) selectClip(top.id);
      toast("Sample suggestions are already loaded", { tone: "info", description: "Live AI analysis isn't connected in this prototype." });
      return;
    }
    setFinding(true);
    const clips = await analysis.suggest(project, s.preferences);
    db.addClips(project.id, clips);
    setFinding(false);
    doSelect(clips[0].id);
    toast(`Loaded ${clips.length} sample suggestions`, { description: "These are demo data, not a live analysis." });
  };

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.closest("input, textarea, select, [contenteditable=true]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
        return;
      }
      if (typing || document.querySelector("[role=dialog]")) return;
      if (e.key === " " && !el.closest("button")) {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === "i" && clip) {
        update({ start: +clamp(time, 0, clip.end - 1).toFixed(1) });
      } else if (e.key.toLowerCase() === "o" && clip) {
        update({ end: +clamp(time, clip.start + 1, duration).toFixed(1) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, togglePlay, update, clip, time, duration]);

  // warn before leaving with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (!project) {
    return (
      <EmptyState
        icon={FolderX}
        title="Project not found"
        description="It may have been deleted, or it belongs to another workspace."
        action={<ButtonLink href="/projects">Back to projects</ButtonLink>}
        className="min-h-[60vh]"
      />
    );
  }

  const client = s.clients.find((c) => c.id === project.clientId);
  const inClip = clip && time >= clip.start && time <= clip.end;

  const inspector = clip ? (
    <ClipInspector
      key={clip.id}
      clip={clip}
      duration={duration}
      currentTime={time}
      dirty={dirty}
      onChange={update}
      onSave={save}
      onDiscard={() => setPatch({})}
      onExport={() => setExportOpen(true)}
      onDelete={() => setConfirmDelete(true)}
    />
  ) : (
    <EmptyState icon={Sparkles} title="Select a clip" description="Choose a clip from the list to edit its timing, format and captions." />
  );

  const leftPanel = (
    <>
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line px-2">
        {(["clips", "exports"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setLeftTab(t)}
            className={cn("h-7 rounded-md px-2.5 text-[13px] capitalize transition-colors", leftTab === t ? "bg-active text-fg" : "text-fg-muted hover:text-fg")}
          >
            {t} <span className="text-fg-subtle tabular">{t === "clips" ? project.clips.length : project.exports.length}</span>
          </button>
        ))}
        <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Add clip at playhead" title="Add clip at playhead" onClick={addClipAtPlayhead}>
          <Plus />
        </Button>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {leftTab === "clips" ? (
          <ClipList clips={project.clips} selectedId={selectedId} dirtyId={dirty ? selectedId : null} onSelect={selectClip} onAdd={addClipAtPlayhead} onFind={findMoments} finding={finding} />
        ) : (
          <ExportList
            exports={project.exports}
            hasClip={(id) => project.clips.some((c) => c.id === id)}
            onReexport={(id) => {
              if (id !== selectedId) doSelect(id);
              setExportOpen(true);
            }}
          />
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-full flex-col xl:h-full">
      {/* header */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5 sm:px-5">
        <ButtonLink href="/projects" variant="ghost" size="icon-sm" aria-label="Back to projects">
          <ChevronLeft />
        </ButtonLink>
        <div className="min-w-0 flex-1">
          <button onClick={() => setRenaming(true)} className="block max-w-full truncate text-left text-sm font-medium hover:text-fg-muted" title="Edit project details">
            {project.name}
          </button>
          <p className="truncate text-xs text-fg-subtle">
            {client ? `${client.company} · ` : ""}
            {project.source.fileName} · {formatTime(duration)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ProjectStatusBadge project={project} />
          {project.source.kind === "demo" ? <DemoBadge>Demo footage</DemoBadge> : <DemoBadge>AI not connected</DemoBadge>}
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button variant="secondary" onClick={findMoments} loading={finding} className="flex-1 sm:flex-none">
            <Sparkles />
            Find moments
          </Button>
          <Button variant="secondary" onClick={addClipAtPlayhead} className="flex-1 sm:flex-none">
            <Plus />
            Add clip
          </Button>
          <Button variant="primary" onClick={() => (dirty ? save() : setExportOpen(true))} disabled={!clip} className="flex-1 sm:flex-none">
            <Download />
            {dirty ? "Save first" : "Export"}
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 xl:grid-cols-[248px_minmax(0,1fr)_300px] 2xl:grid-cols-[280px_minmax(0,1fr)_320px]">
        {/* clip list (desktop) */}
        {isDesktop && <aside className="flex min-h-0 flex-col border-r border-line">{leftPanel}</aside>}

        {/* stage */}
        <section className="@container flex min-w-0 flex-col">
          <Stage aspect={aspect}>
            {video.status === "loading" ? (
              <Skeleton className="h-full w-full rounded-none" />
            ) : video.status === "missing" ? (
              <MissingVideo projectId={project.id} />
            ) : (
              <>
                <video
                  ref={videoRef}
                  src={video.url}
                  playsInline
                  muted={muted}
                  preload="auto"
                  onLoadedMetadata={onLoaded}
                  onPlay={() => setPlaying(true)}
                  onPause={() => {
                    setPlaying(false);
                    if (videoRef.current) setTime(videoRef.current.currentTime);
                  }}
                  onSeeked={() => videoRef.current && !playing && setTime(videoRef.current.currentTime)}
                  onClick={togglePlay}
                  className="absolute inset-0 h-full w-full cursor-pointer object-cover"
                />
                {clip && inClip && <CaptionOverlay clip={clip} t={time - clip.start} />}
                {!playing && (
                  <button onClick={togglePlay} aria-label="Play" className="absolute inset-0 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/20">
                    <span className="flex size-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
                      <Play className="ml-0.5 size-5 fill-current" />
                    </span>
                  </button>
                )}
              </>
            )}
          </Stage>

          {/* transport */}
          <div className="flex items-center gap-1 border-t border-line px-3 py-2 sm:px-4">
            <Button variant="ghost" size="icon" aria-label="Back 5 seconds" onClick={() => seek(time - 5)} disabled={video.status !== "ready"}>
              <RotateCcw />
            </Button>
            <Button variant="secondary" size="icon" aria-label={playing ? "Pause" : clip ? "Play clip" : "Play"} onClick={togglePlay} disabled={video.status !== "ready"}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Forward 5 seconds" onClick={() => seek(time + 5)} disabled={video.status !== "ready"}>
              <RotateCw />
            </Button>
            <span className="ml-2 text-xs whitespace-nowrap text-fg-muted tabular">
              {formatTime(time, true)} <span className="text-fg-subtle">/ {formatTime(duration)}</span>
            </span>
            <div className="ml-auto flex items-center gap-1">
              {clip && (
                <Segmented
                  ariaLabel="Preview format"
                  size="sm"
                  value={clip.aspect}
                  onChange={(v) => update({ aspect: v })}
                  className="mr-1 hidden @[520px]:inline-flex"
                  options={[
                    { value: "9:16", label: "9:16" },
                    { value: "1:1", label: "1:1" },
                    { value: "16:9", label: "16:9" },
                  ]}
                />
              )}
              <Button variant={loop ? "secondary" : "ghost"} size="icon" aria-label="Loop clip" aria-pressed={loop} title="Loop clip preview" onClick={() => setLoop(!loop)}>
                <Repeat />
              </Button>
              <Button variant="ghost" size="icon" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>
                {muted ? <VolumeX /> : <Volume2 />}
              </Button>
            </div>
          </div>

          {/* timeline */}
          <div className="border-t border-line px-3 pt-2 pb-4 sm:px-4">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-fg-muted">Timeline</span>
              <button className="hidden items-center gap-1.5 text-xs text-fg-subtle hover:text-fg @[420px]:inline-flex" onClick={() => askClippy("Find the best moments in this video")}>
                <Sparkles className="size-3 text-accent" />
                Ask Clippy about this video
              </button>
            </div>
            {duration > 0 && (
              <Timeline
                duration={duration}
                clips={project.clips}
                selectedId={selectedId}
                selectedRange={clip ? { start: clip.start, end: clip.end } : null}
                currentTime={time}
                onSeek={seek}
                onSelect={selectClip}
                onRangeChange={(start, end) => update({ start, end })}
              />
            )}
          </div>

          {/* mobile / tablet panels */}
          {!isDesktop && (
          <div className="border-t border-line">
            <div className="flex gap-1 border-b border-line p-2">
              {(["edit", "clips"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setMobileTab(t)}
                  className={cn("h-8 flex-1 rounded-md text-[13px] transition-colors", mobileTab === t ? "bg-active text-fg" : "text-fg-muted")}
                >
                  {t === "edit" ? "Edit clip" : `Clips & exports (${project.clips.length})`}
                </button>
              ))}
            </div>
            {mobileTab === "edit" ? <div className="min-h-[420px]">{inspector}</div> : <div className="flex max-h-[70vh] min-h-[300px] flex-col">{leftPanel}</div>}
          </div>
          )}
        </section>

        {/* inspector (desktop) */}
        {isDesktop && <aside className="min-h-0 border-l border-line">{inspector}</aside>}
      </div>

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} project={project} clip={clip} videoUrl={video.status === "ready" ? video.url : null} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete clip?"
        description={`“${clip?.title}” will be removed from this project.`}
        onConfirm={() => {
          if (!clip) return;
          db.deleteClip(project.id, clip.id);
          setPatch({});
          toast("Clip deleted");
        }}
      />
      <Dialog
        open={!!pendingSelect}
        onClose={() => setPendingSelect(null)}
        size="sm"
        title="Save your changes?"
        description={`You have unsaved edits to “${clip?.title}”.`}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                const id = pendingSelect!;
                setPendingSelect(null);
                doSelect(id);
              }}
            >
              Discard
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const id = pendingSelect!;
                if (clip && Object.keys(validateClip(clip, duration)).length) {
                  setPendingSelect(null);
                  toast("Fix the highlighted fields first", { tone: "error" });
                  return;
                }
                save();
                setPendingSelect(null);
                doSelect(id);
              }}
            >
              Save and continue
            </Button>
          </>
        }
      />
      <FindMomentsDialog
        open={findOpen}
        onClose={() => setFindOpen(false)}
        onAdd={(n) => {
          const clips = placeholderClips(project, s.preferences, n, project.clips.length + 1);
          db.addClips(project.id, clips);
          doSelect(clips[0].id);
          setFindOpen(false);
          toast(`Added ${pluralize(clips.length, "placeholder clip")}`, { description: "Trim each one on the timeline." });
        }}
      />
      <RenameProjectDialog project={renaming ? project : null} onClose={() => setRenaming(false)} />
    </div>
  );
}

/** Fits a frame of the given aspect ratio inside the available stage area. */
function Stage({ aspect, children }: { aspect: keyof typeof ASPECT_VALUE; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ratio = ASPECT_VALUE[aspect];
  let w = 0;
  let h = 0;
  if (box) {
    w = Math.min(box.w, box.h * ratio);
    h = w / ratio;
  }
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.025),transparent_70%)] p-4 sm:p-6">
      <div ref={ref} className="flex h-[min(58vh,620px)] w-full items-center justify-center xl:h-full xl:min-h-[320px]">
        {box && (
          <div
            className="relative overflow-hidden rounded-lg bg-black shadow-pop ring-1 ring-white/10 transition-[width,height] duration-300 ease-out"
            style={{ width: w, height: h, containerType: "size" }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

function MissingVideo({ projectId }: { projectId: string }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const relink = async (file: File) => {
    const err = validateVideoFile(file);
    if (err) return toast(err, { tone: "error" });
    setBusy(true);
    try {
      const [meta, stored] = await Promise.all([readVideoMetadata(file), storage.upload(file)]);
      db.updateProject(projectId, {
        thumbnail: meta.thumbnail,
        source: { kind: "upload", storageKey: stored.key, fileName: file.name, mimeType: file.type, duration: meta.duration, sizeBytes: file.size },
      });
      toast("Video re-linked");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't load that file", { tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface p-6 text-center">
      <AlertCircle className="size-5 text-warning" />
      <p className="text-[13px] font-medium">Source video not found in this browser</p>
      <p className="max-w-[240px] text-xs text-fg-muted">Uploads are stored locally. If site data was cleared, choose the file again.</p>
      <Button size="sm" loading={busy} onClick={() => ref.current?.click()}>
        Re-link video
      </Button>
      <input ref={ref} type="file" accept="video/*" className="sr-only" onChange={(e) => e.target.files?.[0] && relink(e.target.files[0])} />
    </div>
  );
}

function FindMomentsDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (n: number) => void }) {
  const [count, setCount] = useState("5");
  const n = parseInt(count, 10);
  const invalid = !Number.isInteger(n) || n < 1 || n > 20;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title="AI analysis isn't connected"
      description="Clippy can't find moments in your own footage until transcription and an AI model are connected. Meanwhile, you can add evenly spaced placeholder clips and trim them by hand."
      footer={
        <>
          <Link href="/help#integrations" className="mr-auto self-center text-xs text-fg-muted hover:text-fg">
            How to connect
          </Link>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={invalid} onClick={() => onAdd(n)}>
            Add placeholders
          </Button>
        </>
      }
    >
      <Field label="Number of clips" error={invalid ? "Choose between 1 and 20." : null}>
        {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} />}
      </Field>
    </Dialog>
  );
}
