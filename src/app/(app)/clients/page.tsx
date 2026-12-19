"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, Mail, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import type { Client } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { ConfirmDialog, Sheet, toast } from "@/components/ui/overlay";
import { AgencyOnly } from "@/components/agency/agency-only";
import { ClientDialog } from "@/components/agency/client-dialog";
import { JobStatusBadge, ProjectStatusBadge, ProjectThumb } from "@/components/projects/shared";

export default function ClientsPage() {
  return (
    <AgencyOnly feature="Clients">
      <Clients />
    </AgencyOnly>
  );
}

function Clients() {
  const s = useAppState();
  const ws = useWorkspace();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Client | "new" | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const clients = s.clients
    .filter((c) => c.workspaceId === ws.id)
    .filter((c) => !q || `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.company.localeCompare(b.company));
  const viewing = s.clients.find((c) => c.id === viewingId) ?? null;
  const stats = (id: string) => ({
    projects: s.projects.filter((p) => p.clientId === id).length,
    open: s.jobs.filter((j) => j.clientId === id && !["approved", "completed"].includes(j.status)).length,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Clients"
        description="The brands and creators you produce for."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus />
            Add client
          </Button>
        }
      />
      <div className="mb-4 sm:w-72">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="pl-8" aria-label="Search clients" />
        </div>
      </div>
      <Panel className="overflow-hidden">
        {clients.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={q ? "No matching clients" : "No clients yet"}
            description={q ? "Try a different search." : "Add your first client to start organising projects and jobs."}
            action={
              !q && (
                <Button variant="primary" onClick={() => setEditing("new")}>
                  <Plus />
                  Add client
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_100px_100px] gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-subtle md:grid">
              <span>Company</span>
              <span>Contact</span>
              <span>Projects</span>
              <span>Open jobs</span>
            </div>
            <ul className="divide-y divide-line">
              {clients.map((c) => {
                const st = stats(c.id);
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => setViewingId(c.id)}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.02] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_100px_100px]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md text-[13px] font-semibold text-white" style={{ background: c.brand.primaryColor }}>
                          {c.company[0]}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium">{c.company}</span>
                          <span className="block truncate text-xs text-fg-muted md:hidden">{c.name}</span>
                        </span>
                      </span>
                      <span className="hidden min-w-0 md:block">
                        <span className="block truncate text-[13px]">{c.name}</span>
                        <span className="block truncate text-xs text-fg-muted">{c.email}</span>
                      </span>
                      <span className="hidden text-[13px] text-fg-muted tabular md:block">{st.projects}</span>
                      <span className="text-[13px] text-fg-muted tabular">
                        <span className="md:hidden">{pluralize(st.open, "open job")}</span>
                        <span className="hidden md:inline">{st.open}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>

      <ClientDialog open={!!editing} client={editing === "new" ? undefined : (editing ?? undefined)} onClose={() => setEditing(null)} />

      <Sheet
        open={!!viewing}
        onClose={() => setViewingId(null)}
        title={viewing?.company}
        footer={
          viewing && (
            <>
              <Button variant="ghost" className="mr-auto text-fg-muted hover:text-danger" onClick={() => setDeleting(viewing)}>
                <Trash2 />
                Delete
              </Button>
              <Button onClick={() => setEditing(viewing)}>
                <Pencil />
                Edit client
              </Button>
            </>
          )
        }
      >
        {viewing && <ClientDetail client={viewing} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete client?"
        description={`${deleting?.company} and its production jobs will be removed. Projects are kept but unlinked.`}
        onConfirm={() => {
          if (!deleting) return;
          db.deleteClient(deleting.id);
          setViewingId(null);
          toast("Client deleted");
        }}
      />
    </div>
  );
}

function ClientDetail({ client }: { client: Client }) {
  const s = useAppState();
  const projects = s.projects.filter((p) => p.clientId === client.id);
  const jobs = s.jobs.filter((j) => j.clientId === client.id);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Avatar name={client.name} size={36} />
        <div className="min-w-0">
          <p className="text-[13px] font-medium">{client.name}</p>
          <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
            <Mail className="size-3" />
            {client.email}
          </a>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-fg-muted uppercase">Brand preferences</h3>
        <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line p-3 text-[13px]">
          <div>
            <dt className="text-xs text-fg-subtle">Brand colour</dt>
            <dd className="mt-1 flex items-center gap-2">
              <span className="size-3.5 rounded-sm ring-1 ring-white/10" style={{ background: client.brand.primaryColor }} />
              <span className="font-mono text-xs uppercase">{client.brand.primaryColor}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-subtle">Caption style</dt>
            <dd className="mt-1 capitalize">{client.brand.captionStyle}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-fg-subtle">Tone</dt>
            <dd className="mt-1">{client.brand.tone || "—"}</dd>
          </div>
          {client.brand.notes && (
            <div className="col-span-2">
              <dt className="text-xs text-fg-subtle">Notes</dt>
              <dd className="mt-1 leading-relaxed text-fg-muted">{client.brand.notes}</dd>
            </div>
          )}
        </dl>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-fg-muted uppercase">Projects ({projects.length})</h3>
        {projects.length === 0 ? (
          <p className="text-[13px] text-fg-muted">
            No projects yet.{" "}
            <Link href="/projects/new" className="text-accent hover:text-accent-hover">
              Upload a video
            </Link>
          </p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-hover">
                  <ProjectThumb project={p} className="h-8 w-12 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{p.name}</span>
                  <ProjectStatusBadge project={p} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-fg-muted uppercase">Jobs ({jobs.length})</h3>
        {jobs.length === 0 ? (
          <p className="text-[13px] text-fg-muted">No jobs yet.</p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {jobs.map((j) => (
              <li key={j.id}>
                <Link href={`/jobs?job=${j.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-hover">
                  <span className="min-w-0 flex-1 truncate text-[13px]">{j.name}</span>
                  <JobStatusBadge job={j} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
