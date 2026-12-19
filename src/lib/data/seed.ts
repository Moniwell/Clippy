import type {
  Activity,
  AppState,
  Client,
  EditingPreferences,
  ExportRecord,
  Job,
  Notification,
  Project,
  TeamMember,
  Workspace,
  WorkspaceType,
} from "@/lib/types";
import { toYmd, uid } from "@/lib/utils";
import { buildDemoClips, DEMO_POSTER, demoSource } from "./demo";

export const STATE_VERSION = 1;

export const DEFAULT_PREFERENCES: EditingPreferences = {
  defaultAspect: "9:16",
  captionStyle: "bold",
  captionSize: "m",
  captionPosition: "bottom",
  autoplayPreview: false,
  loopClips: true,
};

export function createInitialState(): AppState {
  return {
    version: STATE_VERSION,
    onboarded: false,
    activeWorkspaceId: "",
    workspaces: [],
    profile: { name: "", email: "" },
    preferences: { ...DEFAULT_PREFERENCES },
    plans: { creator: "creator", agency: "growth" },
    projects: [],
    clients: [],
    team: [],
    jobs: [],
    notifications: [],
    activity: [],
    chats: {},
  };
}

const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const inDays = (d: number) => toYmd(new Date(Date.now() + d * 86_400_000));
const token = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

function demoProject(
  ws: Workspace,
  prefs: EditingPreferences,
  name: string,
  opts: { clientId?: string; clipCount?: number; createdMinsAgo: number; exports?: number; fileName?: string },
): Project {
  const all = buildDemoClips(prefs, prefs.defaultAspect, new Date(Date.now() - opts.createdMinsAgo * 60_000));
  const clips = all.slice(0, opts.clipCount ?? all.length);
  const exports: ExportRecord[] = clips.slice(0, opts.exports ?? 0).map((c, i) => ({
    id: uid("exp"),
    clipId: c.id,
    clipTitle: c.title,
    aspect: c.aspect,
    format: "WebM",
    sizeBytes: Math.round((c.end - c.start) * 180_000),
    durationSec: c.end - c.start,
    createdAt: ago(opts.createdMinsAgo - 30 - i * 5),
  }));
  return {
    id: uid("proj"),
    workspaceId: ws.id,
    name,
    clientId: opts.clientId,
    source: demoSource(opts.fileName),
    aspect: prefs.defaultAspect,
    thumbnail: DEMO_POSTER,
    clips,
    exports,
    createdAt: ago(opts.createdMinsAgo),
    updatedAt: ago(Math.max(5, opts.createdMinsAgo - 45)),
  };
}

export function createWorkspace(name: string, type: WorkspaceType): Workspace {
  return { id: uid("ws"), name, type, createdAt: new Date().toISOString() };
}

/** Sample data for a fresh workspace. Everything here is clearly demo content. */
export function seedWorkspace(
  ws: Workspace,
  prefs: EditingPreferences,
  ownerName: string,
): Pick<AppState, "projects" | "clients" | "team" | "jobs" | "notifications" | "activity"> {
  return ws.type === "creator" ? seedCreator(ws, prefs) : seedAgency(ws, prefs, ownerName);
}

function seedCreator(ws: Workspace, prefs: EditingPreferences) {
  const p1 = demoProject(ws, prefs, "The Creator Loop — Ep. 42", { createdMinsAgo: 60 * 26, exports: 2 });
  const p2 = demoProject(ws, prefs, "Q&A livestream highlights", {
    createdMinsAgo: 60 * 24 * 4,
    clipCount: 3,
    exports: 3,
    fileName: "qa-livestream-dec.mp4",
  });
  const p3 = demoProject(ws, prefs, "Channel trailer (draft)", {
    createdMinsAgo: 60 * 24 * 9,
    clipCount: 0,
    fileName: "channel-trailer-raw.mp4",
  });
  const notifications: Notification[] = [
    {
      id: uid("ntf"),
      workspaceId: ws.id,
      title: "Export finished",
      body: `“${p1.clips[0]?.title}” is ready to download.`,
      href: `/projects/${p1.id}`,
      read: false,
      createdAt: ago(60 * 20),
    },
    {
      id: uid("ntf"),
      workspaceId: ws.id,
      title: "Welcome to Clippy",
      body: "Your sample project is ready to explore.",
      href: `/projects/${p1.id}`,
      read: false,
      createdAt: ago(60 * 25),
    },
  ];
  const activity: Activity[] = [
    { id: uid("act"), workspaceId: ws.id, actor: "You", text: `Exported 2 clips from ${p1.name}`, createdAt: ago(60 * 20) },
    { id: uid("act"), workspaceId: ws.id, actor: "You", text: `Created project ${p1.name}`, createdAt: ago(60 * 26) },
  ];
  return { projects: [p1, p2, p3], clients: [], team: [], jobs: [], notifications, activity };
}

function seedAgency(ws: Workspace, prefs: EditingPreferences, ownerName: string) {
  const c = (name: string, company: string, email: string, color: string, tone: string, notes: string, mins: number): Client => ({
    id: uid("cli"),
    workspaceId: ws.id,
    name,
    company,
    email,
    brand: { primaryColor: color, tone, captionStyle: "bold", notes },
    createdAt: ago(mins),
  });
  const clients = [
    c("Priya Raman", "Halcyon Fitness", "priya@halcyonfit.example", "#3FB97C", "Energetic, motivating", "Always end with the class booking CTA. No profanity.", 60 * 24 * 40),
    c("Marcus Webb", "Northfield Coffee Co.", "marcus@northfield.example", "#C8874A", "Warm, understated", "Prefers lowercase captions. Keep clips under 30 seconds.", 60 * 24 * 30),
    c("Sofia Alvarez", "The Ledger Podcast", "sofia@theledger.example", "#5EA2EF", "Smart, dry humour", "Guest names must appear in the first 3 seconds.", 60 * 24 * 21),
    c("Daniel Kim", "Brightpath Learning", "daniel@brightpath.example", "#E2A64B", "Clear, friendly", "Accessibility first: captions on every export.", 60 * 24 * 7),
  ];
  const m = (name: string, role: TeamMember["role"], status: TeamMember["status"], email: string): TeamMember => ({
    id: uid("mem"),
    workspaceId: ws.id,
    name,
    role,
    status,
    email,
    createdAt: ago(60 * 24 * 60),
  });
  const team = [
    m(ownerName || "You", "Owner", "available", "owner@workspace.example"),
    m("Ava Thompson", "Editor", "busy", "ava@northlight.example"),
    m("Leo Martins", "Editor", "available", "leo@northlight.example"),
    m("Nina Okafor", "Producer", "busy", "nina@northlight.example"),
    m("Sam Reyes", "Editor", "away", "sam@northlight.example"),
  ];
  const [halcyon, northfield, ledger, brightpath] = clients;
  const projects = [
    demoProject(ws, prefs, "Halcyon — Coach series ep. 3", { clientId: halcyon.id, createdMinsAgo: 60 * 30, exports: 2, fileName: "halcyon-coach-ep3.mp4" }),
    demoProject(ws, prefs, "The Ledger — Episode 118", { clientId: ledger.id, createdMinsAgo: 60 * 50, exports: 1, fileName: "ledger-ep118-master.mp4" }),
    demoProject(ws, prefs, "Northfield — Founder story", { clientId: northfield.id, createdMinsAgo: 60 * 24 * 5, clipCount: 4, fileName: "northfield-founder.mp4" }),
    demoProject(ws, prefs, "Brightpath — Webinar highlights", { clientId: brightpath.id, createdMinsAgo: 60 * 24 * 2, clipCount: 5, fileName: "brightpath-webinar-nov.mp4" }),
  ];
  const [pHal, pLed, pNor, pBri] = projects;
  const [, ava, leo, nina, sam] = team;
  const job = (
    name: string,
    client: Client,
    project: Project | undefined,
    clipIdx: number | undefined,
    assignee: TeamMember | undefined,
    due: number,
    priority: Job["priority"],
    status: Job["status"],
    mins: number,
    feedback: Job["feedback"] = [],
  ): Job => ({
    id: uid("job"),
    workspaceId: ws.id,
    name,
    clientId: client.id,
    projectId: project?.id,
    clipId: clipIdx !== undefined ? project?.clips[clipIdx]?.id : undefined,
    assigneeId: assignee?.id,
    dueDate: inDays(due),
    priority,
    status,
    revisionRequested: feedback.some((f) => f.kind === "revision"),
    shareToken: token(),
    feedback,
    createdAt: ago(mins),
    updatedAt: ago(Math.max(10, mins - 120)),
  });
  const jobs: Job[] = [
    job("Coach series ep. 3 — 3 reels", halcyon, pHal, 0, ava, 1, "high", "client_review", 60 * 28),
    job("Ledger ep. 118 — guest highlight", ledger, pLed, 2, leo, 2, "medium", "client_review", 60 * 40),
    job("Ledger ep. 118 — audiogram", ledger, pLed, 3, leo, 4, "low", "internal_review", 60 * 36),
    job("Founder story — teaser cut", northfield, pNor, 1, ava, 3, "urgent", "in_progress", 60 * 24 * 4, [
      { id: uid("fb"), author: "Marcus Webb", kind: "revision", text: "Can we open on the roastery shot instead? Captions feel too loud — lowercase please.", createdAt: ago(60 * 22) },
    ]),
    job("Webinar highlights — batch 1", brightpath, pBri, 0, nina, 5, "medium", "in_progress", 60 * 24 * 2),
    job("Webinar highlights — batch 2", brightpath, pBri, undefined, undefined, 9, "low", "queued", 60 * 24 * 1),
    job("January class promo", halcyon, undefined, undefined, sam, 12, "medium", "queued", 60 * 10),
    job("Ledger ep. 117 — 5 shorts", ledger, pLed, 0, leo, -3, "medium", "approved", 60 * 24 * 8, [
      { id: uid("fb"), author: "Sofia Alvarez", kind: "approval", text: "Perfect. Ship it.", createdAt: ago(60 * 24 * 3) },
    ]),
    job("Coach series ep. 2 — reels", halcyon, pHal, 1, ava, -8, "high", "completed", 60 * 24 * 14, [
      { id: uid("fb"), author: "Priya Raman", kind: "approval", text: "Love these. Approved.", createdAt: ago(60 * 24 * 9) },
    ]),
  ];
  const notifications: Notification[] = [
    { id: uid("ntf"), workspaceId: ws.id, title: "Revision requested", body: "Marcus Webb left feedback on “Founder story — teaser cut”.", href: "/jobs", read: false, createdAt: ago(60 * 22) },
    { id: uid("ntf"), workspaceId: ws.id, title: "Ready for client review", body: "“Coach series ep. 3 — 3 reels” was sent to Halcyon Fitness.", href: "/approvals", read: false, createdAt: ago(60 * 5) },
    { id: uid("ntf"), workspaceId: ws.id, title: "Job approved", body: "Sofia Alvarez approved “Ledger ep. 117 — 5 shorts”.", href: "/jobs", read: true, createdAt: ago(60 * 24 * 3) },
  ];
  const activity: Activity[] = [
    { id: uid("act"), workspaceId: ws.id, actor: "Ava Thompson", text: "sent Coach series ep. 3 — 3 reels for client review", createdAt: ago(60 * 5) },
    { id: uid("act"), workspaceId: ws.id, actor: "Leo Martins", text: "moved Ledger ep. 118 — audiogram to internal review", createdAt: ago(60 * 9) },
    { id: uid("act"), workspaceId: ws.id, actor: "Marcus Webb", text: "requested revisions on Founder story — teaser cut", createdAt: ago(60 * 22) },
    { id: uid("act"), workspaceId: ws.id, actor: "Nina Okafor", text: "started Webinar highlights — batch 1", createdAt: ago(60 * 30) },
    { id: uid("act"), workspaceId: ws.id, actor: "Sofia Alvarez", text: "approved Ledger ep. 117 — 5 shorts", createdAt: ago(60 * 24 * 3) },
  ];
  return { projects, clients, team, jobs, notifications, activity };
}
