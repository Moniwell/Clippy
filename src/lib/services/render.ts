"use client";

import type { AspectRatio, CaptionPosition, CaptionSize, CaptionStyle } from "@/lib/types";
import { CAPTION_SCALE, captionAt } from "@/lib/captions";

/**
 * Render service.
 *
 * The prototype renders clips in the browser: frames are drawn to a canvas (cropped to the
 * target aspect ratio, captions burned in) and recorded with MediaRecorder in real time.
 * A production backend would implement `RenderService` with FFmpeg on a server/queue
 * (e.g. `ffmpeg -ss start -to end -vf "crop=…,subtitles=…"`) and return a download URL.
 */

export interface RenderRequest {
  src: string;
  start: number;
  end: number;
  aspect: AspectRatio;
  caption: { text: string; style: CaptionStyle; size: CaptionSize; position: CaptionPosition } | null;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export interface RenderResult {
  blob: Blob;
  mimeType: string;
  extension: "mp4" | "webm";
  format: "MP4" | "WebM";
}

export interface RenderService {
  readonly label: string;
  isSupported(): boolean;
  render(req: RenderRequest): Promise<RenderResult>;
}

const OUTPUT: Record<AspectRatio, [number, number]> = {
  "9:16": [720, 1280],
  "16:9": [1280, 720],
  "1:1": [720, 720],
};

function pickMime(): { mimeType: string; extension: "mp4" | "webm"; format: "MP4" | "WebM" } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates: [string, "mp4" | "webm", "MP4" | "WebM"][] = [
    // H.264 MP4 plays everywhere; prefer it when the browser can encode it.
    ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "mp4", "MP4"],
    ["video/mp4;codecs=avc1.42E01E", "mp4", "MP4"],
    ["video/webm;codecs=vp9,opus", "webm", "WebM"],
    ["video/webm;codecs=vp8,opus", "webm", "WebM"],
    ["video/webm", "webm", "WebM"],
    ["video/mp4", "mp4", "MP4"], // e.g. Safari
  ];
  for (const [m, ext, f] of candidates) if (MediaRecorder.isTypeSupported(m)) return { mimeType: m, extension: ext, format: f };
  return null;
}

export const HIGHLIGHT_COLOR = "#FFD84D";

export function drawCaption(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  caption: NonNullable<RenderRequest["caption"]>,
  clipDuration: number,
  t: number,
  fontFamily = "system-ui, sans-serif",
) {
  const cue = captionAt(caption.text, clipDuration, t);
  if (!cue) return;
  const base = Math.min(w, h) * 0.065 * CAPTION_SCALE[caption.size];
  const upper = caption.style === "bold" || caption.style === "highlight";
  const weight = caption.style === "clean" || caption.style === "boxed" ? 600 : 800;
  ctx.font = `${weight} ${base}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = cue.words.map((wd) => (upper ? wd.toUpperCase() : wd));

  // wrap into lines within 84% width
  const maxW = w * 0.84;
  const lines: { words: string[]; startIdx: number }[] = [];
  let cur: string[] = [];
  let startIdx = 0;
  words.forEach((word, i) => {
    const test = [...cur, word].join(" ");
    if (cur.length && ctx.measureText(test).width > maxW) {
      lines.push({ words: cur, startIdx });
      cur = [word];
      startIdx = i;
    } else cur.push(word);
  });
  if (cur.length) lines.push({ words: cur, startIdx });

  const lineH = base * 1.25;
  const centerY = caption.position === "middle" ? h * 0.5 : h * 0.78;
  const top = centerY - ((lines.length - 1) * lineH) / 2;

  lines.forEach((line, li) => {
    const y = top + li * lineH;
    const text = line.words.join(" ");
    const tw = ctx.measureText(text).width;
    if (caption.style === "boxed") {
      const padX = base * 0.4;
      const padY = base * 0.2;
      ctx.fillStyle = "rgba(10,10,12,0.78)";
      roundRect(ctx, w / 2 - tw / 2 - padX, y - lineH / 2 - padY / 2 + base * 0.05, tw + padX * 2, lineH + padY, base * 0.18);
      ctx.fill();
    }
    // draw word by word so the highlight style can colour the active word
    let x = w / 2 - tw / 2;
    ctx.textAlign = "left";
    line.words.forEach((word, wi) => {
      const globalIdx = line.startIdx + wi;
      const ww = ctx.measureText(word).width;
      if (caption.style === "bold" || caption.style === "highlight") {
        ctx.lineJoin = "round";
        ctx.lineWidth = base * 0.16;
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(word, x, y);
      }
      if (caption.style === "clean") {
        ctx.shadowColor = "rgba(0,0,0,0.75)";
        ctx.shadowBlur = base * 0.25;
        ctx.shadowOffsetY = base * 0.04;
      }
      ctx.fillStyle = caption.style === "highlight" && globalIdx === cue.active ? HIGHLIGHT_COLOR : "#ffffff";
      ctx.fillText(word, x, y);
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      x += ww + ctx.measureText(" ").width;
    });
    ctx.textAlign = "center";
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

class BrowserRenderer implements RenderService {
  readonly label = "In-browser renderer (MediaRecorder)";

  isSupported() {
    return typeof window !== "undefined" && !!pickMime() && "captureStream" in HTMLCanvasElement.prototype;
  }

  async render(req: RenderRequest): Promise<RenderResult> {
    const mime = pickMime();
    if (!mime) throw new Error("This browser can't record video. Try the latest Chrome, Edge or Firefox.");
    const [W, H] = OUTPUT[req.aspect];
    const duration = req.end - req.start;
    if (duration <= 0.5) throw new Error("This clip is too short to export.");

    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.preload = "auto";
    video.src = req.src;

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    await once(video, "loadedmetadata", "Could not load the source video.");
    video.currentTime = req.start;
    await once(video, "seeked", "Could not seek in the source video.");

    const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    const draw = () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.max(W / vw, H / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      if (req.caption && req.caption.text.trim()) {
        drawCaption(ctx, W, H, req.caption, duration, video.currentTime - req.start, fontFamily);
      }
    };
    try {
      draw();
      canvas.toDataURL(); // throws if the canvas is tainted by a cross-origin source
    } catch {
      throw new Error("This video can't be processed in the browser because of its origin.");
    }

    const stream = canvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioContext();
      const srcNode = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      srcNode.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      // no audio track available — export video only
    }

    const recorder = new MediaRecorder(stream, { mimeType: mime.mimeType, videoBitsPerSecond: 5_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    return new Promise<RenderResult>((resolve, reject) => {
      let finished = false;
      let rvfc = 0;
      const tick = () => {
        draw();
        const p = Math.min(1, Math.max(0, (video.currentTime - req.start) / duration));
        req.onProgress?.(p);
        if (video.currentTime >= req.end || video.ended) stop();
      };
      const interval = setInterval(tick, 1000 / 30);
      const loop = () => {
        tick();
        if (!finished && "requestVideoFrameCallback" in video) rvfc = video.requestVideoFrameCallback(loop);
      };
      const cleanup = () => {
        clearInterval(interval);
        if (rvfc && "cancelVideoFrameCallback" in video) video.cancelVideoFrameCallback(rvfc);
        video.pause();
        stream.getTracks().forEach((t) => t.stop());
        audioCtx?.close().catch(() => {});
        video.removeAttribute("src");
        video.load();
      };
      const stop = () => {
        if (finished) return;
        finished = true;
        recorder.onstop = () => {
          cleanup();
          if (req.signal?.aborted) return reject(new DOMException("Export cancelled", "AbortError"));
          req.onProgress?.(1);
          resolve({ blob: new Blob(chunks, { type: mime.mimeType.split(";")[0] }), ...mime });
        };
        recorder.stop();
      };
      req.signal?.addEventListener("abort", stop);
      video.onerror = () => {
        finished = true;
        cleanup();
        reject(new Error("Playback failed while exporting."));
      };
      recorder.start(250);
      video
        .play()
        .then(() => {
          if ("requestVideoFrameCallback" in video) rvfc = video.requestVideoFrameCallback(loop);
        })
        .catch(() => {
          finished = true;
          cleanup();
          reject(new Error("The browser blocked playback needed for export. Click export again."));
        });
    });
  }
}

function once(el: HTMLMediaElement, event: string, message: string) {
  return new Promise<void>((resolve, reject) => {
    const ok = () => {
      el.removeEventListener("error", bad);
      resolve();
    };
    const bad = () => {
      el.removeEventListener(event, ok);
      reject(new Error(message));
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener("error", bad, { once: true });
  });
}

export const renderer: RenderService = new BrowserRenderer();

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "clip";
}
