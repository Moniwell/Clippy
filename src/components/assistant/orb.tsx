"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { blendShapes, easeInOutCubic, liveShape, shapePaths, type OrbShape, type OrbState } from "./orb-engine";

export type OrbPalette = "aurora" | "indigo" | "ember";

const PALETTES: Record<OrbPalette, { a1: string; a2: string; a3: string; aDark: string; b1: string; b2: string; b3: string; bDark: string }> = {
  aurora: { a1: "#f2fffa", a2: "#8ff3cf", a3: "#3fcf9f", aDark: "#0c2a21", b1: "#9b6dff", b2: "#b9a8ff", b3: "#e6f0ff", bDark: "#1b1240" },
  indigo: { a1: "#eef0ff", a2: "#9a9dff", a3: "#5b5ff5", aDark: "#12133d", b1: "#7c3aed", b2: "#a78bfa", b3: "#e9e3ff", bDark: "#1d1240" },
  ember: { a1: "#fff6e8", a2: "#ffbf5c", a3: "#ff7a1f", aDark: "#2e1607", b1: "#ff3d5a", b2: "#ff8aa0", b3: "#ffe3ea", bDark: "#33101a" },
};

/** The text colour that goes with each palette, for the state label under the orb. */
export const ORB_LABEL_COLOR: Record<OrbPalette, string> = { aurora: "#8ff3cf", indigo: "#9a9dff", ember: "#ffbf5c" };

const MORPH_MS = 900;

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Clippy's voice orb: two glassy ribbons that change shape with each state and morph from
 * one state into the next. Paths are updated straight on the DOM each frame, so the loop
 * never re-renders React. With reduced motion the shapes hold still and switch without morphing.
 */
export function ClippyOrb({
  state,
  palette = "aurora",
  size = 240,
  className,
  label,
}: {
  state: OrbState;
  palette?: OrbPalette;
  size?: number;
  className?: string;
  /** accessible name; leave out when the state is announced elsewhere */
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const stateRef = useRef(state);
  const pal = PALETTES[palette];

  // deterministic first frame, so server and client render the same markup; kept fixed after
  // that so a re-render never overwrites the shape the animation loop has drawn
  const [initial] = useState(() => shapePaths(liveShape(state, 0)));

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const parts = {
      a: Array.from(svg.querySelectorAll<SVGPathElement>('[data-part="a"]')),
      b: Array.from(svg.querySelectorAll<SVGPathElement>('[data-part="b"]')),
      c: Array.from(svg.querySelectorAll<SVGPathElement>('[data-part="c"]')),
    };
    const draw = (shape: OrbShape) => {
      const p = shapePaths(shape);
      for (const k of ["a", "b", "c"] as const) for (const el of parts[k]) el.setAttribute("d", p[k]);
    };

    const t0 = performance.now();
    let raf = 0;
    let shown = stateRef.current;
    let current: OrbShape | null = null;
    let from: OrbShape | null = null;
    let fromAt = 0;

    const frame = () => {
      const now = performance.now();
      const reduced = prefersReducedMotion();
      const st = stateRef.current;
      if (st !== shown) {
        if (current && !reduced) {
          from = current;
          fromAt = now;
        }
        shown = st;
      }
      let shape = liveShape(st, reduced ? 0 : now - t0);
      if (from) {
        const k = Math.min(1, (now - fromAt) / MORPH_MS);
        shape = blendShapes(from, shape, easeInOutCubic(k));
        if (k >= 1) from = null;
      }
      current = shape;
      draw(shape);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const id = (n: string) => `orb-${uid}-${n}`;
  const url = (n: string) => `url(#${id(n)})`;

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 200 200"
        className={cn(
          "absolute -inset-[22%] h-[144%] w-[144%] overflow-visible transition-[filter,opacity] duration-700 motion-reduce:transition-none",
          state === "muted" && "opacity-70 grayscale brightness-[.55]",
        )}
      >
        <defs>
          <clipPath id={id("ca")}>
            <path data-part="a" d={initial.a} />
          </clipPath>
          <clipPath id={id("cb")}>
            <path data-part="b" d={initial.b} />
          </clipPath>
          <clipPath id={id("cc")}>
            <path data-part="c" d={initial.c} />
          </clipPath>
          <linearGradient id={id("ga")} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={pal.a1} />
            <stop offset=".4" stopColor={pal.a2} />
            <stop offset="1" stopColor={pal.a3} />
          </linearGradient>
          <linearGradient id={id("gb")} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pal.b1} />
            <stop offset=".55" stopColor={pal.b2} />
            <stop offset="1" stopColor={pal.b3} />
          </linearGradient>
          <filter id={id("rim")} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id={id("glow")} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter={url("glow")}>
          {/* mint ribbon: dark glass body, faint tint, glowing rim clipped inside, hairline edge */}
          <path data-part="a" d={initial.a} fill={pal.aDark} fillOpacity={0.6} />
          <path data-part="a" d={initial.a} fill={url("ga")} fillOpacity={0.12} />
          <path data-part="a" d={initial.a} fill="none" stroke={url("ga")} strokeWidth={13} clipPath={url("ca")} filter={url("rim")} />
          <path data-part="a" d={initial.a} fill="none" stroke={pal.a1} strokeOpacity={0.35} strokeWidth={0.5} />
          {/* violet ribbon */}
          <path data-part="b" d={initial.b} fill={pal.bDark} fillOpacity={0.55} />
          <path data-part="b" d={initial.b} fill={url("gb")} fillOpacity={0.12} />
          <path data-part="b" d={initial.b} fill="none" stroke={url("gb")} strokeWidth={13} clipPath={url("cb")} filter={url("rim")} />
          <path data-part="b" d={initial.b} fill="none" stroke={pal.b3} strokeOpacity={0.35} strokeWidth={0.5} />
          {/* inner fold highlight */}
          <path data-part="c" d={initial.c} fill="none" stroke={pal.a1} strokeWidth={8} strokeOpacity={0.6} clipPath={url("cc")} filter={url("rim")} />
        </g>
      </svg>
    </div>
  );
}
