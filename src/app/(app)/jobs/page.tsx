"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, ListChecks, Pencil, Plus, Search, Send, Trash2 } from "lucide-react";
import { db, JOB_STATUS_LABEL, JOB_STATUS_ORDER, useAppState, useWorkspace } from "@/lib/store/store";
import type { Job } from "@/lib/types";
import { cn, daysUntil, formatDate, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { ConfirmDialog, Sheet, toast } from "@/components/ui/overlay";
import { AgencyOnly } from "@/components/agency/agency-only";
import { JobDialog } from "@/components/agency/job-dialog";
import { reviewLink } from "@/components/agency/review-link";
import { JobStatusBadge, PriorityLabel } from "@/components/projects/shared";
import { LoadingScreen } from "@/components/loading-screen";

type Filter = "all" | "queued" | "in_progress" | "review" | "approved" | "completed";
const FILTERS: { value: Filter; label: string; statuses: Job["status"][] }[] = [
  { value: "all", label: "All", statuses: JOB_STATUS_ORDER },
  { value: "queued", label: "Queued", statuses: ["queued"] },
  { value: "in_progress", label: "In progress", statuses: ["in_progress"] },
  { value: "review", label: "In review", statuses: ["internal_review", "client_review"] },
  { value: "approved", label: "Approved", statuses: ["approved"] },
  { value: "completed", label: "Completed", statuses: ["completed"] },
];

export default function JobsPage() {
  return (
    <AgencyOnly feature="Production jobs">
      <Suspense fallback={<LoadingScreen />}>
        <Jobs />
      </Suspense>
    </AgencyOnly>
  );
}

function Jobs() {
  const s = useAppState();
  const ws = useWorkspace();
  const params = useSearchParams();
  const router = useRouter();
  const initial = params.get("status");
  const [filter, setFilter] = useState<Filter>(
    initial === "internal_review" || initial === "client_review" ? "review" : FILTERS.some((f) => f.value === initial) ? (initial as Filter) : "all",
  );
  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("");
  const [editing, setEditing] = useState<Job | "new" | null>(null);
  const viewingId = params.get("job");
  const setViewing = (id: string | null) => router.replace(id ? `/jobs?job=${id}` : "/jobs", { scroll: false });

  const all = s.jobs.filter((j) => j.workspaceId === ws.id);
  const team = s.team.filter((m) => m.workspaceId === ws.id);
  const statuses = FILTERS.find((f) => f.value === filter)!.statuses;
  const jobs = all
    .filter((j) => statuses.includes(j.status))
    .filter((j) => !assignee || (assignee === "none" ? !j.assigneeId : j.assigneeId === assignee))
    .filter((j) => !q || j.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => JOB_STATUS_ORDER.indexOf(a.status) - JOB_STATUS_ORDER.indexOf(b.status) || a.dueDate.localeCompare(b.dueDate));
  const client = (id: string) => s.clients.find((c) => c.id === id);
  const member = (id?: string) => s.team.find((m) => m.id === id);
  const viewing = all.find((j) => j.id === viewingId) ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Production Jobs"
        description="Every deliverable, who's on it, and when it's due."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus />
            New job
          </Button>
        }
      />

      <div className="scrollbar-thin mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {FILTERS.map((f) => {
          const n = all.filter((j) => f.statuses.includes(j.status)).length;
          return (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-[13px] transition-colors",
                filter === f.value ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              {f.label}
              <span className="text-xs text-fg-subtle tabular">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search jobs" className="pl-8" aria-label="Search jobs" />
        </div>
        <div className="sm:w-52">
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Filter by editor">
            <option value="">All editors</option>
            <option value="none">Unassigned</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Panel className="overflow-hidden">
        {jobs.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title={all.length ? "No jobs match" : "No jobs yet"}
            description={all.length ? "Try another filter." : "Create a job to start tracking production."}
            action={
              !all.length && (
                <Button variant="primary" onClick={() => setEditing("new")}>
                  <Plus />
                  New job
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_100px_90px_150px] gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-subtle lg:grid">
              <span>Job</span>
              <span>Client</span>
              <span>Editor</span>
              <span>Due</span>
              <span>Priority</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-line">
              {jobs.map((j) => {
                const d = daysUntil(j.dueDate);
                const done = ["approved", "completed"].includes(j.status);
                const m = member(j.assigneeId);
                return (
                  <li
                    key={j.id}
                    className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-white/[0.02] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_100px_90px_150px]"
                    onClick={() => setViewing(j.id)}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">{j.name}</p>
                      <p className="truncate text-xs text-fg-muted lg:hidden">
                        {client(j.clientId)?.company} · {m?.name ?? "Unassigned"} · Due {formatDate(j.dueDate)}
                      </p>
                    </div>
                    <span className="hidden truncate text-[13px] text-fg-muted lg:block">{client(j.clientId)?.company ?? "—"}</span>
                    <span className="hidden min-w-0 items-center gap-2 lg:flex">
                      {m ? (
                        <>
                          <Avatar name={m.name} size={20} />
                          <span className="truncate text-[13px] text-fg-muted">{m.name}</span>
                        </>
                      ) : (
                        <span className="text-[13px] text-fg-subtle">Unassigned</span>
                      )}
                    </span>
                    <span className={cn("hidden text-[13px] tabular lg:block", !done && d < 0 ? "text-danger" : !done && d <= 1 ? "text-warning" : "text-fg-muted")}>
                      {formatDate(j.dueDate)}
                    </span>
                    <span className="hidden lg:block">
                      <PriorityLabel priority={j.priority} />
                    </span>
                    <div onClick={(e) => e.stopPropagation()} className="row-span-2 lg:row-span-1">
                      <Select
                        aria-label={`Status for ${j.name}`}
                        className="h-7 text-xs"
                        value={j.status}
                        onChange={(e) => {
                          db.setJobStatus(j.id, e.target.value as Job["status"]);
                          toast(`Moved to ${JOB_STATUS_LABEL[e.target.value as Job["status"]].toLowerCase()}`, { tone: "info" });
                        }}
                      >
                        {JOB_STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {JOB_STATUS_LABEL[st]}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>

      <JobDialog open={!!editing} job={editing === "new" ? undefined : (editing ?? undefined)} onClose={() => setEditing(null)} />
      <JobSheet job={viewing} onClose={() => setViewing(null)} onEdit={(j) => setEditing(j)} />
    </div>
  );
}

function JobSheet({ job, onClose, onEdit }: { job: Job | null; onClose: () => void; onEdit: (j: Job) => void }) {
  const s = useAppState();
  const [comment, setComment] = useState("");
  const [deleting, setDeleting] = useState(false);
  if (!job) return null;
  const client = s.clients.find((c) => c.id === job.clientId);
  const project = s.projects.find((p) => p.id === job.projectId);
  const clip = project?.clips.find((c) => c.id === job.clipId);
  const member = s.team.find((m) => m.id === job.assigneeId);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reviewLink(job));
      toast("Review link copied", { description: "Opens in this browser only while the prototype stores data locally." });
    } catch {
      toast("Couldn't copy the link", { tone: "error" });
    }
  };
  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={job.name}
        footer={
          <>
            <Button variant="ghost" className="mr-auto text-fg-muted hover:text-danger" onClick={() => setDeleting(true)}>
              <Trash2 />
              Delete
            </Button>
            <Button onClick={() => onEdit(job)}>
              <Pencil />
              Edit job
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-4 text-[13px]">
            <div>
              <dt className="text-xs text-fg-subtle">Status</dt>
              <dd className="mt-1">
                <JobStatusBadge job={job} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Priority</dt>
              <dd className="mt-1">
                <PriorityLabel priority={job.priority} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Client</dt>
              <dd className="mt-1">{client?.company ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Editor</dt>
              <dd className="mt-1">{member?.name ?? "Unassigned"}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Due</dt>
              <dd className="mt-1">{formatDate(job.dueDate, { weekday: "short", month: "short", day: "numeric" })}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Updated</dt>
              <dd className="mt-1">{timeAgo(job.updatedAt)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-fg-subtle">Deliverable</dt>
              <dd className="mt-1">
                {project ? (
                  <Link href={`/projects/${project.id}${clip ? `?clip=${clip.id}` : ""}`} className="text-accent hover:text-accent-hover">
                    {project.name}
                    {clip ? ` · ${clip.title}` : ""}
                  </Link>
                ) : (
                  <span className="text-fg-muted">No project linked</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            {["queued", "in_progress", "internal_review"].includes(job.status) && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  db.setJobStatus(job.id, "client_review");
                  toast("Sent for client review", { description: "It now appears in Approvals." });
                }}
              >
                <Send />
                Send for client review
              </Button>
            )}
            {job.status === "approved" && (
              <Button variant="primary" size="sm" onClick={() => (db.setJobStatus(job.id, "completed"), toast("Marked as completed"))}>
                Mark completed
              </Button>
            )}
            <Button size="sm" onClick={copy}>
              <Copy />
              Copy client review link
            </Button>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-medium tracking-wide text-fg-muted uppercase">Feedback</h3>
            {job.feedback.length === 0 ? (
              <p className="text-[13px] text-fg-muted">No feedback yet.</p>
            ) : (
              <ol className="flex flex-col gap-4">
                {job.feedback.map((f) => (
                  <li key={f.id} className="flex gap-3">
                    <Avatar name={f.author} size={24} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs">
                        <span className="font-medium text-fg">{f.author}</span>{" "}
                        <span className={cn(f.kind === "revision" ? "text-danger" : f.kind === "approval" ? "text-success" : "text-fg-subtle")}>
                          {f.kind === "revision" ? "requested revisions" : f.kind === "approval" ? "approved" : "commented"}
                        </span>{" "}
                        <span className="text-fg-subtle">· {timeAgo(f.createdAt)}</span>
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{f.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!comment.trim()) return;
                db.addComment(job.id, comment.trim(), s.profile.name);
                setComment("");
              }}
            >
              <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add an internal note…" aria-label="Add a comment" />
              <Button type="submit" disabled={!comment.trim()}>
                Post
              </Button>
            </form>
          </div>
        </div>
      </Sheet>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete job?"
        description={`“${job.name}” and its feedback will be removed.`}
        onConfirm={() => {
          db.deleteJob(job.id);
          onClose();
          toast("Job deleted");
        }}
      />
    </>
  );
}
