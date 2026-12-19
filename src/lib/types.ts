/**
 * Domain model for Clippy. These types mirror the tables in supabase/schema.sql so the
 * local store can be swapped for Supabase without touching UI code.
 */

export type WorkspaceType = "creator" | "agency";
export type AspectRatio = "9:16" | "16:9" | "1:1";
export type CaptionStyle = "clean" | "bold" | "boxed" | "highlight";
export type CaptionSize = "s" | "m" | "l" | "xl";
export type CaptionPosition = "bottom" | "middle";

export interface Workspace {
  id: string;
  name: string;
  type: WorkspaceType;
  createdAt: string;
}

export interface Profile {
  name: string;
  email: string;
}

export interface EditingPreferences {
  defaultAspect: AspectRatio;
  captionStyle: CaptionStyle;
  captionSize: CaptionSize;
  captionPosition: CaptionPosition;
  autoplayPreview: boolean;
  loopClips: boolean;
}

/** Where a clip came from — kept explicit so demo data is never mistaken for AI output. */
export type ClipOrigin = "ai_suggestion" | "demo_suggestion" | "placeholder" | "manual";

export interface Clip {
  id: string;
  title: string;
  start: number; // seconds into source
  end: number;
  reason?: string;
  score?: number; // 0-100, only for demo suggestions
  captionText: string;
  captionStyle: CaptionStyle;
  captionSize: CaptionSize;
  captionPosition: CaptionPosition;
  captionsEnabled: boolean;
  aspect: AspectRatio;
  origin: ClipOrigin;
  thumbnail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExportRecord {
  id: string;
  clipId: string;
  clipTitle: string;
  aspect: AspectRatio;
  format: string; // e.g. "WebM" / "MP4"
  sizeBytes: number;
  durationSec: number;
  createdAt: string;
}

export type ProjectSource =
  | { kind: "demo"; url: string; fileName: string; duration: number; sizeBytes: number }
  | { kind: "upload"; storageKey: string; fileName: string; mimeType: string; duration: number; sizeBytes: number };

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  clientId?: string;
  source: ProjectSource;
  aspect: AspectRatio;
  thumbnail?: string;
  clips: Clip[];
  exports: ExportRecord[];
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = "draft" | "editing" | "exported";

export interface BrandPreferences {
  primaryColor: string;
  tone: string;
  captionStyle: CaptionStyle;
  notes: string;
}

export interface Client {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  company: string;
  brand: BrandPreferences;
  createdAt: string;
}

export type MemberRole = "Owner" | "Producer" | "Editor" | "Reviewer";
export type MemberStatus = "available" | "busy" | "away";

export interface TeamMember {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  role: MemberRole;
  status: MemberStatus;
  createdAt: string;
}

export type JobStatus = "queued" | "in_progress" | "internal_review" | "client_review" | "approved" | "completed";
export type JobPriority = "low" | "medium" | "high" | "urgent";

export interface Feedback {
  id: string;
  author: string;
  kind: "comment" | "revision" | "approval";
  text: string;
  createdAt: string;
}

export interface Job {
  id: string;
  workspaceId: string;
  name: string;
  clientId: string;
  projectId?: string;
  clipId?: string;
  assigneeId?: string;
  dueDate: string; // yyyy-mm-dd
  priority: JobPriority;
  status: JobStatus;
  revisionRequested: boolean;
  shareToken: string;
  feedback: Feedback[];
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  workspaceId: string;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  createdAt: string;
}

export interface Activity {
  id: string;
  workspaceId: string;
  actor: string;
  text: string;
  createdAt: string;
}

export type AssistantAction =
  | { type: "navigate"; label: string; href: string }
  | { type: "command"; label: string; command: string; args?: Record<string, unknown> };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  /** True when produced by the simulated assistant rather than a real model. */
  simulated?: boolean;
  /** Changes that were actually applied to local data as a result of this message. */
  performed?: string[];
  actions?: AssistantAction[];
}

export type CreatorPlan = "free" | "creator" | "pro";
export type AgencyPlan = "starter" | "growth" | "scale";

export interface AppState {
  version: number;
  onboarded: boolean;
  activeWorkspaceId: string;
  workspaces: Workspace[];
  profile: Profile;
  preferences: EditingPreferences;
  plans: { creator: CreatorPlan; agency: AgencyPlan };
  projects: Project[];
  clients: Client[];
  team: TeamMember[];
  jobs: Job[];
  notifications: Notification[];
  activity: Activity[];
  chats: Record<string, ChatMessage[]>; // keyed by workspace id
}
