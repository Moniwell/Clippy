"use client";

import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import type { MemberRole, MemberStatus, TeamMember } from "@/lib/types";
import { cn, isValidEmail } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { ConfirmDialog, Dialog, MenuItem, Popover, toast } from "@/components/ui/overlay";
import { AgencyOnly } from "@/components/agency/agency-only";

const STATUS: Record<MemberStatus, { label: string; dot: string }> = {
  available: { label: "Available", dot: "bg-success" },
  busy: { label: "Busy", dot: "bg-warning" },
  away: { label: "Away", dot: "bg-fg-subtle" },
};

export default function TeamPage() {
  return (
    <AgencyOnly feature="Team">
      <Team />
    </AgencyOnly>
  );
}

function Team() {
  const s = useAppState();
  const ws = useWorkspace();
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const team = s.team.filter((m) => m.workspaceId === ws.id);
  const openJobs = (id: string) => s.jobs.filter((j) => j.assigneeId === id && !["approved", "completed"].includes(j.status));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Team"
        description={`${team.length} people in ${ws.name}`}
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <UserPlus />
            Add member
          </Button>
        }
      />
      <Panel className="overflow-hidden">
        {team.length === 0 ? (
          <EmptyState icon={Users} title="No team members" description="Add editors and producers to assign them jobs." />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.2fr)_110px_minmax(0,1.4fr)_130px_40px] gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-subtle md:grid">
              <span>Member</span>
              <span>Role</span>
              <span>Assigned projects</span>
              <span>Status</span>
              <span />
            </div>
            <ul className="divide-y divide-line">
              {team.map((m) => {
                const jobs = openJobs(m.id);
                return (
                  <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 md:gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1.2fr)_110px_minmax(0,1.4fr)_130px_40px]">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={m.name} size={30} />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">{m.name}</p>
                        <p className="truncate text-xs text-fg-muted">{m.email}</p>
                      </div>
                    </div>
                    <span className="hidden text-[13px] text-fg-muted md:block">{m.role}</span>
                    <div className="col-span-3 min-w-0 md:col-span-1">
                      {jobs.length === 0 ? (
                        <span className="text-xs text-fg-subtle">No open jobs</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {jobs.slice(0, 3).map((j) => (
                            <Link key={j.id} href={`/jobs?job=${j.id}`} className="max-w-[180px] truncate rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 text-[11px] text-fg-muted hover:text-fg">
                              {j.name}
                            </Link>
                          ))}
                          {jobs.length > 3 && <span className="text-[11px] text-fg-subtle">+{jobs.length - 3}</span>}
                        </div>
                      )}
                    </div>
                    <div className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto">
                      <div className="relative">
                        <span className={cn("pointer-events-none absolute top-1/2 left-2.5 z-10 size-1.5 -translate-y-1/2 rounded-full", STATUS[m.status].dot)} />
                        <Select
                          aria-label={`Status for ${m.name}`}
                          className="h-7 pl-6 text-xs"
                          value={m.status}
                          onChange={(e) => {
                            db.saveMember({ ...m, status: e.target.value as MemberStatus });
                            toast(`${m.name} is now ${STATUS[e.target.value as MemberStatus].label.toLowerCase()}`, { tone: "info" });
                          }}
                        >
                          {Object.entries(STATUS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="col-start-3 row-start-1 md:col-start-auto md:row-start-auto">
                      <Popover
                        trigger={(p) => (
                          <Button {...p} variant="ghost" size="icon-sm" aria-label={`Actions for ${m.name}`}>
                            <MoreHorizontal />
                          </Button>
                        )}
                      >
                        {(close) => (
                          <>
                            <MenuItem icon={<Pencil />} onClick={() => (close(), setEditing(m))}>
                              Edit
                            </MenuItem>
                            {m.role !== "Owner" && (
                              <MenuItem icon={<Trash2 />} danger onClick={() => (close(), setRemoving(m))}>
                                Remove
                              </MenuItem>
                            )}
                          </>
                        )}
                      </Popover>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>
      <p className="mt-3 text-xs text-fg-subtle">Invitations aren&apos;t emailed in the prototype — members are added to this workspace directly.</p>

      <MemberDialog member={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove team member?"
        description={`${removing?.name} will be removed and their jobs unassigned.`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (!removing) return;
          db.removeMember(removing.id);
          toast(`${removing.name} removed`);
        }}
      />
    </div>
  );
}

function MemberDialog({ member, onClose }: { member: TeamMember | "new" | null; onClose: () => void }) {
  if (!member) return null;
  return <MemberInner key={member === "new" ? "new" : member.id} member={member === "new" ? undefined : member} onClose={onClose} />;
}

function MemberInner({ member, onClose }: { member?: TeamMember; onClose: () => void }) {
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [role, setRole] = useState<MemberRole>(member?.role ?? "Editor");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Enter their name.";
    if (!isValidEmail(email)) errs.email = "Enter a valid email address.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    db.saveMember({ id: member?.id, name: name.trim(), email: email.trim(), role, status: member?.status ?? "available" });
    toast(member ? "Member updated" : `${name.trim()} added to the team`);
    onClose();
  };
  return (
    <Dialog open onClose={onClose} size="sm" title={member ? "Edit member" : "Add team member"}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name}>
          {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={name} onChange={(e) => setName(e.target.value)} placeholder="Jamie Lee" />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(id, d, inv) => <Input id={id} type="email" aria-describedby={d} aria-invalid={inv} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jamie@agency.com" />}
        </Field>
        <Field label="Role">
          {(id) => (
            <Select id={id} value={role} onChange={(e) => setRole(e.target.value as MemberRole)} disabled={member?.role === "Owner"}>
              {member?.role === "Owner" && <option value="Owner">Owner</option>}
              <option value="Editor">Editor</option>
              <option value="Producer">Producer</option>
              <option value="Reviewer">Reviewer</option>
            </Select>
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {member ? "Save" : "Add member"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
