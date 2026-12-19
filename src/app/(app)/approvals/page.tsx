"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Inbox, RotateCcw } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import type { Job } from "@/lib/types";
import { cn, daysUntil, formatDate, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { toast } from "@/components/ui/overlay";
import { AgencyOnly } from "@/components/agency/agency-only";
import { ReviewPlayer } from "@/components/agency/review-player";
import { reviewLink } from "@/components/agency/review-link";
import { JobStatusBadge } from "@/components/projects/shared";

export default function ApprovalsPage() {
  return (
    <AgencyOnly feature="Approvals">
      <Approvals />
    </AgencyOnly>
  );
}

function Approvals() {
  const s = useAppState();
  const ws = useWorkspace();
  const pending = s.jobs.filter((j) => j.workspaceId === ws.id && j.status === "client_review").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const decided = s.jobs
    .filter((j) => j.workspaceId === ws.id && j.feedback.some((f) => f.kind !== "comment"))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = pending.find((j) => j.id === selectedId) ?? pending[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader title="Approvals" description="Videos waiting on a client decision. Record feedback here, or share a review link." />
      {pending.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Inbox}
            title="Nothing awaiting approval"
            description="When a job is sent for client review, it shows up here."
            action={
              <Link href="/jobs" className="text-[13px] font-medium text-accent hover:text-accent-hover">
                Go to production jobs →
              </Link>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <Panel>
              <div className="px-4 pt-3.5 pb-2 text-xs font-medium text-fg-muted">Awaiting client · {pending.length}</div>
              <ul className="px-2 pb-2">
                {pending.map((j) => {
                  const client = s.clients.find((c) => c.id === j.clientId);
                  const d = daysUntil(j.dueDate);
                  return (
                    <li key={j.id}>
                      <button
                        onClick={() => setSelectedId(j.id)}
                        className={cn("w-full rounded-lg px-3 py-2.5 text-left transition-colors", selected?.id === j.id ? "bg-active" : "hover:bg-hover")}
                      >
                        <p className="truncate text-[13px] font-medium">{j.name}</p>
                        <p className="mt-0.5 flex justify-between text-xs text-fg-muted">
                          <span className="truncate">{client?.company}</span>
                          <span className={cn("shrink-0 tabular", d < 0 ? "text-danger" : d <= 1 ? "text-warning" : "")}>Due {formatDate(j.dueDate)}</span>
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Panel>
            {decided.length > 0 && (
              <Panel>
                <div className="px-4 pt-3.5 pb-2 text-xs font-medium text-fg-muted">Recent decisions</div>
                <ul className="px-2 pb-2">
                  {decided.map((j) => (
                    <li key={j.id}>
                      <Link href={`/jobs?job=${j.id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-hover">
                        <span className="min-w-0 flex-1 truncate text-[13px] text-fg-muted">{j.name}</span>
                        <JobStatusBadge job={j} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
          {selected && <ReviewPanel key={selected.id} job={selected} />}
        </div>
      )}
    </div>
  );
}

function ReviewPanel({ job }: { job: Job }) {
  const s = useAppState();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const client = s.clients.find((c) => c.id === job.clientId);
  const project = s.projects.find((p) => p.id === job.projectId);
  const clip = project?.clips.find((c) => c.id === job.clipId) ?? project?.clips[0];
  const editor = s.team.find((m) => m.id === job.assigneeId);
  const author = client ? `${client.name} (recorded by ${s.profile.name.split(" ")[0]})` : s.profile.name;

  const decide = (decision: "approve" | "revise") => {
    if (decision === "revise" && feedback.trim().length < 5) {
      setError("Describe what needs to change so the editor can act on it.");
      return;
    }
    db.reviewJob(job.id, decision, feedback, author);
    toast(decision === "approve" ? "Approved" : "Revisions requested", {
      description: decision === "approve" ? `${job.name} is approved.` : `${editor?.name ?? "The editor"} will see your feedback.`,
    });
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold">{job.name}</h2>
          <p className="mt-0.5 text-xs text-fg-muted">
            {client?.company} · Edited by {editor?.name ?? "—"} · Due {formatDate(job.dueDate)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(reviewLink(job));
                toast("Review link copied", { description: "Works in this browser while data is stored locally." });
              } catch {
                toast("Couldn't copy the link", { tone: "error" });
              }
            }}
          >
            <Copy />
            Copy link
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.open(reviewLink(job), "_blank")}>
            <ExternalLink />
            Client view
          </Button>
        </div>
      </div>
      <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex justify-center rounded-lg bg-bg/60 p-4">
          {project ? (
            <ReviewPlayer project={project} clip={clip} />
          ) : (
            <p className="py-16 text-[13px] text-fg-muted">No video is linked to this job. Edit the job to attach a project.</p>
          )}
        </div>
        <div className="flex flex-col gap-4">
          {clip && (
            <div className="rounded-lg border border-line p-3">
              <p className="text-xs text-fg-subtle">Deliverable</p>
              <p className="mt-0.5 text-[13px] font-medium">{clip.title}</p>
              <p className="text-xs text-fg-muted">
                {clip.aspect} · captions {clip.captionsEnabled ? clip.captionStyle : "off"}
              </p>
            </div>
          )}
          {job.feedback.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-fg-muted">History</p>
              <ol className="flex flex-col gap-3">
                {job.feedback.slice(-3).map((f) => (
                  <li key={f.id} className="flex gap-2.5">
                    <Avatar name={f.author} size={20} />
                    <div className="min-w-0 text-xs">
                      <p className="text-fg-subtle">
                        <span className="text-fg">{f.author.split(" (")[0]}</span> · {timeAgo(f.createdAt)}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-fg-muted">{f.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <Field label="Client feedback" error={error} hint={`Recorded on behalf of ${client?.name ?? "the client"}.`}>
            {(id, d, inv) => (
              <Textarea
                id={id}
                aria-describedby={d}
                aria-invalid={inv}
                rows={4}
                value={feedback}
                onChange={(e) => {
                  setFeedback(e.target.value);
                  setError(null);
                }}
                placeholder="What works, what should change…"
              />
            )}
          </Field>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={() => decide("approve")}>
              <CheckCircle2 />
              Approve
            </Button>
            <Button variant="secondary" onClick={() => decide("revise")}>
              <RotateCcw />
              Request revisions
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}
