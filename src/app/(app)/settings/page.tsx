"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import type { AspectRatio, CaptionPosition, CaptionSize, CaptionStyle } from "@/lib/types";
import { CAPTION_STYLES } from "@/lib/captions";
import { currentPlan } from "@/lib/plans";
import { cn, isValidEmail } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Segmented, Select, Switch } from "@/components/ui/form";
import { Avatar, Badge, PageHeader, Panel } from "@/components/ui/misc";
import { ConfirmDialog, toast } from "@/components/ui/overlay";

type Tab = "profile" | "workspace" | "editing" | "plan";
const TABS: { id: Tab; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "workspace", label: "Workspace" },
  { id: "editing", label: "Editing & captions" },
  { id: "plan", label: "Subscription" },
];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("profile");
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
      <PageHeader title="Settings" description="Manage your profile, workspace and editing defaults." />
      <div className="flex flex-col gap-6 md:flex-row">
        <nav className="scrollbar-thin flex shrink-0 gap-1 overflow-x-auto md:w-48 md:flex-col" aria-label="Settings sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id}
              className={cn("h-8 shrink-0 rounded-md px-2.5 text-left text-[13px] transition-colors", tab === t.id ? "bg-active text-fg" : "text-fg-muted hover:bg-hover hover:text-fg")}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1">
          {tab === "profile" && <ProfileSettings />}
          {tab === "workspace" && <WorkspaceSettings />}
          {tab === "editing" && <EditingSettings />}
          {tab === "plan" && <PlanSettings />}
        </div>
      </div>
    </div>
  );
}

function Section({ title, description, children, footer }: { title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Panel className="animate-fade-in">
      <div className="px-5 pt-5">
        <h2 className="text-sm font-medium">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
      </div>
      <div className="flex flex-col gap-4 p-5">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
    </Panel>
  );
}

function ProfileSettings() {
  const s = useAppState();
  const [name, setName] = useState(s.profile.name);
  const [email, setEmail] = useState(s.profile.email);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = name !== s.profile.name || email !== s.profile.email;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Enter your name.";
    if (!isValidEmail(email)) errs.email = "Enter a valid email address.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    db.updateProfile({ name: name.trim(), email: email.trim() });
    toast("Profile saved");
  };
  return (
    <form onSubmit={save} noValidate>
      <Section
        title="Profile"
        description="How you appear to your team and clients."
        footer={
          <Button type="submit" variant="primary" disabled={!dirty}>
            Save changes
          </Button>
        }
      >
        <div className="flex items-center gap-3">
          <Avatar name={name || "?"} size={44} />
          <p className="text-xs text-fg-subtle">Your avatar uses your initials.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={errors.name}>
            {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Email" error={errors.email}>
            {(id, d, inv) => <Input id={id} type="email" aria-describedby={d} aria-invalid={inv} value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
        </div>
      </Section>
    </form>
  );
}

function WorkspaceSettings() {
  const ws = useWorkspace();
  const router = useRouter();
  const [name, setName] = useState(ws.name);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2) return setError("Workspace name must be at least 2 characters.");
          setError(null);
          db.renameWorkspace(ws.id, name.trim());
          toast("Workspace updated");
        }}
      >
        <Section
          title="Workspace"
          description="Settings for the workspace you're currently in."
          footer={
            <Button type="submit" variant="primary" disabled={name === ws.name}>
              Save changes
            </Button>
          }
        >
          <Field label="Workspace name" error={error}>
            {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <div>
            <p className="text-[13px] font-medium">Workspace type</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge tone="accent">{ws.type === "agency" ? "Agency" : "Creator"}</Badge>
              <span className="text-xs text-fg-subtle">To use the other type, create a new workspace from the switcher.</span>
            </div>
          </div>
        </Section>
      </form>
      <Panel className="border-danger/20">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium">Reset demo data</h2>
            <p className="mt-0.5 text-[13px] text-fg-muted">Clear every workspace stored in this browser and start onboarding again.</p>
          </div>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            Reset everything
          </Button>
        </div>
      </Panel>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset Clippy?"
        description="All workspaces, projects, clients and settings in this browser will be deleted."
        confirmLabel="Reset everything"
        onConfirm={() => {
          db.resetAll();
          router.replace("/onboarding");
        }}
      />
    </div>
  );
}

function EditingSettings() {
  const s = useAppState();
  const p = s.preferences;
  const set = (patch: Partial<typeof p>) => {
    db.updatePreferences(patch);
    toast("Preference saved", { tone: "info" });
  };
  return (
    <div className="flex flex-col gap-6">
      <Section title="Editing preferences" description="Defaults for new projects and clips. Saved automatically.">
        <Row label="Default aspect ratio" hint="Used when you create a project.">
          <Segmented<AspectRatio>
            ariaLabel="Default aspect ratio"
            value={p.defaultAspect}
            onChange={(v) => set({ defaultAspect: v })}
            options={[
              { value: "9:16", label: "9:16" },
              { value: "1:1", label: "1:1" },
              { value: "16:9", label: "16:9" },
            ]}
          />
        </Row>
        <Row label="Loop clip previews" hint="Replay the selected clip when it reaches its end.">
          <Switch checked={p.loopClips} onChange={(v) => set({ loopClips: v })} label="Loop clip previews" />
        </Row>
      </Section>
      <Section title="Caption preferences" description="Applied to new clips. Each clip can override them.">
        <Row label="Caption style">
          <div className="w-44">
            <Select value={p.captionStyle} onChange={(e) => set({ captionStyle: e.target.value as CaptionStyle })} aria-label="Caption style">
              {CAPTION_STYLES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} — {c.hint}
                </option>
              ))}
            </Select>
          </div>
        </Row>
        <Row label="Caption size">
          <Segmented<CaptionSize>
            ariaLabel="Caption size"
            value={p.captionSize}
            onChange={(v) => set({ captionSize: v })}
            options={[
              { value: "s", label: "S" },
              { value: "m", label: "M" },
              { value: "l", label: "L" },
              { value: "xl", label: "XL" },
            ]}
          />
        </Row>
        <Row label="Caption position">
          <Segmented<CaptionPosition>
            ariaLabel="Caption position"
            value={p.captionPosition}
            onChange={(v) => set({ captionPosition: v })}
            options={[
              { value: "bottom", label: "Lower third" },
              { value: "middle", label: "Middle" },
            ]}
          />
        </Row>
      </Section>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[13px] font-medium">{label}</p>
        {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function PlanSettings() {
  const s = useAppState();
  const ws = useWorkspace();
  const plan = currentPlan(s, ws.type);
  return (
    <Section title="Subscription plan" description={`Your ${ws.type === "agency" ? "Clippy Agency" : "Clippy Creator"} plan for ${ws.name}.`}>
      <div className="flex items-center justify-between rounded-lg border border-line p-4">
        <div>
          <p className="text-[15px] font-semibold">{plan.name}</p>
          <p className="text-[13px] text-fg-muted">{plan.price === 0 ? "Free" : `$${plan.price} / month`} · placeholder pricing</p>
        </div>
        <ButtonLink href="/subscription" variant="secondary">
          Change plan
        </ButtonLink>
      </div>
    </Section>
  );
}
