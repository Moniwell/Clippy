"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CircleHelp, CreditCard, Menu, RotateCcw, Settings, Sparkles } from "lucide-react";
import { useState } from "react";
import { db, useAppState } from "@/lib/store/store";
import { askClippy, setUI, useUI } from "@/lib/store/ui";
import { cn, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, Kbd } from "@/components/ui/misc";
import { ConfirmDialog, MenuItem, Popover } from "@/components/ui/overlay";
import { LogoMark } from "@/components/brand/logo";

const TITLES: [string, string][] = [
  ["/dashboard", "Overview"],
  ["/projects/new", "New project"],
  ["/projects/", "Clipping workspace"],
  ["/projects", "Projects"],
  ["/videos", "My Videos"],
  ["/assistant", "AI Assistant"],
  ["/clients", "Clients"],
  ["/team", "Team"],
  ["/jobs", "Production Jobs"],
  ["/approvals", "Approvals"],
  ["/settings", "Settings"],
  ["/subscription", "Subscription"],
  ["/help", "Help"],
];

export function Topbar() {
  const pathname = usePathname();
  const ui = useUI();
  const title = TITLES.find(([p]) => pathname === p || pathname.startsWith(p))?.[1] ?? "";
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-md sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setUI({ mobileNavOpen: true })}>
        <Menu />
      </Button>
      <Link href="/dashboard" className="lg:hidden" aria-label="Clippy home">
        <LogoMark size={20} />
      </Link>
      <div className="hidden min-w-0 text-[13px] font-medium text-fg sm:block">{title}</div>
      <div className="ml-auto flex items-center gap-1.5">
        <Button
          variant={ui.assistantOpen ? "secondary" : "ghost"}
          size="md"
          onClick={() => setUI({ assistantOpen: !ui.assistantOpen })}
          aria-pressed={ui.assistantOpen}
          className="gap-2"
        >
          <Sparkles className="text-accent" />
          <span className="hidden sm:inline">Ask Clippy</span>
          <span className="hidden items-center gap-0.5 md:inline-flex">
            <Kbd>⌘</Kbd>
            <Kbd>J</Kbd>
          </span>
        </Button>
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}

function Notifications() {
  const s = useAppState();
  const router = useRouter();
  const items = s.notifications.filter((n) => n.workspaceId === s.activeWorkspaceId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = items.filter((n) => !n.read).length;
  return (
    <Popover
      className="w-[340px] p-0"
      trigger={(p) => (
        <Button {...p} variant="ghost" size="icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative">
          <Bell />
          {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full border-2 border-bg bg-accent" />}
        </Button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
            <span className="text-[13px] font-medium">Notifications</span>
            {unread > 0 && (
              <button className="text-xs text-fg-muted hover:text-fg" onClick={() => db.markAllNotificationsRead()}>
                Mark all as read
              </button>
            )}
          </div>
          <div className="scrollbar-thin max-h-[360px] overflow-y-auto p-1">
            {items.length === 0 ? (
              <p className="px-3 py-8 text-center text-[13px] text-fg-muted">You&apos;re all caught up.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    db.markNotificationRead(n.id);
                    close();
                    if (n.href) router.push(n.href);
                  }}
                  className="flex w-full gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-hover"
                >
                  <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-[13px]", n.read ? "text-fg-muted" : "font-medium text-fg")}>{n.title}</span>
                      <span className="shrink-0 text-[11px] text-fg-subtle">{timeAgo(n.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-fg-muted">{n.body}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </Popover>
  );
}

function UserMenu() {
  const s = useAppState();
  const router = useRouter();
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <>
      <Popover
        className="w-60"
        trigger={(p) => (
          <button {...p} aria-label="Account menu" className="ml-1 rounded-full transition-opacity hover:opacity-85">
            <Avatar name={s.profile.name || "You"} size={28} />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-2.5 pt-2 pb-2.5">
              <p className="truncate text-[13px] font-medium">{s.profile.name}</p>
              <p className="truncate text-xs text-fg-muted">{s.profile.email}</p>
            </div>
            <div className="mb-1 h-px bg-line" />
            <MenuItem icon={<Settings />} onClick={() => (close(), router.push("/settings"))}>
              Settings
            </MenuItem>
            <MenuItem icon={<CreditCard />} onClick={() => (close(), router.push("/subscription"))}>
              Subscription
            </MenuItem>
            <MenuItem icon={<Sparkles />} onClick={() => (close(), askClippy())}>
              Ask Clippy
            </MenuItem>
            <MenuItem icon={<CircleHelp />} onClick={() => (close(), router.push("/help"))}>
              Help
            </MenuItem>
            <div className="my-1 h-px bg-line" />
            <MenuItem icon={<RotateCcw />} onClick={() => (close(), setConfirmReset(true))}>
              Reset demo
            </MenuItem>
          </>
        )}
      </Popover>
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset Clippy?"
        description="This clears all workspaces, projects and settings saved in this browser and returns you to onboarding. Uploaded videos stay in browser storage until you clear site data."
        confirmLabel="Reset everything"
        onConfirm={() => {
          db.resetAll();
          router.replace("/onboarding");
        }}
      />
    </>
  );
}
