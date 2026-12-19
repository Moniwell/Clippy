"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, MoreHorizontal, Pencil, Search, Trash2, Upload, ExternalLink } from "lucide-react";
import { db, projectStatus, useAppState, useWorkspace } from "@/lib/store/store";
import { storage } from "@/lib/services/storage";
import type { Project, ProjectStatus } from "@/lib/types";
import { formatDate, formatDuration, pluralize } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Segmented, Select } from "@/components/ui/form";
import { EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { ConfirmDialog, MenuItem, Popover, toast } from "@/components/ui/overlay";
import { ProjectStatusBadge, ProjectThumb } from "@/components/projects/shared";
import { RenameProjectDialog } from "@/components/projects/rename-dialog";

export default function ProjectsPage() {
  const s = useAppState();
  const ws = useWorkspace();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | ProjectStatus>("all");
  const [clientId, setClientId] = useState("");
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const isAgency = ws.type === "agency";
  const clients = s.clients.filter((c) => c.workspaceId === ws.id);

  const all = useMemo(() => s.projects.filter((p) => p.workspaceId === ws.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [s.projects, ws.id]);
  const projects = all.filter(
    (p) =>
      (status === "all" || projectStatus(p) === status) &&
      (!clientId || p.clientId === clientId) &&
      (!q || p.name.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Projects"
        description="Each project holds one source video and the clips made from it."
        actions={
          <ButtonLink href="/projects/new" variant="primary">
            <Upload />
            New project
          </ButtonLink>
        }
      />

      {all.length === 0 ? (
        <Panel>
          <EmptyState
            icon={FolderOpen}
            title="No projects yet"
            description="Upload a long-form video to start finding clips."
            action={
              <ButtonLink href="/projects/new" variant="primary">
                <Upload />
                Upload video
              </ButtonLink>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="pl-8" aria-label="Search projects" />
            </div>
            <Segmented
              ariaLabel="Filter by status"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: "All" },
                { value: "draft", label: "Draft" },
                { value: "editing", label: "Editing" },
                { value: "exported", label: "Exported" },
              ]}
            />
            {isAgency && (
              <div className="sm:ml-auto sm:w-52">
                <Select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Filter by client">
                  <option value="">All clients</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <Panel className="overflow-hidden">
            <div className="hidden grid-cols-[minmax(0,1fr)_140px_90px_110px_100px_40px] gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-subtle md:grid">
              <span>Project</span>
              <span>{isAgency ? "Client" : "Source"}</span>
              <span>Clips</span>
              <span>Status</span>
              <span>Created</span>
              <span />
            </div>
            {projects.length === 0 ? (
              <EmptyState icon={Search} title="No matching projects" description="Try a different search or filter." />
            ) : (
              <ul className="divide-y divide-line">
                {projects.map((p) => {
                  const client = s.clients.find((c) => c.id === p.clientId);
                  return (
                    <li key={p.id} className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.02] md:grid-cols-[minmax(0,1fr)_140px_90px_110px_100px_40px]">
                      <Link href={`/projects/${p.id}`} className="flex min-w-0 items-center gap-3 after:absolute after:inset-0">
                        <ProjectThumb project={p} className="h-10 w-16 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium">{p.name}</p>
                          <p className="truncate text-xs text-fg-muted">
                            {p.source.fileName} · {formatDuration(p.source.duration)}
                          </p>
                        </div>
                      </Link>
                      <span className="hidden truncate text-[13px] text-fg-muted md:block">
                        {isAgency ? (client?.company ?? "—") : p.source.kind === "demo" ? "Demo footage" : "Upload"}
                      </span>
                      <span className="hidden text-[13px] tabular text-fg-muted md:block">
                        {p.clips.length}
                        {p.exports.length > 0 && <span className="text-fg-subtle"> · {p.exports.length} exp.</span>}
                      </span>
                      <span className="hidden md:block">
                        <ProjectStatusBadge project={p} />
                      </span>
                      <span className="hidden text-[13px] text-fg-muted md:block">{formatDate(p.createdAt)}</span>
                      <div className="relative z-10">
                        <Popover
                          trigger={(tp) => (
                            <Button {...tp} variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}>
                              <MoreHorizontal />
                            </Button>
                          )}
                        >
                          {(close) => (
                            <>
                              <MenuItem icon={<ExternalLink />} onClick={() => (close(), router.push(`/projects/${p.id}`))}>
                                Open
                              </MenuItem>
                              <MenuItem icon={<Pencil />} onClick={() => (close(), setRenaming(p))}>
                                Rename
                              </MenuItem>
                              <MenuItem icon={<Trash2 />} danger onClick={() => (close(), setDeleting(p))}>
                                Delete
                              </MenuItem>
                            </>
                          )}
                        </Popover>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <p className="mt-3 text-xs text-fg-subtle">{pluralize(projects.length, "project")}</p>
        </>
      )}

      <RenameProjectDialog project={renaming} onClose={() => setRenaming(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete project?"
        description={`“${deleting?.name}” and its ${pluralize(deleting?.clips.length ?? 0, "clip")} will be removed. This can't be undone.`}
        onConfirm={() => {
          if (!deleting) return;
          if (deleting.source.kind === "upload") storage.remove(deleting.source.storageKey).catch(() => {});
          db.deleteProject(deleting.id);
          toast("Project deleted");
        }}
      />
    </div>
  );
}

