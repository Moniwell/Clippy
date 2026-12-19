"use client";

import Link from "next/link";
import { useState } from "react";
import { Activity as ActivityIcon, AlertCircle, Plus, Upload } from "lucide-react";
import { useAppState, useWorkspace } from "@/lib/store/store";
import type { Job } from "@/lib/types";
import { cn, daysUntil, formatDate, greeting, timeAgo } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Avatar, EmptyState, PageHeader, Panel, PanelHeader } from "@/components/ui/misc";
import { JobStatusBadge } from "@/components/projects/shared";
import { JobDialog } from "@/components/agency/job-dialog";
import { QuickAsk, RecentProjects } from "./common";

const STAGES: { key: string; label: string; statuses: Job["status"][]; color: string }[] = [
  { key: "queued", label: "Queued", statuses: ["queued"], color: "bg-fg-subtle" },
  { key: "in_progress", label: "In Progress", statuses: ["in_progress"], color: "bg-accent" },
  { key: "review", label: "In Review", statuses: ["internal_review", "client_review"], color: "bg-warning" },
  { key: "approved", label: "Approved", statuses: ["approved"], color: "bg-success" },
  { key: "completed", label: "Completed", statuses: ["completed"], color: "bg-success/50" },
];

export function AgencyDashboard() {
  const s = useAppState();
  const ws = useWorkspace();
  const [newJob, setNewJob] = useState(false);
  const jobs = s.jobs.filter((j) => j.workspaceId === ws.id);
  const projects = s.projects.filter((p) => p.workspaceId === ws.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const clients = s.clients.filter((c) => c.workspaceId === ws.id);
  const open = jobs.filter((j) => !["approved", "completed"].includes(j.status));
  const activeClientIds = new Set(open.map((j) => j.clientId));
  const activeProjectIds = new Set(open.map((j) => j.projectId).filter(Boolean));

  const stats = [
    { label: "Active clients", value: activeClientIds.size, sub: `of ${clients.length}`, href: "/clients" },
    { label: "Active projects", value: activeProjectIds.size, sub: `of ${projects.length}`, href: "/projects" },
    { label: "Videos in production", value: jobs.filter((j) => ["queued", "in_progress"].includes(j.status)).length, href: "/jobs?status=in_progress" },
    { label: "Awaiting review", value: jobs.filter((j) => j.status === "internal_review").length, href: "/jobs?status=internal_review" },
    { label: "Awaiting client approval", value: jobs.filter((j) => j.status === "client_review").length, href: "/approvals" },
  ];

  const attention = open
    .filter((j) => j.revisionRequested || daysUntil(j.dueDate) <= 2 || j.status === "internal_review")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
  const activity = s.activity.filter((a) => a.workspaceId === ws.id).slice(0, 7);
  const memberName = (id?: string) => s.team.find((m) => m.id === id)?.name;
  const clientName = (id: string) => s.clients.find((c) => c.id === id)?.company ?? "—";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title={`${greeting()}, ${s.profile.name.split(" ")[0]}`}
        description={`${ws.name} · ${open.length} open jobs across ${activeClientIds.size} clients`}
        actions={
          <>
            <ButtonLink href="/projects/new" variant="secondary">
              <Upload />
              Upload video
            </ButtonLink>
            <Button variant="primary" onClick={() => setNewJob(true)}>
              <Plus />
              New job
            </Button>
          </>
        }
      />

      <Panel className="mb-6 grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
        {stats.map((st, i) => (
          <Link
            key={st.label}
            href={st.href}
            className={cn("group px-5 py-4 transition-colors hover:bg-white/[0.02]", i < 4 && "border-b border-line lg:border-b-0", i === 4 && "col-span-2 sm:col-span-1")}
          >
            <p className="text-xs text-fg-muted group-hover:text-fg">{st.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular">
              {st.value}
              {st.sub && <span className="ml-1.5 text-xs font-normal text-fg-subtle">{st.sub}</span>}
            </p>
          </Link>
        ))}
      </Panel>

      <Panel className="mb-6">
        <PanelHeader
          title="Production overview"
          description={`${jobs.length} jobs this cycle`}
          action={
            <ButtonLink href="/jobs" variant="ghost" size="sm">
              Open board
            </ButtonLink>
          }
        />
        <div className="px-5 pb-5">
          <div className="flex h-2 gap-[3px] overflow-hidden rounded-full">
            {STAGES.map((st) => {
              const n = jobs.filter((j) => st.statuses.includes(j.status)).length;
              return n ? <span key={st.key} className={cn("h-full", st.color)} style={{ flexGrow: n }} title={`${st.label}: ${n}`} /> : null;
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STAGES.map((st) => {
              const n = jobs.filter((j) => st.statuses.includes(j.status)).length;
              return (
                <Link
                  key={st.key}
                  href={`/jobs?status=${st.key}`}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-line-strong hover:bg-hover"
                >
                  <span className="flex items-center gap-2 text-[13px] text-fg-muted">
                    <span className={cn("size-2 rounded-full", st.color)} />
                    {st.label}
                  </span>
                  <span className="text-[13px] font-medium tabular">{n}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Panel>
            <PanelHeader title="Needs attention" description="Revisions, reviews and jobs due within two days." />
            {attention.length === 0 ? (
              <EmptyState icon={AlertCircle} title="Nothing urgent" description="Everything is on track." className="py-10" />
            ) : (
              <ul className="px-2 pb-2">
                {attention.map((j) => {
                  const d = daysUntil(j.dueDate);
                  return (
                    <li key={j.id}>
                      <Link href={`/jobs?job=${j.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-hover">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">{j.name}</p>
                          <p className="truncate text-xs text-fg-muted">
                            {clientName(j.clientId)} · {memberName(j.assigneeId) ?? "Unassigned"}
                          </p>
                        </div>
                        <span className={cn("hidden text-xs tabular sm:block", d < 0 ? "text-danger" : d <= 1 ? "text-warning" : "text-fg-muted")}>
                          {d < 0 ? `${-d}d overdue` : d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due ${formatDate(j.dueDate)}`}
                        </span>
                        <JobStatusBadge job={j} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <RecentProjects projects={projects.slice(0, 4)} showClient />
        </div>
        <div className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Recent activity" />
            {activity.length === 0 ? (
              <EmptyState icon={ActivityIcon} title="No activity yet" className="py-10" />
            ) : (
              <ol className="flex flex-col gap-4 px-5 pb-5">
                {activity.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <Avatar name={a.actor} size={22} className="mt-0.5" />
                    <div className="min-w-0 text-[13px] leading-snug">
                      <span className="font-medium text-fg">{a.actor}</span> <span className="text-fg-muted">{a.text}</span>
                      <p className="mt-0.5 text-[11px] text-fg-subtle">{timeAgo(a.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <QuickAsk />
        </div>
      </div>
      <JobDialog open={newJob} onClose={() => setNewJob(false)} />
    </div>
  );
}
