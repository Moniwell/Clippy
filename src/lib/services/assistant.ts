"use client";

import type { AppState, AspectRatio, AssistantAction, CaptionStyle, Clip, Project } from "@/lib/types";
import { activeWorkspace, db, JOB_STATUS_LABEL, projectStatus } from "@/lib/store/store";
import { CAPTION_SIZE_LABEL, CAPTION_SIZE_ORDER } from "@/lib/captions";
import { placeholderClips } from "@/lib/services/analysis";
import { formatDuration, formatTime, greeting, pluralize } from "@/lib/utils";

/**
 * Clippy AI assistant.
 *
 * `AssistantProvider` is the integration point for a real LLM with tool calling. The
 * prototype ships `simulatedAssistant`: deterministic intent matching over a fixed set of
 * commands. It reads and edits *local* data only, and its replies say so. A real provider
 * would send `input` + a compact context to a server route and map tool calls onto the same
 * `db` actions used here, reporting each applied change in `performed`.
 */

export interface EditorBridge {
  projectId: string;
  selectedClipId: string | null;
  selectClip: (id: string) => void;
}

export interface AssistantContext {
  state: AppState;
  pathname: string;
  editor: EditorBridge | null;
}

export interface AssistantReply {
  content: string;
  performed?: string[];
  actions?: AssistantAction[];
}

export interface AssistantProvider {
  readonly isLive: boolean;
  readonly name: string;
  respond(input: string, ctx: AssistantContext): Promise<AssistantReply>;
  runCommand(command: string, args: Record<string, unknown> | undefined, ctx: AssistantContext): Promise<AssistantReply>;
}

// ----- editor bridge (registered by the clipping workspace while it's open) -----

let bridge: EditorBridge | null = null;
export function setEditorBridge(b: EditorBridge | null) {
  bridge = b;
}
export function getEditorBridge() {
  return bridge;
}

// ----- helpers -----

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20,
};

function parseCount(text: string): number | null {
  const m = text.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\b/);
  if (!m) return null;
  return /\d/.test(m[1]) ? parseInt(m[1], 10) : NUMBER_WORDS[m[1]];
}

function wsProjects(s: AppState) {
  return s.projects.filter((p) => p.workspaceId === s.activeWorkspaceId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function editorTarget(ctx: AssistantContext): { project: Project; clip: Clip | undefined } | null {
  if (!ctx.editor) return null;
  const project = ctx.state.projects.find((p) => p.id === ctx.editor!.projectId);
  if (!project) return null;
  return { project, clip: project.clips.find((c) => c.id === ctx.editor!.selectedClipId) };
}

const NEED_CLIP: AssistantReply = {
  content:
    "I'll need a clip in front of me for that. Open a project and select a clip, then ask again — or open the latest project now.",
};

function openLatest(s: AppState): AssistantAction[] {
  const p = wsProjects(s)[0];
  return p ? [{ type: "navigate", label: `Open ${p.name}`, href: `/projects/${p.id}` }] : [{ type: "navigate", label: "Upload a video", href: "/projects/new" }];
}

const CAPABILITIES = [
  "Find the best moments in this video",
  "Create 5 clips",
  "Make the captions bigger",
  "Shorten this clip by 5 seconds",
  "Switch this clip to 1:1",
  "Use the highlight caption style",
  "Show my latest projects",
  "Show jobs awaiting approval",
];

export function suggestedCommands(state: AppState, inEditor: boolean): string[] {
  const agency = activeWorkspace(state)?.type === "agency";
  if (inEditor) return ["Find the best moments in this video", "Make the captions bigger", "Shorten this clip", "Create 5 clips"];
  return agency
    ? ["Show jobs awaiting approval", "Show my latest projects", "How is production looking?", "Find the best moments in this video"]
    : ["Show my latest projects", "Find the best moments in this video", "Create 10 clips", "How much of my plan have I used?"];
}

// ----- simulated provider -----

export const simulatedAssistant: AssistantProvider = {
  isLive: false,
  name: "Simulated assistant",

  async respond(raw, ctx) {
    await new Promise((r) => setTimeout(r, 450 + Math.random() * 450));
    const text = raw.toLowerCase().trim();
    const s = ctx.state;
    const ws = activeWorkspace(s)!;
    const target = editorTarget(ctx);

    if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(text)) {
      return { content: `${greeting()}. Clippy is ready. What are we working on today?` };
    }

    if (/\b(thank|thanks|cheers)\b/.test(text)) {
      return { content: "Always a pleasure." };
    }

    if (/(what can you do|help|commands|how do (i|you) use)/.test(text)) {
      return {
        content:
          "I'm running in simulated mode, so I understand a fixed set of requests and act only on data in this browser. A few I handle well:\n\n" +
          CAPABILITIES.map((c) => `• ${c}`).join("\n") +
          "\n\nConnect a language model and I'll take open-ended requests too.",
      };
    }

    // ---- editing commands ----
    if (/(best moments|find.*moments|highlights?|analy[sz]e|interesting)/.test(text)) {
      if (!target) {
        return {
          content:
            "Open a project first and I'll go through it. Bear in mind live analysis isn't connected yet — for demo footage I can show the sample suggestions.",
          actions: openLatest(s),
        };
      }
      const { project } = target;
      const ranked = [...project.clips].filter((c) => c.score).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      if (ranked.length) {
        const top = ranked[0];
        ctx.editor!.selectClip(top.id);
        return {
          content:
            `This project has ${pluralize(ranked.length, "demo suggestion")}. They're hand-written samples, not a live analysis. ` +
            `The strongest is “${top.title}” (${formatTime(top.start)}–${formatTime(top.end)}, score ${top.score}): ${top.reason}`,
          performed: [`Selected “${top.title}”`],
        };
      }
      return {
        content:
          "I can't analyse this footage yet — transcription and AI analysis aren't connected. I can add evenly spaced placeholder clips for you to trim by hand.",
        actions: [{ type: "command", label: "Add 5 placeholder clips", command: "addPlaceholders", args: { count: 5 } }],
      };
    }

    const createMatch = /(create|make|generate|cut)\b.*\bclips?\b/.test(text);
    if (createMatch) {
      const n = Math.min(20, parseCount(text) ?? 5);
      if (!target) {
        return { content: `Happy to. Which video? Open a project and ask again, and I'll set up ${n} clips.`, actions: openLatest(s) };
      }
      return {
        content:
          `I can't pick moments automatically yet — the AI analysis backend isn't connected, and I'd rather not pretend. ` +
          `What I can do is add ${pluralize(n, "evenly spaced placeholder clip")} across the video for you to trim.`,
        actions: [{ type: "command", label: `Add ${n} placeholder clips`, command: "addPlaceholders", args: { count: n } }],
      };
    }

    if (/caption/.test(text) && /(bigger|larger|increase|bump|grow|up\b)/.test(text)) return resizeCaptions(ctx, +1);
    if (/caption/.test(text) && /(smaller|decrease|reduce|shrink|down\b)/.test(text)) return resizeCaptions(ctx, -1);

    const style = (["bold", "clean", "boxed", "highlight"] as CaptionStyle[]).find((st) => text.includes(st));
    if (style && /(caption|style)/.test(text)) {
      if (!target?.clip) return { ...NEED_CLIP, actions: openLatest(s) };
      db.updateClip(target.project.id, target.clip.id, { captionStyle: style });
      return { content: `Done. “${target.clip.title}” now uses the ${style} caption style.`, performed: [`Caption style → ${style}`] };
    }

    if (/(captions? off|hide captions|remove captions|disable captions)/.test(text)) {
      if (!target?.clip) return { ...NEED_CLIP, actions: openLatest(s) };
      db.updateClip(target.project.id, target.clip.id, { captionsEnabled: false });
      return { content: `Captions are off for “${target.clip.title}”.`, performed: ["Captions disabled"] };
    }

    const aspect: AspectRatio | null = /(9:16|vertical|portrait|reel|tiktok|short)/.test(text)
      ? "9:16"
      : /(16:9|landscape|widescreen|horizontal)/.test(text)
        ? "16:9"
        : /(1:1|square)/.test(text)
          ? "1:1"
          : null;
    if (aspect && /(switch|change|make|set|convert|format|ratio|to)/.test(text)) {
      if (!target?.clip) return { ...NEED_CLIP, actions: openLatest(s) };
      db.updateClip(target.project.id, target.clip.id, { aspect });
      return { content: `Reframed “${target.clip.title}” to ${aspect}. Centre crop — adjust if anyone ends up off-frame.`, performed: [`Aspect ratio → ${aspect}`] };
    }

    if (/(shorten|shorter|trim|cut down|tighten)/.test(text)) return changeLength(ctx, -(parseCount(text) ?? 5));
    if (/(longer|lengthen|extend)/.test(text)) return changeLength(ctx, parseCount(text) ?? 5);

    // ---- workspace queries ----
    if (/(latest|recent|my|show|list).*(projects?)/.test(text) || /^projects?$/.test(text)) {
      const projects = wsProjects(s).slice(0, 5);
      if (!projects.length) return { content: "No projects yet. Shall we start one?", actions: [{ type: "navigate", label: "Upload a video", href: "/projects/new" }] };
      return {
        content:
          `Your ${projects.length === 1 ? "latest project" : `${projects.length} most recent projects`} in ${ws.name}:\n\n` +
          projects.map((p) => `• ${p.name} — ${pluralize(p.clips.length, "clip")}, ${projectStatus(p)}`).join("\n"),
        actions: projects.slice(0, 3).map((p) => ({ type: "navigate" as const, label: p.name, href: `/projects/${p.id}` })),
      };
    }

    if (/(approv|awaiting|pending review|sign.?off)/.test(text)) {
      if (ws.type !== "agency") {
        return { content: "Approvals are part of agency workspaces. You can create one from the workspace switcher whenever you like." };
      }
      const jobs = s.jobs.filter((j) => j.workspaceId === ws.id && j.status === "client_review");
      const clientName = (id: string) => s.clients.find((c) => c.id === id)?.company ?? "Unknown client";
      if (!jobs.length) return { content: "Nothing is waiting on a client right now. A rare and peaceful moment.", actions: [{ type: "navigate", label: "Open approvals", href: "/approvals" }] };
      return {
        content: `${pluralize(jobs.length, "job")} awaiting client approval:\n\n` + jobs.map((j) => `• ${j.name} — ${clientName(j.clientId)}`).join("\n"),
        actions: [{ type: "navigate", label: "Open approvals", href: "/approvals" }],
      };
    }

    if (/(production|jobs?|pipeline|status|how.*(looking|going))/.test(text) && ws.type === "agency") {
      const jobs = s.jobs.filter((j) => j.workspaceId === ws.id);
      const counts = Object.entries(JOB_STATUS_LABEL)
        .map(([k, label]) => [label, jobs.filter((j) => j.status === k).length] as const)
        .filter(([, n]) => n > 0);
      const revisions = jobs.filter((j) => j.revisionRequested).length;
      return {
        content:
          `Production at a glance: ` +
          counts.map(([l, n]) => `${n} ${l.toLowerCase()}`).join(", ") +
          "." +
          (revisions ? ` ${pluralize(revisions, "job")} ${revisions === 1 ? "has" : "have"} revisions requested.` : ""),
        actions: [{ type: "navigate", label: "Open production jobs", href: "/jobs" }],
      };
    }

    if (/clients?/.test(text) && ws.type === "agency") {
      const clients = s.clients.filter((c) => c.workspaceId === ws.id);
      return {
        content: `You're working with ${pluralize(clients.length, "client")}: ${clients.map((c) => c.company).join(", ")}.`,
        actions: [{ type: "navigate", label: "Open clients", href: "/clients" }],
      };
    }

    if (/(usage|plan|subscription|quota|limit|minutes)/.test(text)) {
      const projects = s.projects.filter((p) => p.workspaceId === ws.id);
      const minutes = projects.reduce((n, p) => n + p.source.duration, 0) / 60;
      const exports = projects.reduce((n, p) => n + p.exports.length, 0);
      return {
        content: `This workspace has ${Math.round(minutes)} minutes of source video across ${pluralize(projects.length, "project")} and ${pluralize(exports, "export")}.`,
        actions: [{ type: "navigate", label: "View subscription", href: "/subscription" }],
      };
    }

    if (/upload|new project|start a project/.test(text)) {
      return { content: "Right this way.", actions: [{ type: "navigate", label: "Upload a video", href: "/projects/new" }] };
    }

    return {
      content:
        "I'm running in simulated mode, so that one's beyond me for now — a connected language model would handle it. " +
        "Try asking me to find the best moments, resize captions, shorten a clip, or show your projects.",
    };
  },

  async runCommand(command, args, ctx) {
    const target = editorTarget(ctx);
    if (command === "addPlaceholders") {
      if (!target) return { content: "That project isn't open any more, so I've left it alone." };
      const count = Number(args?.count ?? 5);
      const clips = placeholderClips(target.project, ctx.state.preferences, count, target.project.clips.length + 1);
      db.addClips(target.project.id, clips);
      ctx.editor!.selectClip(clips[0].id);
      return {
        content: `Added ${pluralize(clips.length, "placeholder clip")} (${formatDuration(clips[0].end - clips[0].start)} each). Trim them on the timeline and give them proper titles.`,
        performed: [`Added ${pluralize(clips.length, "clip")}`],
      };
    }
    return { content: "I don't recognise that command." };
  },
};

function resizeCaptions(ctx: AssistantContext, dir: 1 | -1): AssistantReply {
  const target = editorTarget(ctx);
  if (!target?.clip) return { ...NEED_CLIP, actions: openLatest(ctx.state) };
  const { project, clip } = target;
  const idx = CAPTION_SIZE_ORDER.indexOf(clip.captionSize);
  const next = CAPTION_SIZE_ORDER[Math.min(CAPTION_SIZE_ORDER.length - 1, Math.max(0, idx + dir))];
  if (next === clip.captionSize) {
    return { content: `Captions on “${clip.title}” are already ${CAPTION_SIZE_LABEL[next].toLowerCase()} — that's as far as they go.` };
  }
  db.updateClip(project.id, clip.id, { captionSize: next, captionsEnabled: true });
  return {
    content: `Done. Captions on “${clip.title}” are now ${CAPTION_SIZE_LABEL[next].toLowerCase()}.`,
    performed: [`Caption size → ${CAPTION_SIZE_LABEL[next]}`],
  };
}

function changeLength(ctx: AssistantContext, delta: number): AssistantReply {
  const target = editorTarget(ctx);
  if (!target?.clip) return { ...NEED_CLIP, actions: openLatest(ctx.state) };
  const { project, clip } = target;
  const len = clip.end - clip.start;
  const newEnd = Math.min(project.source.duration, Math.max(clip.start + 3, clip.end + delta));
  if (Math.abs(newEnd - clip.end) < 0.05) {
    return { content: delta < 0 ? "It's already at the three-second minimum." : "It already runs to the end of the video." };
  }
  db.updateClip(project.id, clip.id, { end: +newEnd.toFixed(1) });
  const newLen = newEnd - clip.start;
  return {
    content: `${delta < 0 ? "Trimmed" : "Extended"} “${clip.title}” from ${formatDuration(len)} to ${formatDuration(newLen)} by moving the end point to ${formatTime(newEnd, true)}.`,
    performed: [`Clip length → ${formatDuration(newLen)}`],
  };
}

export const assistant: AssistantProvider = simulatedAssistant;
