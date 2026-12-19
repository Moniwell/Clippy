"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Link2Off, RotateCcw } from "lucide-react";
import { db, useAppStateOrNull } from "@/lib/store/store";
import { formatDate } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { Badge, Panel } from "@/components/ui/misc";
import { LoadingScreen } from "@/components/loading-screen";
import { ReviewPlayer } from "@/components/agency/review-player";

function ClientReview() {
  const { token } = useParams<{ token: string }>();
  const s = useAppStateOrNull();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<null | "approve" | "revise">(null);
  if (!s) return <LoadingScreen />;
  const job = s.jobs.find((j) => j.shareToken === token);
  const ws = s.workspaces.find((w) => w.id === job?.workspaceId);
  const client = s.clients.find((c) => c.id === job?.clientId);
  const project = s.projects.find((p) => p.id === job?.projectId);
  const clip = project?.clips.find((c) => c.id === job?.clipId) ?? project?.clips[0];

  const decide = (d: "approve" | "revise") => {
    if (!job) return;
    if (d === "revise" && feedback.trim().length < 5) return setError("Tell the team what you'd like changed.");
    db.reviewJob(job.id, d, feedback, client?.name ?? "Client");
    setDone(d);
  };

  return (
    <div className="min-h-screen">
      <header className="flex h-14 items-center justify-between border-b border-line px-5">
        <span className="flex items-center gap-2 text-[13px] font-medium">
          <LogoMark size={20} />
          {ws?.name ?? "Clippy"} <span className="font-normal text-fg-subtle">· Client review</span>
        </span>
        <span className="text-xs text-fg-subtle">Powered by Clippy</span>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-10">
        {!job ? (
          <Panel className="flex flex-col items-center px-6 py-16 text-center">
            <Link2Off className="size-5 text-fg-muted" />
            <h1 className="mt-4 text-[15px] font-semibold">This review link isn&apos;t available</h1>
            <p className="mt-1 max-w-md text-[13px] leading-relaxed text-fg-muted">
              In this prototype, review links only open in the browser where the workspace lives, because data is stored locally. Hosted review links arrive with the backend.
            </p>
          </Panel>
        ) : (
          <>
            <div className="mb-6">
              <p className="text-xs text-fg-subtle">For {client?.name ?? "you"} at {client?.company}</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">{job.name}</h1>
              <p className="mt-1 text-[13px] text-fg-muted">Please review by {formatDate(job.dueDate, { weekday: "long", month: "long", day: "numeric" })}.</p>
            </div>
            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
              <Panel className="flex justify-center p-5">
                {project ? <ReviewPlayer project={project} clip={clip} /> : <p className="py-16 text-[13px] text-fg-muted">No video attached yet.</p>}
              </Panel>
              <Panel className="h-fit p-5">
                {done || job.status !== "client_review" ? (
                  <div className="flex flex-col items-center py-6 text-center">
                    <CheckCircle2 className="size-6 text-success" />
                    <p className="mt-3 text-[13px] font-medium">
                      {done === "approve" ? "Approved — thank you!" : done === "revise" ? "Feedback sent" : "No decision needed"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                      {done ? "The team has been notified." : "This video isn't currently waiting for your review."}
                    </p>
                    {!done && <Badge className="mt-3">{job.status.replace("_", " ")}</Badge>}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <Field label="Your feedback" error={error} optional>
                      {(id, d, inv) => (
                        <Textarea id={id} aria-describedby={d} aria-invalid={inv} rows={5} value={feedback} onChange={(e) => (setFeedback(e.target.value), setError(null))} placeholder="Anything you'd like changed?" />
                      )}
                    </Field>
                    <Button variant="primary" size="lg" onClick={() => decide("approve")}>
                      <CheckCircle2 />
                      Approve video
                    </Button>
                    <Button size="lg" onClick={() => decide("revise")}>
                      <RotateCcw />
                      Request revisions
                    </Button>
                  </div>
                )}
              </Panel>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function ReviewPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ClientReview />
    </Suspense>
  );
}
