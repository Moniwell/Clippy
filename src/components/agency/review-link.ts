import type { Job } from "@/lib/types";

/** Client-facing review URL. In the prototype it only resolves in this browser (local data). */
export function reviewLink(job: Pick<Job, "shareToken">) {
  return `${window.location.origin}/review/${job.shareToken}`;
}
