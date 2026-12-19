"use client";

import { useState } from "react";
import { db, JOB_STATUS_LABEL, JOB_STATUS_ORDER, useAppState } from "@/lib/store/store";
import type { Job, JobPriority } from "@/lib/types";
import { toYmd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Dialog, toast } from "@/components/ui/overlay";

type Draft = {
  name: string;
  clientId: string;
  projectId: string;
  clipId: string;
  assigneeId: string;
  dueDate: string;
  priority: JobPriority;
  status: Job["status"];
};

function initial(job?: Job, defaults?: Partial<Draft>): Draft {
  return {
    name: job?.name ?? "",
    clientId: job?.clientId ?? defaults?.clientId ?? "",
    projectId: job?.projectId ?? defaults?.projectId ?? "",
    clipId: job?.clipId ?? "",
    assigneeId: job?.assigneeId ?? "",
    dueDate: job?.dueDate ?? toYmd(new Date(Date.now() + 3 * 86_400_000)),
    priority: job?.priority ?? "medium",
    status: job?.status ?? "queued",
  };
}

export function JobDialog({ open, onClose, job, defaults }: { open: boolean; onClose: () => void; job?: Job; defaults?: Partial<Draft> }) {
  if (!open) return null;
  return <JobDialogInner key={job?.id ?? "new"} onClose={onClose} job={job} defaults={defaults} />;
}

function JobDialogInner({ onClose, job, defaults }: { onClose: () => void; job?: Job; defaults?: Partial<Draft> }) {
  const s = useAppState();
  const [d, setD] = useState<Draft>(() => initial(job, defaults));
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const clients = s.clients.filter((c) => c.workspaceId === s.activeWorkspaceId);
  const team = s.team.filter((m) => m.workspaceId === s.activeWorkspaceId);
  const projects = s.projects.filter((p) => p.workspaceId === s.activeWorkspaceId && (!d.clientId || p.clientId === d.clientId));
  const project = s.projects.find((p) => p.id === d.projectId);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (d.name.trim().length < 3) errs.name = "Give the job a name (at least 3 characters).";
    if (!d.clientId) errs.clientId = "Choose a client.";
    if (!d.dueDate) errs.dueDate = "Pick a due date.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    db.saveJob({
      id: job?.id,
      name: d.name.trim(),
      clientId: d.clientId,
      projectId: d.projectId || undefined,
      clipId: d.clipId || undefined,
      assigneeId: d.assigneeId || undefined,
      dueDate: d.dueDate,
      priority: d.priority,
      status: d.status,
    });
    toast(job ? "Job updated" : "Job created");
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title={job ? "Edit job" : "New production job"} description={job ? undefined : "Create a job and assign it to an editor."}>
      {clients.length === 0 ? (
        <p className="text-[13px] text-fg-muted">Add a client first — every job belongs to a client.</p>
      ) : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Job name" error={errors.name} className="sm:col-span-2">
            {(id, desc, inv) => (
              <Input id={id} aria-describedby={desc} aria-invalid={inv} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Episode 119 — 5 shorts" />
            )}
          </Field>
          <Field label="Client" error={errors.clientId}>
            {(id, desc, inv) => (
              <Select
                id={id}
                aria-describedby={desc}
                aria-invalid={inv}
                value={d.clientId}
                onChange={(e) => setD((p) => ({ ...p, clientId: e.target.value, projectId: "", clipId: "" }))}
              >
                <option value="">Select a client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Assigned editor" optional>
            {(id) => (
              <Select id={id} value={d.assigneeId} onChange={(e) => set("assigneeId", e.target.value)}>
                <option value="">Unassigned</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.role}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Project" optional hint={d.clientId && !projects.length ? "This client has no projects yet." : undefined}>
            {(id, desc) => (
              <Select id={id} aria-describedby={desc} value={d.projectId} onChange={(e) => setD((p) => ({ ...p, projectId: e.target.value, clipId: "" }))}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Deliverable clip" optional>
            {(id) => (
              <Select id={id} value={d.clipId} onChange={(e) => set("clipId", e.target.value)} disabled={!project?.clips.length}>
                <option value="">{project ? "Whole project" : "Choose a project first"}</option>
                {project?.clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Due date" error={errors.dueDate}>
            {(id, desc, inv) => <Input id={id} type="date" aria-describedby={desc} aria-invalid={inv} value={d.dueDate} onChange={(e) => set("dueDate", e.target.value)} />}
          </Field>
          <Field label="Priority">
            {(id) => (
              <Select id={id} value={d.priority} onChange={(e) => set("priority", e.target.value as JobPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            )}
          </Field>
          <Field label="Status" className="sm:col-span-2">
            {(id) => (
              <Select id={id} value={d.status} onChange={(e) => set("status", e.target.value as Job["status"])}>
                {JOB_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {JOB_STATUS_LABEL[st]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {job ? "Save changes" : "Create job"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
