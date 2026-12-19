"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, FileVideo, Play, RefreshCw, UploadCloud, X } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import { ACCEPTED_EXT, MAX_UPLOAD_BYTES, readVideoMetadata, storage, validateVideoFile } from "@/lib/services/storage";
import { analysis } from "@/lib/services/analysis";
import { DEMO_POSTER, demoSource } from "@/lib/data/demo";
import type { AspectRatio } from "@/lib/types";
import { cn, formatBytes, formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { DemoBadge, PageHeader, Panel, Progress } from "@/components/ui/misc";
import { toast } from "@/components/ui/overlay";

type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; file: File; progress: number }
  | { phase: "done"; file: File; key: string; previewUrl: string; duration: number; thumbnail?: string }
  | { phase: "error"; file?: File; message: string };

const FORMATS: { value: AspectRatio; label: string; hint: string; w: number; h: number }[] = [
  { value: "9:16", label: "9:16", hint: "Shorts, Reels, TikTok", w: 9, h: 16 },
  { value: "1:1", label: "1:1", hint: "Feed posts", w: 12, h: 12 },
  { value: "16:9", label: "16:9", hint: "YouTube, LinkedIn", w: 16, h: 9 },
];

export default function NewProjectPage() {
  const s = useAppState();
  const ws = useWorkspace();
  const router = useRouter();
  const [upload, setUpload] = useState<UploadState>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");
  const [aspect, setAspect] = useState<AspectRatio>(s.preferences.defaultAspect);
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const clients = s.clients.filter((c) => c.workspaceId === ws.id);

  const start = async (file: File) => {
    const invalid = validateVideoFile(file);
    if (invalid) return setUpload({ phase: "error", file, message: invalid });
    if (!name) setName(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim());
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setUpload({ phase: "uploading", file, progress: 0 });
    try {
      const [meta, stored] = await Promise.all([
        readVideoMetadata(file),
        storage.upload(file, {
          signal: ctrl.signal,
          onProgress: (p) => setUpload((u) => (u.phase === "uploading" ? { ...u, progress: p.loaded / p.total } : u)),
        }),
      ]);
      const previewUrl = (await storage.getUrl(stored.key)) ?? URL.createObjectURL(file);
      setUpload({ phase: "done", file, key: stored.key, previewUrl, duration: meta.duration, thumbnail: meta.thumbnail });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return setUpload({ phase: "idle" });
      setUpload({ phase: "error", file, message: err instanceof Error ? err.message : "Upload failed. Please try again." });
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    if (upload.phase === "done") storage.remove(upload.key).catch(() => {});
    setUpload({ phase: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  };

  const create = async () => {
    if (upload.phase !== "done") return;
    if (name.trim().length < 2) return setNameError("Give your project a name (at least 2 characters).");
    setCreating(true);
    const id = db.createProject({
      name: name.trim(),
      clientId: clientId || undefined,
      aspect,
      thumbnail: upload.thumbnail,
      clips: [],
      source: {
        kind: "upload",
        storageKey: upload.key,
        fileName: upload.file.name,
        mimeType: upload.file.type,
        duration: upload.duration,
        sizeBytes: upload.file.size,
      },
    });
    toast("Project created", { description: "Add clips on the timeline, or ask Clippy for placeholders." });
    router.push(`/projects/${id}`);
  };

  const createSample = async () => {
    setCreating(true);
    const base = { name: "Sample — The Creator Loop Ep. 42", aspect, thumbnail: DEMO_POSTER, clientId: clientId || undefined, source: demoSource() };
    const tmp = { ...base, id: "tmp", workspaceId: ws.id, clips: [], exports: [], createdAt: "", updatedAt: "" };
    const clips = await analysis.suggest(tmp, s.preferences);
    const id = db.createProject({ ...base, clips });
    router.push(`/projects/${id}`);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <PageHeader title="New project" description="Upload a long-form video. You'll pick and refine clips in the next step." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="p-2">
          {upload.phase === "idle" || upload.phase === "error" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void start(f);
              }}
              className={cn(
                "flex min-h-[340px] flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center transition-colors",
                dragging ? "border-accent bg-accent-soft" : "border-line-strong",
              )}
            >
              <div className={cn("mb-4 flex size-12 items-center justify-center rounded-xl border bg-elevated transition-colors", dragging ? "border-accent text-accent" : "border-line-strong text-fg-muted")}>
                <UploadCloud className="size-5" />
              </div>
              <p className="text-sm font-medium">{dragging ? "Drop to upload" : "Drag and drop a video"}</p>
              <p className="mt-1 text-[13px] text-fg-muted">MP4, MOV or WebM, up to {formatBytes(MAX_UPLOAD_BYTES)}</p>
              <Button variant="primary" className="mt-5" onClick={() => inputRef.current?.click()}>
                Browse files
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept={["video/*", ...ACCEPTED_EXT].join(",")}
                className="sr-only"
                aria-label="Choose a video file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void start(f);
                }}
              />
              {upload.phase === "error" && (
                <div role="alert" className="mt-6 flex max-w-md items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-left">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                  <div className="text-[13px]">
                    {upload.file && <p className="font-medium text-fg">{upload.file.name}</p>}
                    <p className="text-fg-muted">{upload.message}</p>
                  </div>
                </div>
              )}
            </div>
          ) : upload.phase === "uploading" ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center px-6 py-12">
              <div className="w-full max-w-sm">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-elevated">
                    <FileVideo className="size-4 text-fg-muted" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{upload.file.name}</p>
                    <p className="text-xs text-fg-muted tabular">
                      {formatBytes(upload.file.size * upload.progress)} of {formatBytes(upload.file.size)}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label="Cancel upload" onClick={reset}>
                    <X />
                  </Button>
                </div>
                <Progress value={upload.progress} className="mt-4" />
                <p className="mt-2 text-xs text-fg-subtle tabular">{Math.round(upload.progress * 100)}% · Saving to this browser</p>
              </div>
            </div>
          ) : (
            <div className="animate-fade-in">
              <div className="overflow-hidden rounded-lg bg-black">
                <video src={upload.previewUrl} controls playsInline className="aspect-video w-full bg-black" />
              </div>
              <div className="flex items-center gap-3 px-2 pt-3 pb-1">
                <CheckCircle2 className="size-4 shrink-0 text-success" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{upload.file.name}</p>
                  <p className="text-xs text-fg-muted">
                    {formatBytes(upload.file.size)} · {formatDuration(upload.duration)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={reset}>
                  <RefreshCw />
                  Replace
                </Button>
              </div>
            </div>
          )}
        </Panel>

        <div className="flex flex-col gap-4">
          <Panel className="flex flex-col gap-4 p-5">
            <Field label="Project name" error={nameError}>
              {(id, d, inv) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  aria-invalid={inv}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameError(null);
                  }}
                  placeholder="e.g. Podcast episode 43"
                />
              )}
            </Field>
            {ws.type === "agency" && (
              <Field label="Client" optional>
                {(id) => (
                  <Select id={id} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                    <option value="">No client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            <div>
              <p className="mb-1.5 text-[13px] font-medium">Target format</p>
              <div role="radiogroup" aria-label="Target format" className="grid grid-cols-3 gap-2">
                {FORMATS.map((f) => (
                  <button
                    key={f.value}
                    role="radio"
                    aria-checked={aspect === f.value}
                    onClick={() => setAspect(f.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border px-2 py-3 transition-colors",
                      aspect === f.value ? "border-accent/70 bg-accent-soft" : "border-line-strong hover:bg-hover",
                    )}
                  >
                    <span className="flex h-8 items-center">
                      <span className={cn("rounded-[3px] border-[1.5px]", aspect === f.value ? "border-accent" : "border-fg-subtle")} style={{ width: f.w * 1.6, height: f.h * 1.6 }} />
                    </span>
                    <span className="text-[13px] font-medium">{f.label}</span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-fg-subtle">{FORMATS.find((f) => f.value === aspect)?.hint}. You can change this per clip.</p>
            </div>
            <Button variant="primary" size="lg" disabled={upload.phase !== "done"} loading={creating && upload.phase === "done"} onClick={create}>
              Create project
            </Button>
            {upload.phase !== "done" && <p className="-mt-2 text-center text-xs text-fg-subtle">Upload a video to continue</p>}
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-medium">No video handy?</p>
              <DemoBadge />
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">Start with sample footage and six example clip suggestions.</p>
            <Button variant="secondary" className="mt-3 w-full" onClick={createSample} disabled={creating}>
              <Play />
              Use sample video
            </Button>
          </Panel>
          <p className="px-1 text-xs leading-relaxed text-fg-subtle">
            Uploads stay in this browser — nothing is sent to a server in the prototype. Cloud storage can be connected later.
          </p>
        </div>
      </div>
    </div>
  );
}
