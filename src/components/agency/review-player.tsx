"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Clip, Project } from "@/lib/types";
import { cn, formatTime } from "@/lib/utils";
import { CaptionOverlay } from "@/components/editor/caption-overlay";
import { useProjectVideo } from "@/components/editor/use-project-video";
import { Skeleton } from "@/components/ui/misc";

/** Plays a single clip (looping its range, captions burned in) for review. */
export function ReviewPlayer({ project, clip, className }: { project: Project; clip?: Clip; className?: string }) {
  const video = useProjectVideo(project);
  const ref = useRef<HTMLVideoElement>(null);
  const start = clip?.start ?? 0;
  const end = clip?.end ?? project.source.duration;
  const [t, setT] = useState(start);
  const [playing, setPlaying] = useState(false);
  const aspect = clip?.aspect ?? project.aspect;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const v = ref.current;
      if (!v) return;
      if (v.currentTime >= end || v.currentTime < start - 0.5) v.currentTime = start;
      setT(v.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, start, end]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < start || v.currentTime >= end) v.currentTime = start;
      v.play().catch(() => {});
    } else v.pause();
  };

  const frame = aspect === "16:9" ? "w-full aspect-video" : aspect === "1:1" ? "h-[min(52vh,460px)] aspect-square" : "h-[min(60vh,560px)] aspect-[9/16]";

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className={cn("relative max-w-full overflow-hidden rounded-lg bg-black ring-1 ring-white/10", frame)} style={{ containerType: "size" }}>
        {video.status === "loading" ? (
          <Skeleton className="h-full w-full rounded-none" />
        ) : video.status === "missing" ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-fg-muted">The source video isn&apos;t available in this browser.</div>
        ) : (
          <>
            <video
              ref={ref}
              src={video.url}
              playsInline
              preload="auto"
              onLoadedMetadata={() => {
                if (ref.current) ref.current.currentTime = start;
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onClick={toggle}
              className="absolute inset-0 h-full w-full cursor-pointer object-cover"
            />
            {clip && t >= clip.start && t <= clip.end && <CaptionOverlay clip={clip} t={t - clip.start} />}
            {!playing && (
              <button onClick={toggle} aria-label="Play" className="absolute inset-0 flex items-center justify-center bg-black/10">
                <span className="flex size-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
                  <Play className="ml-0.5 size-5 fill-current" />
                </span>
              </button>
            )}
          </>
        )}
      </div>
      <div className="mt-3 flex w-full max-w-md items-center gap-3">
        <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line-strong hover:bg-hover">
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full bg-white/70" style={{ width: `${Math.min(100, Math.max(0, ((t - start) / (end - start)) * 100))}%` }} />
        </div>
        <span className="shrink-0 text-xs text-fg-muted tabular">
          {formatTime(Math.max(0, t - start))} / {formatTime(end - start)}
        </span>
      </div>
    </div>
  );
}
