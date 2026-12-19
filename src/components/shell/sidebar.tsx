"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Briefcase,
  Building2,
  Check,
  ChevronsUpDown,
  CircleHelp,
  CreditCard,
  Film,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  Plus,
  Settings,
  Sparkles,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { activeWorkspace, db, useAppState } from "@/lib/store/store";
import { setUI } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { Dialog, MenuItem, Popover, toast } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import type { WorkspaceType } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors",
        active ? "bg-active text-fg" : "text-fg-muted hover:bg-hover hover:text-fg",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-fg" : "text-fg-subtle group-hover:text-fg-muted")} />
      <span className="truncate">{item.label}</span>
      {!!item.badge && <span className="ml-auto rounded bg-white/[0.08] px-1.5 text-[11px] tabular text-fg-muted">{item.badge}</span>}
    </Link>
  );
}

function Section({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      {label && <div className="px-2 pt-4 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{label}</div>}
      {children}
    </div>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const s = useAppState();
  const ws = activeWorkspace(s)!;
  const isAgency = ws.type === "agency";
  const awaiting = s.jobs.filter((j) => j.workspaceId === ws.id && j.status === "client_review").length;
  const activeJobs = s.jobs.filter((j) => j.workspaceId === ws.id && !["approved", "completed"].includes(j.status)).length;

  const general: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: LayoutGrid },
    { href: "/projects", label: "Projects", icon: FolderKanban },
    { href: "/videos", label: "My Videos", icon: Film },
    { href: "/assistant", label: "AI Assistant", icon: Sparkles },
  ];
  const agency: NavItem[] = [
    { href: "/clients", label: "Clients", icon: Building2 },
    { href: "/team", label: "Team", icon: Users },
    { href: "/jobs", label: "Production Jobs", icon: ListChecks, badge: activeJobs },
    { href: "/approvals", label: "Approvals", icon: Check, badge: awaiting },
  ];
  const bottom: NavItem[] = [
    { href: "/settings", label: "Settings", icon: Settings },
    { href: "/subscription", label: "Subscription", icon: CreditCard },
    { href: "/help", label: "Help", icon: CircleHelp },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <Link href="/dashboard" onClick={onNavigate} aria-label="Clippy home">
          <Logo />
        </Link>
      </div>
      <div className="px-3">
        <WorkspaceSwitcher />
      </div>
      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-3" aria-label="Main">
        <Section label="General">
          {general.map((i) => (
            <NavLink key={i.href} item={i} onNavigate={onNavigate} />
          ))}
        </Section>
        {isAgency ? (
          <Section label="Agency">
            {agency.map((i) => (
              <NavLink key={i.href} item={i} onNavigate={onNavigate} />
            ))}
          </Section>
        ) : (
          <div className="mx-0.5 mt-5 rounded-lg border border-line bg-white/[0.02] p-3">
            <p className="text-[12px] font-medium text-fg">Working with clients?</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-fg-muted">Agency workspaces add clients, editors, jobs and approvals.</p>
            <Link href="/clients" onClick={onNavigate} className="mt-2 inline-block text-[12px] font-medium text-accent hover:text-accent-hover">
              See agency tools →
            </Link>
          </div>
        )}
      </nav>
      <div className="border-t border-line px-3 py-3">
        {bottom.map((i) => (
          <NavLink key={i.href} item={i} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}

export function WorkspaceSwitcher() {
  const s = useAppState();
  const ws = activeWorkspace(s)!;
  const router = useRouter();
  const [creating, setCreating] = useState<WorkspaceType | null>(null);
  return (
    <>
      <Popover
        align="start"
        className="w-[232px]"
        trigger={(p) => (
          <button
            {...p}
            aria-label="Switch workspace"
            className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-line bg-white/[0.02] px-2 text-left transition-colors hover:bg-hover"
          >
            <WorkspaceIcon type={ws.type} name={ws.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-tight">{ws.name}</span>
              <span className="block text-[11px] leading-tight text-fg-subtle">{ws.type === "agency" ? "Agency" : "Creator"} workspace</span>
            </span>
            <ChevronsUpDown className="size-3.5 text-fg-subtle" />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-2 pt-1.5 pb-1 text-[11px] font-medium text-fg-subtle">Workspaces</div>
            {s.workspaces.map((w) => (
              <MenuItem
                key={w.id}
                onClick={() => {
                  close();
                  if (w.id !== ws.id) {
                    db.switchWorkspace(w.id);
                    router.push("/dashboard");
                    toast(`Switched to ${w.name}`, { tone: "info" });
                  }
                }}
              >
                <WorkspaceIcon type={w.type} name={w.name} small />
                <span className="flex-1 truncate">{w.name}</span>
                {w.id === ws.id && <Check className="size-3.5 text-accent" />}
              </MenuItem>
            ))}
            <div className="my-1 h-px bg-line" />
            <MenuItem icon={<Plus />} onClick={() => (close(), setCreating("creator"))}>
              New creator workspace
            </MenuItem>
            <MenuItem icon={<Plus />} onClick={() => (close(), setCreating("agency"))}>
              New agency workspace
            </MenuItem>
          </>
        )}
      </Popover>
      <NewWorkspaceDialog type={creating} onClose={() => setCreating(null)} />
    </>
  );
}

export function NewWorkspaceDialog({ type, onClose, redirectTo = "/dashboard" }: { type: WorkspaceType | null; onClose: () => void; redirectTo?: string | null }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return;
    if (name.trim().length < 2) return setError("Give your workspace a name of at least 2 characters.");
    db.addWorkspace(name.trim(), type);
    toast("Workspace created", { description: "We've added sample data so you can explore straight away." });
    setName("");
    setError(null);
    onClose();
    if (redirectTo) router.push(redirectTo);
  };
  return (
    <Dialog
      open={!!type}
      onClose={onClose}
      size="sm"
      title={type === "agency" ? "New agency workspace" : "New creator workspace"}
      description={
        type === "agency" ? "Manage clients, editors, production jobs and approvals." : "Upload videos and turn them into clips for your own channels."
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Workspace name" error={error}>
          {(id, d, inv) => (
            <Input
              id={id}
              aria-describedby={d}
              aria-invalid={inv}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "agency" ? "e.g. Northlight Media" : "e.g. My channel"}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Create workspace
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function WorkspaceIcon({ type, name, small }: { type: WorkspaceType; name: string; small?: boolean }) {
  const Icon = type === "agency" ? Briefcase : User;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md border border-line-strong bg-elevated text-fg-muted",
        small ? "size-5" : "size-6",
      )}
      title={name}
    >
      <Icon className={small ? "size-3" : "size-3.5"} />
    </span>
  );
}

export function MobileNav() {
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setUI({ mobileNavOpen: false })} />
      <aside className="absolute inset-y-0 left-0 w-[264px] border-r border-line bg-surface animate-slide-in-left">
        <Sidebar onNavigate={() => setUI({ mobileNavOpen: false })} />
      </aside>
    </div>
  );
}
