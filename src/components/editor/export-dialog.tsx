"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download } from "lucide-react";
import type { Clip, Project } from "@/lib/types";
import { db } from "@/lib/store/store";
import { downloadBlob, renderer, slugify, type RenderResult } from "@/lib/services/render";
import { formatBytes, formatDuration } from "@/lib/utils";
import { CAPTION_SIZE_LABEL } from "@/lib/captions";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { Dialog, toast } from "@/components/ui/overlay";

type Phase = { k: "ready" } | { k: "rendering"; progress: number } | { k: "done"; result: RenderResult } | { k: "error"; message: string };

export function ExportDialog({ open, onClose, project, clip, videoUrl }: { open: boolean; onClose: () => void; project: Project; clip: Clip | null; videoUrl: string | null }) {
  if (!open || !clip) return null;
  return <ExportInner key={clip.id} onClose={onClose} project={project} clip={clip} videoUrl={videoUrl} />;
}

function ExportInner({ onClose, project, clip, videoUrl }: { onClose: () => void; project: Project; clip: Clip; videoUrl: string | null }) {
  const [phase, setPhase] = useState<Phase>({ k: "ready" });
  const abortRef = useRef<AbortController | null>(null);
  const supported = renderer.isSupported();
  const duration = clip.end - clip.start;

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = async () => {
    if (!videoUrl) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setPhase({ k: "rendering", progress: 0 });
    try {
      const result = await renderer.render({
        src: videoUrl,
        start: clip.start,
        end: clip.end,
        aspect: clip.aspect,
        caption: clip.captionsEnabled && clip.captionText.trim() ? { text: clip.captionText, style: clip.captionStyle, size: clip.captionSize, position: clip.captionPosition } : null,
        signal: ctrl.signal,
        onProgress: (p) => setPhase((ph) => (ph.k === "rendering" ? { k: "rendering", progress: p } : ph)),
      });
      downloadBlob(result.blob, `${slugify(clip.title)}-${clip.aspect.replace(":", "x")}.${result.extension}`);
      db.addExport(project.id, {
        clipId: clip.id,
        clipTitle: clip.title,
        aspect: clip.aspect,
        format: result.format,
        sizeBytes: result.blob.size,
        durationSec: duration,
      });
      setPhase({ k: "done", result });
      toast("Export complete", { description: `${clip.title} · ${result.format} · ${formatBytes(result.blob.size)}` });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return setPhase({ k: "ready" });
      setPhase({ k: "error", message: err instanceof Error ? err.message : "Export failed." });
    }
  };

  const busy = phase.k === "rendering";

  return (
    <Dialog
      open
      onClose={busy ? () => abortRef.current?.abort() : onClose}
      title="Export clip"
      description="Rendered in your browser in real time, with captions burned in."
      footer={
        phase.k === "done" ? (
          <>
            <Button variant="ghost" onClick={() => downloadBlob(phase.result.blob, `${slugify(clip.title)}.${phase.result.extension}`)}>
              <Download />
              Download again
            </Button>
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </>
        ) : busy ? (
          <Button variant="ghost" onClick={() => abortRef.current?.abort()}>
            Cancel export
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={start} disabled={!supported || !videoUrl}>
              <Download />
              {phase.k === "error" ? "Try again" : "Export"}
            </Button>
          </>
        )
      }
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-line bg-bg/50 p-4 text-[13px]">
        <div className="col-span-2">
          <dt className="text-xs text-fg-subtle">Clip</dt>
          <dd className="mt-0.5 truncate font-medium">{clip.title}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">Length</dt>
          <dd className="mt-0.5 tabular">{formatDuration(duration)}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">Format</dt>
          <dd className="mt-0.5">{clip.aspect}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">Captions</dt>
          <dd className="mt-0.5 capitalize">{clip.captionsEnabled && clip.captionText.trim() ? `${clip.captionStyle} · ${CAPTION_SIZE_LABEL[clip.captionSize]}` : "Off"}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">Output</dt>
          <dd className="mt-0.5">MP4 or WebM (browser-dependent)</dd>
        </div>
      </dl>

      <div className="mt-4">
        {!supported ? (
          <Notice tone="error">This browser can&apos;t record video. Try the latest Chrome, Edge or Firefox.</Notice>
        ) : !videoUrl ? (
          <Notice tone="error">The source video isn&apos;t available, so this clip can&apos;t be exported.</Notice>
        ) : phase.k === "rendering" ? (
          <div>
            <div className="mb-2 flex justify-between text-xs text-fg-muted tabular">
              <span>Rendering… keep this tab open</span>
              <span>{Math.round(phase.progress * 100)}%</span>
            </div>
            <Progress value={phase.progress} />
          </div>
        ) : phase.k === "done" ? (
          <Notice tone="success">
            Saved {phase.result.format} ({formatBytes(phase.result.blob.size)}) to your downloads.
          </Notice>
        ) : phase.k === "error" ? (
          <Notice tone="error">{phase.message}</Notice>
        ) : (
          <p className="text-xs leading-relaxed text-fg-subtle">
            Export takes about as long as the clip ({formatDuration(duration)}). Server-side FFmpeg rendering can replace this later for faster MP4 output.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Notice({ tone, children }: { tone: "success" | "error"; children: React.ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] ${tone === "success" ? "border-success/25 bg-success-soft" : "border-danger/25 bg-danger-soft"}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone === "success" ? "text-success" : "text-danger"}`} />
      <p className="text-fg">{children}</p>
    </div>
  );
}
