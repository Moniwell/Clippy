import type { Clip, EditingPreferences, Project } from "@/lib/types";
import { buildDemoClips } from "@/lib/data/demo";
import { uid } from "@/lib/utils";

/**
 * Clip analysis service — the integration point for transcription + AI moment detection.
 *
 * A real implementation would:
 *   1. send the source video to a transcription API (e.g. Whisper / Deepgram / AssemblyAI),
 *   2. ask an LLM to score transcript windows for hooks, payoffs and standalone value,
 *   3. return suggestions with titles, reasons and caption text.
 *
 * Nothing in this prototype calls an AI model. `demoAnalysis` returns the hand-written
 * sample suggestions for demo footage, and evenly spaced *placeholders* for uploads.
 */
export interface ClipAnalysisService {
  readonly isLive: boolean;
  suggest(project: Project, prefs: EditingPreferences, count?: number): Promise<Clip[]>;
}

export const demoAnalysis: ClipAnalysisService = {
  isLive: false,
  async suggest(project, prefs, count = 5) {
    await new Promise((r) => setTimeout(r, 600));
    if (project.source.kind === "demo") return buildDemoClips(prefs, project.aspect);
    return placeholderClips(project, prefs, count);
  },
};

/** Evenly spaced segments for manual trimming. Clearly marked as placeholders, not AI picks. */
export function placeholderClips(project: Project, prefs: EditingPreferences, count: number, startIndex = 1): Clip[] {
  const dur = project.source.duration;
  const n = Math.max(1, Math.min(count, 20));
  const len = Math.max(3, Math.min(30, dur / (n * 1.5)));
  const gap = (dur - n * len) / (n + 1);
  const ts = new Date().toISOString();
  return Array.from({ length: n }, (_, i) => {
    const start = Math.max(0, gap + i * (len + gap));
    return {
      id: uid("clip"),
      title: `Clip ${startIndex + i}`,
      start: +start.toFixed(1),
      end: +Math.min(dur, start + len).toFixed(1),
      captionText: "",
      captionStyle: prefs.captionStyle,
      captionSize: prefs.captionSize,
      captionPosition: prefs.captionPosition,
      captionsEnabled: true,
      aspect: project.aspect,
      origin: "placeholder" as const,
      thumbnail: project.thumbnail,
      createdAt: ts,
      updatedAt: ts,
    };
  });
}

export const analysis: ClipAnalysisService = demoAnalysis;
