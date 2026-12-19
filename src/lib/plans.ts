import type { AgencyPlan, AppState, CreatorPlan } from "@/lib/types";

/** Placeholder pricing. No payments are processed in the prototype. */
export interface Plan {
  id: string;
  name: string;
  price: number;
  tagline: string;
  minutes: number; // upload minutes / month
  exports: number | null; // null = unlimited
  seats?: number | null;
  clients?: number | null;
  features: string[];
  highlight?: boolean;
}

export const CREATOR_PLANS: (Plan & { id: CreatorPlan })[] = [
  { id: "free", name: "Free", price: 0, tagline: "Try Clippy on a few videos.", minutes: 60, exports: 10, features: ["60 upload minutes / month", "10 exports / month", "720p export", "Clippy watermark"] },
  { id: "creator", name: "Creator", price: 19, tagline: "For creators publishing weekly.", minutes: 300, exports: 100, features: ["300 upload minutes / month", "100 exports / month", "1080p export, no watermark", "All caption styles"], highlight: true },
  { id: "pro", name: "Pro Creator", price: 49, tagline: "For daily publishing across channels.", minutes: 1200, exports: null, features: ["1,200 upload minutes / month", "Unlimited exports", "4K export", "Priority processing", "Brand kits"] },
];

export const AGENCY_PLANS: (Plan & { id: AgencyPlan })[] = [
  { id: "starter", name: "Starter", price: 99, tagline: "For small teams getting started.", minutes: 1000, exports: null, seats: 3, clients: 5, features: ["3 team seats", "5 clients", "1,000 upload minutes / month", "Client review links"] },
  { id: "growth", name: "Growth", price: 249, tagline: "For growing agencies.", minutes: 3000, exports: null, seats: 10, clients: 25, features: ["10 team seats", "25 clients", "3,000 upload minutes / month", "Approval workflows", "Brand kits per client"], highlight: true },
  { id: "scale", name: "Scale", price: 599, tagline: "For high-volume production.", minutes: 10000, exports: null, seats: null, clients: null, features: ["Unlimited seats", "Unlimited clients", "10,000 upload minutes / month", "Priority rendering", "Dedicated support"] },
];

export function currentPlan(s: AppState, type: "creator" | "agency"): Plan {
  return type === "creator"
    ? CREATOR_PLANS.find((p) => p.id === s.plans.creator)!
    : AGENCY_PLANS.find((p) => p.id === s.plans.agency)!;
}

export function monthlyUsage(s: AppState) {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const iso = start.toISOString();
  const projects = s.projects.filter((p) => p.workspaceId === s.activeWorkspaceId);
  const minutes = projects.filter((p) => p.createdAt >= iso).reduce((n, p) => n + p.source.duration / 60, 0);
  const exports = projects.flatMap((p) => p.exports).filter((e) => e.createdAt >= iso).length;
  const clips = projects.flatMap((p) => p.clips).filter((c) => c.createdAt >= iso).length;
  return { minutes, exports, clips };
}
