import type { AspectRatio, CaptionSize } from "@/lib/types";

/**
 * Captions are stored as plain text per clip and paced evenly across the clip.
 * When transcription is connected, swap this for word-level timestamps.
 */
export const WORDS_PER_CHUNK = 4;

export function captionChunks(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const chunks: string[][] = [];
  for (let i = 0; i < words.length; i += WORDS_PER_CHUNK) chunks.push(words.slice(i, i + WORDS_PER_CHUNK));
  return chunks;
}

/** Returns the visible words and the index of the currently spoken word (for highlight style). */
export function captionAt(text: string, clipDuration: number, t: number): { words: string[]; active: number } | null {
  const chunks = captionChunks(text);
  if (!chunks.length || clipDuration <= 0) return null;
  const totalWords = chunks.reduce((n, c) => n + c.length, 0);
  const perWord = clipDuration / totalWords;
  const wordIndex = Math.min(totalWords - 1, Math.max(0, Math.floor(t / perWord)));
  const chunkIndex = Math.floor(wordIndex / WORDS_PER_CHUNK);
  return { words: chunks[chunkIndex], active: wordIndex % WORDS_PER_CHUNK };
}

export const CAPTION_SCALE: Record<CaptionSize, number> = { s: 0.75, m: 1, l: 1.3, xl: 1.65 };
export const CAPTION_SIZE_ORDER: CaptionSize[] = ["s", "m", "l", "xl"];
export const CAPTION_SIZE_LABEL: Record<CaptionSize, string> = { s: "Small", m: "Medium", l: "Large", xl: "Extra large" };

export const ASPECT_VALUE: Record<AspectRatio, number> = { "9:16": 9 / 16, "16:9": 16 / 9, "1:1": 1 };

export const CAPTION_STYLES = [
  { id: "bold", label: "Bold", hint: "Heavy, uppercase" },
  { id: "clean", label: "Clean", hint: "Simple with shadow" },
  { id: "boxed", label: "Boxed", hint: "Text on a dark box" },
  { id: "highlight", label: "Highlight", hint: "Active word in colour" },
] as const;
