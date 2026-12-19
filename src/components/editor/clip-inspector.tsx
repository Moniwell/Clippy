"use client";

import { useState } from "react";
import { Download, Lightbulb, Minus, Plus, Trash2 } from "lucide-react";
import type { AspectRatio, CaptionPosition, CaptionSize, CaptionStyle, Clip } from "@/lib/types";
import { CAPTION_STYLES } from "@/lib/captions";
import { HIGHLIGHT_COLOR } from "@/lib/services/render";
import { clamp, cn, formatDuration, formatTime, parseTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Switch, Textarea } from "@/components/ui/form";
import { DemoBadge } from "@/components/ui/misc";

export function validateClip(clip: Clip, duration: number): Partial<Record<"title" | "start" | "end", string>> {
  const e: Partial<Record<"title" | "start" | "end", string>> = {};
  if (!clip.title.trim()) e.title = "Give the clip a title.";
  if (clip.start < 0) e.start = "Start can't be negative.";
  if (clip.end > duration + 0.05) e.end = `End can't be after ${formatTime(duration, true)}.`;
  if (clip.end - clip.start < 1) e.end = "Clips must be at least 1 second long.";
  return e;
}

export function ClipInspector({
  clip,
  duration,
  currentTime,
  dirty,
  onChange,
  onSave,
  onDiscard,
  onExport,
  onDelete,
}: {
  clip: Clip;
  duration: number;
  currentTime: number;
  dirty: boolean;
  onChange: (patch: Partial<Clip>) => void;
  onSave: () => void;
  onDiscard: () => void;
  onExport: () => void;
  onDelete: () => void;
}) {
  const errors = validateClip(clip, duration);
  const valid = Object.keys(errors).length === 0;
  const len = clip.end - clip.start;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="scrollbar-thin flex-1 overflow-y-auto">
        <Section>
          <Field label="Clip title" error={errors.title}>
            {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={clip.title} onChange={(e) => onChange({ title: e.target.value })} />}
          </Field>
          {clip.origin === "demo_suggestion" && clip.reason && (
            <div className="mt-3 rounded-lg border border-line bg-white/[0.02] p-3">
              <div className="mb-1.5 flex items-center gap-2">
                <Lightbulb className="size-3.5 text-warning" />
                <span className="text-xs font-medium">Why this moment</span>
                <DemoBadge className="ml-auto">Sample</DemoBadge>
              </div>
              <p className="text-xs leading-relaxed text-fg-muted">{clip.reason}</p>
            </div>
          )}
        </Section>

        <Section title="Timing" aside={<span className="text-xs text-fg-muted tabular">{formatDuration(len)}</span>}>
          <div className="grid grid-cols-2 gap-3">
            <TimeField
              label="Start"
              value={clip.start}
              error={errors.start}
              onCommit={(v) => onChange({ start: clamp(v, 0, clip.end - 1) })}
              onNudge={(d) => onChange({ start: +clamp(clip.start + d, 0, clip.end - 1).toFixed(1) })}
              onPlayhead={() => onChange({ start: +clamp(currentTime, 0, clip.end - 1).toFixed(1) })}
            />
            <TimeField
              label="End"
              value={clip.end}
              error={errors.end}
              onCommit={(v) => onChange({ end: clamp(v, clip.start + 1, duration) })}
              onNudge={(d) => onChange({ end: +clamp(clip.end + d, clip.start + 1, duration).toFixed(1) })}
              onPlayhead={() => onChange({ end: +clamp(currentTime, clip.start + 1, duration).toFixed(1) })}
            />
          </div>
          <p className="mt-2 text-[11px] text-fg-subtle">
            Drag the handles on the timeline, or press <span className="text-fg-muted">I</span> / <span className="text-fg-muted">O</span> to set in and out at the playhead.
          </p>
        </Section>

        <Section title="Format">
          <Segmented<AspectRatio>
            ariaLabel="Aspect ratio"
            className="w-full"
            value={clip.aspect}
            onChange={(v) => onChange({ aspect: v })}
            options={[
              { value: "9:16", label: "9:16" },
              { value: "1:1", label: "1:1" },
              { value: "16:9", label: "16:9" },
            ]}
          />
        </Section>

        <Section title="Captions" aside={<Switch checked={clip.captionsEnabled} onChange={(v) => onChange({ captionsEnabled: v })} label="Show captions" />}>
          <div className={cn("flex flex-col gap-4 transition-opacity", !clip.captionsEnabled && "pointer-events-none opacity-40")}>
            <Field label="Caption text" hint="Paced evenly across the clip, four words at a time.">
              {(id, d) => (
                <Textarea
                  id={id}
                  aria-describedby={d}
                  rows={4}
                  value={clip.captionText}
                  onChange={(e) => onChange({ captionText: e.target.value })}
                  placeholder="Type what's said in this clip…"
                />
              )}
            </Field>
            <div>
              <p className="mb-1.5 text-[13px] font-medium">Style</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Caption style">
                {CAPTION_STYLES.map((st) => (
                  <button
                    key={st.id}
                    role="radio"
                    aria-checked={clip.captionStyle === st.id}
                    onClick={() => onChange({ captionStyle: st.id as CaptionStyle })}
                    className={cn(
                      "flex h-14 flex-col items-center justify-center gap-1 rounded-lg border bg-[#1a1a22] transition-colors",
                      clip.captionStyle === st.id ? "border-accent ring-1 ring-accent/40" : "border-line-strong hover:border-white/25",
                    )}
                  >
                    <StylePreview style={st.id as CaptionStyle} />
                    <span className="text-[10px] text-fg-muted">{st.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-[13px] font-medium">Size</p>
                <Segmented<CaptionSize>
                  ariaLabel="Caption size"
                  size="sm"
                  className="w-full"
                  value={clip.captionSize}
                  onChange={(v) => onChange({ captionSize: v })}
                  options={[
                    { value: "s", label: "S", title: "Small" },
                    { value: "m", label: "M", title: "Medium" },
                    { value: "l", label: "L", title: "Large" },
                    { value: "xl", label: "XL", title: "Extra large" },
                  ]}
                />
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-medium">Position</p>
                <Segmented<CaptionPosition>
                  ariaLabel="Caption position"
                  size="sm"
                  className="w-full"
                  value={clip.captionPosition}
                  onChange={(v) => onChange({ captionPosition: v })}
                  options={[
                    { value: "bottom", label: "Lower" },
                    { value: "middle", label: "Middle" },
                  ]}
                />
              </div>
            </div>
          </div>
        </Section>

        <div className="px-4 py-4">
          <Button variant="ghost" size="sm" className="text-fg-muted hover:text-danger" onClick={onDelete}>
            <Trash2 />
            Delete clip
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-line bg-surface p-3">
        {dirty ? (
          <>
            <Button variant="ghost" onClick={onDiscard}>
              Discard
            </Button>
            <Button variant="primary" className="flex-1" onClick={onSave} disabled={!valid}>
              Save changes
            </Button>
          </>
        ) : (
          <>
            <span className="flex-1 text-xs text-fg-subtle">All changes saved</span>
            <Button variant="primary" onClick={onExport} disabled={!valid}>
              <Download />
              Export
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, aside, children }: { title?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4">
      {title && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-medium tracking-wide text-fg-muted uppercase">{title}</h3>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

function TimeField({
  label,
  value,
  error,
  onCommit,
  onNudge,
  onPlayhead,
}: {
  label: string;
  value: number;
  error?: string;
  onCommit: (v: number) => void;
  onNudge: (d: number) => void;
  onPlayhead: () => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const v = parseTime(text);
    if (v === null) {
      setLocalError("Use m:ss or m:ss.s");
      return;
    }
    setLocalError(null);
    setText(null);
    onCommit(v);
  };
  return (
    <Field label={label} error={localError ?? error}>
      {(id, d, inv) => (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={`${label} back 0.5 seconds`} onClick={() => onNudge(-0.5)}>
              <Minus />
            </Button>
            <Input
              id={id}
              aria-describedby={d}
              aria-invalid={inv}
              className="h-7 px-1.5 text-center tabular"
              value={text ?? formatTime(value, true)}
              onFocus={() => setText(formatTime(value, true))}
              onChange={(e) => setText(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") {
                  setText(null);
                  setLocalError(null);
                }
              }}
            />
            <Button variant="ghost" size="icon-sm" aria-label={`${label} forward 0.5 seconds`} onClick={() => onNudge(0.5)}>
              <Plus />
            </Button>
          </div>
          <button onClick={onPlayhead} className="text-left text-[11px] text-fg-subtle hover:text-fg">
            Set to playhead
          </button>
        </div>
      )}
    </Field>
  );
}

function StylePreview({ style }: { style: CaptionStyle }) {
  const base = "text-[11px] leading-none";
  if (style === "bold") return <span className={cn(base, "font-extrabold text-white uppercase")} style={{ WebkitTextStroke: "3px #000", paintOrder: "stroke fill" }}>Aa Bb</span>;
  if (style === "clean") return <span className={cn(base, "font-semibold text-white")} style={{ textShadow: "0 1px 4px rgba(0,0,0,.8)" }}>Aa Bb</span>;
  if (style === "boxed") return <span className={cn(base, "rounded-[3px] bg-black/80 px-1 py-0.5 font-semibold text-white")}>Aa Bb</span>;
  return (
    <span className={cn(base, "font-extrabold uppercase")} style={{ WebkitTextStroke: "3px #000", paintOrder: "stroke fill" }}>
      <span className="text-white">Aa </span>
      <span style={{ color: HIGHLIGHT_COLOR }}>Bb</span>
    </span>
  );
}
