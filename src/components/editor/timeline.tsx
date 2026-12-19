"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/types";
import { clamp, cn, formatTime } from "@/lib/utils";

const MIN_LEN = 1;

/** Picks a ruler interval that keeps labels at least ~64px apart. */
function tickStep(duration: number, width: number) {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
  return steps.find((s) => (s / duration) * width >= 64) ?? 3600;
}

/**
 * Source timeline: ruler, clip ranges, playhead. The selected clip has draggable
 * start/end handles; dragging its body moves the whole range.
 */
export function Timeline({
  duration,
  clips,
  selectedId,
  selectedRange,
  currentTime,
  onSeek,
  onSelect,
  onRangeChange,
}: {
  duration: number;
  clips: Clip[];
  selectedId: string | null;
  selectedRange: { start: number; end: number } | null;
  currentTime: number;
  onSeek: (t: number) => void;
  onSelect: (id: string) => void;
  onRangeChange: (start: number, end: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [drag, setDrag] = useState<null | { kind: "start" | "end" | "move" | "seek"; originX: number; start: number; end: number }>(null);
  const pct = (t: number) => `${(clamp(t, 0, duration) / duration) * 100}%`;

  const timeAt = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return clamp(((clientX - r.left) / r.width) * duration, 0, duration);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const r = trackRef.current!.getBoundingClientRect();
    const dt = ((e.clientX - drag.originX) / r.width) * duration;
    if (drag.kind === "seek") return onSeek(timeAt(e.clientX));
    if (drag.kind === "start") onRangeChange(+clamp(drag.start + dt, 0, drag.end - MIN_LEN).toFixed(1), drag.end);
    else if (drag.kind === "end") onRangeChange(drag.start, +clamp(drag.end + dt, drag.start + MIN_LEN, duration).toFixed(1));
    else {
      const len = drag.end - drag.start;
      const s = clamp(drag.start + dt, 0, duration - len);
      onRangeChange(+s.toFixed(1), +(s + len).toFixed(1));
    }
  };

  const begin = (kind: "start" | "end" | "move" | "seek", e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    trackRef.current?.setPointerCapture?.(e.pointerId);
    setDrag({ kind, originX: e.clientX, start: selectedRange?.start ?? 0, end: selectedRange?.end ?? 0 });
  };

  const step = tickStep(duration, width);
  const ticks = Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step);

  const nudge = (e: React.KeyboardEvent, kind: "start" | "end") => {
    if (!selectedRange) return;
    const d = e.key === "ArrowLeft" ? -0.5 : e.key === "ArrowRight" ? 0.5 : 0;
    if (!d) return;
    e.preventDefault();
    if (kind === "start") onRangeChange(+clamp(selectedRange.start + d, 0, selectedRange.end - MIN_LEN).toFixed(1), selectedRange.end);
    else onRangeChange(selectedRange.start, +clamp(selectedRange.end + d, selectedRange.start + MIN_LEN, duration).toFixed(1));
  };

  return (
    <div className="select-none">
      <div className="relative mb-1 h-4 text-[10px] text-fg-subtle tabular">
        {ticks.map((t) => (
          <span key={t} className={cn("absolute", t === 0 ? "" : t / duration > 0.97 ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: pct(t) }}>
            {formatTime(t)}
          </span>
        ))}
      </div>
      <div
        ref={trackRef}
        className="relative h-14 cursor-pointer touch-none rounded-md border border-line bg-white/[0.025]"
        onPointerDown={(e) => {
          onSeek(timeAt(e.clientX));
          begin("seek", e);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          if (drag?.kind === "move" && Math.abs(e.clientX - drag.originX) < 3) onSeek(timeAt(e.clientX));
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        role="slider"
        aria-label="Timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        aria-valuetext={formatTime(currentTime)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") onSeek(clamp(currentTime - 5, 0, duration));
          if (e.key === "ArrowRight") onSeek(clamp(currentTime + 5, 0, duration));
        }}
      >
        {/* tick lines */}
        {ticks.map((t) => (
          <span key={t} className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: pct(t) }} />
        ))}
        {/* clip ranges */}
        {clips.map((c) => {
          const sel = c.id === selectedId;
          const r = sel && selectedRange ? selectedRange : c;
          return (
            <div
              key={c.id}
              className={cn(
                "absolute top-2 bottom-2 rounded-[5px] border transition-colors",
                sel ? "z-10 border-accent bg-accent/30" : "border-white/15 bg-white/[0.07] hover:bg-white/[0.12]",
              )}
              style={{ left: pct(r.start), width: `calc(${pct(r.end - r.start)})` }}
              onPointerDown={(e) => {
                if (!sel) {
                  e.stopPropagation();
                  onSelect(c.id);
                  return;
                }
                begin("move", e);
              }}
              title={`${c.title} (${formatTime(r.start)}–${formatTime(r.end)})`}
            >
              {sel && (
                <>
                  <span
                    role="slider"
                    tabIndex={0}
                    aria-label="Clip start"
                    aria-valuetext={formatTime(r.start, true)}
                    aria-valuenow={r.start}
                    onKeyDown={(e) => nudge(e, "start")}
                    onPointerDown={(e) => begin("start", e)}
                    className="absolute -top-1 -bottom-1 -left-1.5 flex w-3 cursor-ew-resize items-center justify-center rounded-sm bg-accent focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span className="h-3 w-px bg-white/80" />
                  </span>
                  <span
                    role="slider"
                    tabIndex={0}
                    aria-label="Clip end"
                    aria-valuetext={formatTime(r.end, true)}
                    aria-valuenow={r.end}
                    onKeyDown={(e) => nudge(e, "end")}
                    onPointerDown={(e) => begin("end", e)}
                    className="absolute -top-1 -right-1.5 -bottom-1 flex w-3 cursor-ew-resize items-center justify-center rounded-sm bg-accent focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span className="h-3 w-px bg-white/80" />
                  </span>
                </>
              )}
            </div>
          );
        })}
        {/* playhead */}
        <div className="pointer-events-none absolute -top-1 -bottom-1 z-20 w-px bg-white" style={{ left: pct(currentTime) }}>
          <span className="absolute -top-0.5 left-1/2 size-2 -translate-x-1/2 rotate-45 rounded-[1px] bg-white" />
        </div>
      </div>
    </div>
  );
}
