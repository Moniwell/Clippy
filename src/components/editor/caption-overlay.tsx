"use client";

import type { CSSProperties } from "react";
import type { Clip } from "@/lib/types";
import { CAPTION_SCALE, captionAt } from "@/lib/captions";
import { HIGHLIGHT_COLOR } from "@/lib/services/render";
import { cn } from "@/lib/utils";

/**
 * HTML preview of burned-in captions. Sizing uses container query units so it matches the
 * canvas renderer (font size = 6.5% of the frame's shorter side × size scale).
 * The parent must set `container-type: size`.
 */
export function CaptionOverlay({
  clip,
  t,
  className,
}: {
  clip: Pick<Clip, "captionText" | "captionStyle" | "captionSize" | "captionPosition" | "captionsEnabled" | "start" | "end">;
  t: number; // seconds relative to clip start
  className?: string;
}) {
  if (!clip.captionsEnabled || !clip.captionText.trim()) return null;
  const cue = captionAt(clip.captionText, clip.end - clip.start, t);
  if (!cue) return null;
  const st = clip.captionStyle;
  const upper = st === "bold" || st === "highlight";
  const style: CSSProperties = {
    fontSize: `calc(6.5cqmin * ${CAPTION_SCALE[clip.captionSize]})`,
    lineHeight: 1.25,
    top: clip.captionPosition === "middle" ? "50%" : "78%",
    fontWeight: st === "clean" || st === "boxed" ? 600 : 800,
  };
  const wordStyle: CSSProperties =
    st === "bold" || st === "highlight"
      ? { WebkitTextStroke: "0.16em rgba(0,0,0,0.85)", paintOrder: "stroke fill" }
      : st === "clean"
        ? { textShadow: "0 0.04em 0.25em rgba(0,0,0,0.75)" }
        : {};
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 flex -translate-y-1/2 justify-center px-[8%] text-center", className)} style={style} aria-hidden>
      <span
        className={cn("max-w-full", upper && "uppercase", st === "boxed" && "rounded-[0.18em] bg-[rgba(10,10,12,0.78)] px-[0.4em] py-[0.1em]")}
        style={st === "boxed" ? { boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } : undefined}
      >
        {cue.words.map((w, i) => (
          <span key={i} style={{ ...wordStyle, color: st === "highlight" && i === cue.active ? HIGHLIGHT_COLOR : "#fff" }}>
            {w}
            {i < cue.words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </div>
  );
}
