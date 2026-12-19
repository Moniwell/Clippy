"use client";

import { Download, Film, Plus, Sparkles } from "lucide-react";
import type { Clip, ExportRecord } from "@/lib/types";
import { cn, formatBytes, formatDuration, formatTime, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DemoBadge, EmptyState } from "@/components/ui/misc";

export function ClipList({
  clips,
  selectedId,
  dirtyId,
  onSelect,
  onAdd,
  onFind,
  finding,
}: {
  clips: Clip[];
  selectedId: string | null;
  dirtyId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onFind: () => void;
  finding: boolean;
}) {
  if (clips.length === 0) {
    return (
      <EmptyState
        icon={Film}
        title="No clips yet"
        description="Add a clip at the playhead, or load suggestions."
        action={
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={onFind} loading={finding}>
              <Sparkles />
              Find moments
            </Button>
            <Button variant="ghost" onClick={onAdd}>
              <Plus />
              Add clip at playhead
            </Button>
          </div>
        }
      />
    );
  }
  const sorted = [...clips].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.start - b.start);
  return (
    <ul className="flex flex-col gap-1 p-2">
      {sorted.map((c) => {
        const sel = c.id === selectedId;
        return (
          <li key={c.id}>
            <button
              onClick={() => onSelect(c.id)}
              aria-current={sel}
              className={cn(
                "flex w-full gap-3 rounded-lg border p-2 text-left transition-colors",
                sel ? "border-accent/50 bg-accent-soft" : "border-transparent hover:bg-hover",
              )}
            >
              <div className="relative aspect-[9/16] w-11 shrink-0 overflow-hidden rounded-md border border-line bg-elevated">
                {c.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.thumbnail} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <div className="flex items-start gap-2">
                  <p className="line-clamp-2 flex-1 text-[13px] leading-snug font-medium">{c.title || "Untitled clip"}</p>
                  {c.score !== undefined && <span className="shrink-0 rounded bg-white/[0.06] px-1.5 text-[11px] font-medium tabular text-fg-muted">{c.score}</span>}
                </div>
                <p className="mt-1 text-[11px] text-fg-subtle tabular">
                  {formatTime(c.start)}–{formatTime(c.end)} · {formatDuration(c.end - c.start)}
                  {dirtyId === c.id && <span className="ml-1.5 text-warning">· Unsaved</span>}
                </p>
                <div className="mt-1.5">
                  {c.origin === "demo_suggestion" ? (
                    <DemoBadge>Demo suggestion</DemoBadge>
                  ) : c.origin === "ai_suggestion" ? (
                    <span className="text-[11px] text-accent">AI suggestion</span>
                  ) : c.origin === "placeholder" ? (
                    <span className="text-[11px] text-fg-subtle">Placeholder — trim manually</span>
                  ) : (
                    <span className="text-[11px] text-fg-subtle">Added manually</span>
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ExportList({ exports, onReexport, hasClip }: { exports: ExportRecord[]; onReexport: (clipId: string) => void; hasClip: (id: string) => boolean }) {
  if (!exports.length) {
    return <EmptyState icon={Download} title="No exports yet" description="Exported clips are listed here with their format and size." />;
  }
  return (
    <ul className="flex flex-col p-2">
      {exports.map((e) => (
        <li key={e.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-hover">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-elevated">
            <Download className="size-3.5 text-fg-muted" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{e.clipTitle}</p>
            <p className="text-[11px] text-fg-subtle">
              {e.format} · {e.aspect} · {formatBytes(e.sizeBytes)} · {timeAgo(e.createdAt)}
            </p>
          </div>
          {hasClip(e.clipId) && (
            <Button variant="ghost" size="sm" onClick={() => onReexport(e.clipId)} title="Files aren't kept after download, so this renders the clip again.">
              Export again
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
