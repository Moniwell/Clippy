"use client";

import { Film } from "lucide-react";
import type { Job, JobPriority, Project, ProjectStatus } from "@/lib/types";
import { JOB_STATUS_LABEL, projectStatus } from "@/lib/store/store";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";

export function ProjectThumb({ project, className }: { project: Project; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-md border border-line bg-elevated", className)}>
      {project.thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={project.thumbnail} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-fg-subtle">
          <Film className="size-4" />
        </div>
      )}
    </div>
  );
}

const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: "neutral" | "accent" | "success" }> = {
  draft: { label: "Draft", tone: "neutral" },
  editing: { label: "Editing", tone: "accent" },
  exported: { label: "Exported", tone: "success" },
};

export function ProjectStatusBadge({ project }: { project: Project }) {
  const s = PROJECT_STATUS[projectStatus(project)];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}

const JOB_TONE: Record<Job["status"], "neutral" | "accent" | "warning" | "info" | "success"> = {
  queued: "neutral",
  in_progress: "accent",
  internal_review: "info",
  client_review: "warning",
  approved: "success",
  completed: "success",
};

export function JobStatusBadge({ job }: { job: Pick<Job, "status" | "revisionRequested"> }) {
  if (job.status === "in_progress" && job.revisionRequested) {
    return (
      <Badge tone="danger" dot>
        Revisions
      </Badge>
    );
  }
  return (
    <Badge tone={JOB_TONE[job.status]} dot>
      {JOB_STATUS_LABEL[job.status]}
    </Badge>
  );
}

const PRIORITY: Record<JobPriority, { label: string; className: string }> = {
  low: { label: "Low", className: "text-fg-subtle" },
  medium: { label: "Medium", className: "text-fg-muted" },
  high: { label: "High", className: "text-warning" },
  urgent: { label: "Urgent", className: "text-danger" },
};

export function PriorityLabel({ priority }: { priority: JobPriority }) {
  const p = PRIORITY[priority];
  const bars = { low: 1, medium: 2, high: 3, urgent: 3 }[priority];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs", p.className)}>
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("w-[3px] rounded-sm", i <= bars ? "bg-current" : "bg-white/10")} style={{ height: 4 + i * 2 }} />
        ))}
      </span>
      {p.label}
    </span>
  );
}
