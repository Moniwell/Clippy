"use client";

import { useSyncExternalStore } from "react";
import type {
  Activity,
  AppState,
  ChatMessage,
  Client,
  Clip,
  ExportRecord,
  Feedback,
  Job,
  Project,
  TeamMember,
  WorkspaceType,
} from "@/lib/types";
import { uid } from "@/lib/utils";
import { createInitialState, createWorkspace, seedWorkspace, STATE_VERSION } from "@/lib/data/seed";

/**
 * Local data layer.
 *
 * State lives in memory and is persisted to localStorage so demo changes survive refreshes.
 * Every mutation goes through the `db` object below — to move to Supabase, re-implement
 * these functions against the tables in supabase/schema.sql and keep the same signatures.
 */

const STORAGE_KEY = "clippy:state:v1";

let state: AppState | null = null;
const listeners = new Set<() => void>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  for (const l of listeners) l();
}

function persist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[clippy] could not persist state", err);
    }
  }, 150);
}

function set(updater: (s: AppState) => AppState) {
  if (!state) return;
  state = updater(state);
  persist();
  emit();
}

export function loadState() {
  if (state) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as AppState) : null;
    state = parsed && parsed.version === STATE_VERSION ? parsed : createInitialState();
  } catch {
    state = createInitialState();
  }
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Returns null until the client has loaded persisted state. */
export function useAppStateOrNull(): AppState | null {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}

/** Use inside the app shell, which only renders once state is loaded. */
export function useAppState(): AppState {
  const s = useAppStateOrNull();
  if (!s) throw new Error("App state not loaded");
  return s;
}

export function getState() {
  return state;
}

// ---------- selectors ----------

export function activeWorkspace(s: AppState) {
  return s.workspaces.find((w) => w.id === s.activeWorkspaceId) ?? s.workspaces[0];
}

export function useWorkspace() {
  const s = useAppState();
  return activeWorkspace(s)!;
}

export function workspaceItems<T extends { workspaceId: string }>(s: AppState, items: T[]) {
  return items.filter((i) => i.workspaceId === s.activeWorkspaceId);
}

export function projectStatus(p: Project) {
  if (p.exports.length > 0) return "exported" as const;
  if (p.clips.length > 0) return "editing" as const;
  return "draft" as const;
}

// ---------- mutations ----------

const now = () => new Date().toISOString();

function log(s: AppState, actor: string, text: string, workspaceId = s.activeWorkspaceId): Activity[] {
  return [{ id: uid("act"), workspaceId, actor, text, createdAt: now() }, ...s.activity].slice(0, 200);
}

function mapProject(s: AppState, id: string, fn: (p: Project) => Project): AppState {
  return { ...s, projects: s.projects.map((p) => (p.id === id ? { ...fn(p), updatedAt: now() } : p)) };
}

export const db = {
  completeOnboarding(input: { type: WorkspaceType; workspaceName: string; name: string; email: string }) {
    set((s) => {
      const ws = createWorkspace(input.workspaceName, input.type);
      const seed = seedWorkspace(ws, s.preferences, input.name);
      return {
        ...s,
        onboarded: true,
        profile: { name: input.name, email: input.email },
        activeWorkspaceId: ws.id,
        workspaces: [...s.workspaces, ws],
        projects: [...seed.projects, ...s.projects],
        clients: [...seed.clients, ...s.clients],
        team: [...seed.team, ...s.team],
        jobs: [...seed.jobs, ...s.jobs],
        notifications: [...seed.notifications, ...s.notifications],
        activity: [...seed.activity, ...s.activity],
      };
    });
  },

  addWorkspace(name: string, type: WorkspaceType) {
    const ws = createWorkspace(name, type);
    set((s) => {
      const seed = seedWorkspace(ws, s.preferences, s.profile.name);
      return {
        ...s,
        activeWorkspaceId: ws.id,
        workspaces: [...s.workspaces, ws],
        projects: [...seed.projects, ...s.projects],
        clients: [...seed.clients, ...s.clients],
        team: [...seed.team, ...s.team],
        jobs: [...seed.jobs, ...s.jobs],
        notifications: [...seed.notifications, ...s.notifications],
        activity: [...seed.activity, ...s.activity],
      };
    });
    return ws.id;
  },

  switchWorkspace(id: string) {
    set((s) => ({ ...s, activeWorkspaceId: id }));
  },

  renameWorkspace(id: string, name: string) {
    set((s) => ({ ...s, workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, name } : w)) }));
  },

  updateProfile(patch: Partial<AppState["profile"]>) {
    set((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  },

  updatePreferences(patch: Partial<AppState["preferences"]>) {
    set((s) => ({ ...s, preferences: { ...s.preferences, ...patch } }));
  },

  setPlan(kind: "creator" | "agency", plan: string) {
    set((s) => ({ ...s, plans: { ...s.plans, [kind]: plan } as AppState["plans"] }));
  },

  // projects
  createProject(input: Omit<Project, "id" | "workspaceId" | "createdAt" | "updatedAt" | "exports">) {
    const id = uid("proj");
    set((s) => ({
      ...s,
      projects: [{ ...input, id, workspaceId: s.activeWorkspaceId, exports: [], createdAt: now(), updatedAt: now() }, ...s.projects],
      activity: log(s, "You", `created project ${input.name}`),
    }));
    return id;
  },

  updateProject(id: string, patch: Partial<Pick<Project, "name" | "clientId" | "aspect" | "source" | "thumbnail">>) {
    set((s) => mapProject(s, id, (p) => ({ ...p, ...patch })));
  },

  deleteProject(id: string) {
    set((s) => ({
      ...s,
      projects: s.projects.filter((p) => p.id !== id),
      jobs: s.jobs.map((j) => (j.projectId === id ? { ...j, projectId: undefined, clipId: undefined } : j)),
    }));
  },

  addClips(projectId: string, clips: Clip[]) {
    set((s) => mapProject(s, projectId, (p) => ({ ...p, clips: [...p.clips, ...clips] })));
  },

  updateClip(projectId: string, clipId: string, patch: Partial<Clip>) {
    set((s) =>
      mapProject(s, projectId, (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId ? { ...c, ...patch, updatedAt: now() } : c)),
      })),
    );
  },

  deleteClip(projectId: string, clipId: string) {
    set((s) => mapProject(s, projectId, (p) => ({ ...p, clips: p.clips.filter((c) => c.id !== clipId) })));
  },

  addExport(projectId: string, record: Omit<ExportRecord, "id" | "createdAt">) {
    set((s) => {
      const next = mapProject(s, projectId, (p) => ({
        ...p,
        exports: [{ ...record, id: uid("exp"), createdAt: now() }, ...p.exports],
      }));
      return { ...next, activity: log(next, "You", `exported “${record.clipTitle}”`) };
    });
  },

  // clients
  saveClient(input: Omit<Client, "id" | "workspaceId" | "createdAt"> & { id?: string }) {
    const id = input.id ?? uid("cli");
    set((s) => {
      const exists = s.clients.some((c) => c.id === id);
      const clients = exists
        ? s.clients.map((c) => (c.id === id ? { ...c, ...input, id } : c))
        : [{ ...input, id, workspaceId: s.activeWorkspaceId, createdAt: now() }, ...s.clients];
      return { ...s, clients, activity: exists ? s.activity : log(s, "You", `added client ${input.company}`) };
    });
    return id;
  },

  deleteClient(id: string) {
    set((s) => ({
      ...s,
      clients: s.clients.filter((c) => c.id !== id),
      projects: s.projects.map((p) => (p.clientId === id ? { ...p, clientId: undefined } : p)),
      jobs: s.jobs.filter((j) => j.clientId !== id),
    }));
  },

  // team
  saveMember(input: Omit<TeamMember, "id" | "workspaceId" | "createdAt"> & { id?: string }) {
    const id = input.id ?? uid("mem");
    set((s) => {
      const exists = s.team.some((m) => m.id === id);
      const team = exists
        ? s.team.map((m) => (m.id === id ? { ...m, ...input, id } : m))
        : [...s.team, { ...input, id, workspaceId: s.activeWorkspaceId, createdAt: now() }];
      return { ...s, team, activity: exists ? s.activity : log(s, "You", `added ${input.name} to the team`) };
    });
    return id;
  },

  removeMember(id: string) {
    set((s) => ({
      ...s,
      team: s.team.filter((m) => m.id !== id),
      jobs: s.jobs.map((j) => (j.assigneeId === id ? { ...j, assigneeId: undefined } : j)),
    }));
  },

  // jobs
  saveJob(input: Omit<Job, "id" | "workspaceId" | "createdAt" | "updatedAt" | "feedback" | "shareToken" | "revisionRequested"> & { id?: string }) {
    const id = input.id ?? uid("job");
    set((s) => {
      const exists = s.jobs.some((j) => j.id === id);
      const jobs = exists
        ? s.jobs.map((j) => (j.id === id ? { ...j, ...input, id, updatedAt: now() } : j))
        : [
            {
              ...input,
              id,
              workspaceId: s.activeWorkspaceId,
              feedback: [],
              revisionRequested: false,
              shareToken: uid("rv").slice(3),
              createdAt: now(),
              updatedAt: now(),
            },
            ...s.jobs,
          ];
      return { ...s, jobs, activity: log(s, "You", exists ? `updated ${input.name}` : `created job ${input.name}`) };
    });
    return id;
  },

  setJobStatus(id: string, status: Job["status"], actor = "You") {
    set((s) => {
      const job = s.jobs.find((j) => j.id === id);
      if (!job) return s;
      const label = JOB_STATUS_LABEL[status].toLowerCase();
      return {
        ...s,
        jobs: s.jobs.map((j) =>
          j.id === id ? { ...j, status, revisionRequested: status === "in_progress" ? j.revisionRequested : false, updatedAt: now() } : j,
        ),
        activity: log(s, actor, `moved ${job.name} to ${label}`, job.workspaceId),
      };
    });
  },

  deleteJob(id: string) {
    set((s) => ({ ...s, jobs: s.jobs.filter((j) => j.id !== id) }));
  },

  /** Client (or reviewer) decision on a job in review. */
  reviewJob(id: string, decision: "approve" | "revise", text: string, author: string) {
    set((s) => {
      const job = s.jobs.find((j) => j.id === id);
      if (!job) return s;
      const fb: Feedback = {
        id: uid("fb"),
        author,
        kind: decision === "approve" ? "approval" : "revision",
        text: text.trim() || (decision === "approve" ? "Approved." : "Revisions requested."),
        createdAt: now(),
      };
      const status: Job["status"] = decision === "approve" ? "approved" : "in_progress";
      return {
        ...s,
        jobs: s.jobs.map((j) =>
          j.id === id ? { ...j, status, revisionRequested: decision === "revise", feedback: [...j.feedback, fb], updatedAt: now() } : j,
        ),
        notifications: [
          {
            id: uid("ntf"),
            workspaceId: job.workspaceId,
            title: decision === "approve" ? "Job approved" : "Revision requested",
            body: `${author} ${decision === "approve" ? "approved" : "requested revisions on"} “${job.name}”.`,
            href: decision === "approve" ? "/jobs" : "/approvals",
            read: false,
            createdAt: now(),
          },
          ...s.notifications,
        ],
        activity: log(s, author, decision === "approve" ? `approved ${job.name}` : `requested revisions on ${job.name}`, job.workspaceId),
      };
    });
  },

  addComment(id: string, text: string, author: string) {
    set((s) => ({
      ...s,
      jobs: s.jobs.map((j) =>
        j.id === id
          ? { ...j, feedback: [...j.feedback, { id: uid("fb"), author, kind: "comment", text, createdAt: now() }], updatedAt: now() }
          : j,
      ),
    }));
  },

  // notifications
  markNotificationRead(id: string) {
    set((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
  },
  markAllNotificationsRead() {
    set((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.workspaceId === s.activeWorkspaceId ? { ...n, read: true } : n)),
    }));
  },

  // assistant chat history (per workspace)
  appendChat(message: Omit<ChatMessage, "id" | "createdAt">) {
    const msg: ChatMessage = { ...message, id: uid("msg"), createdAt: now() };
    set((s) => ({
      ...s,
      chats: { ...s.chats, [s.activeWorkspaceId]: [...(s.chats[s.activeWorkspaceId] ?? []), msg].slice(-100) },
    }));
    return msg;
  },
  clearChat() {
    set((s) => ({ ...s, chats: { ...s.chats, [s.activeWorkspaceId]: [] } }));
  },

  resetAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    state = createInitialState();
    persist();
    emit();
  },
};

export const JOB_STATUS_LABEL: Record<Job["status"], string> = {
  queued: "Queued",
  in_progress: "In progress",
  internal_review: "In review",
  client_review: "Client review",
  approved: "Approved",
  completed: "Completed",
};

export const JOB_STATUS_ORDER: Job["status"][] = ["queued", "in_progress", "internal_review", "client_review", "approved", "completed"];
