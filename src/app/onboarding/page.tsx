"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Briefcase, Check, Clapperboard } from "lucide-react";
import { db, useAppStateOrNull } from "@/lib/store/store";
import type { WorkspaceType } from "@/lib/types";
import { cn, isValidEmail } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { LoadingScreen } from "@/components/loading-screen";

const OPTIONS: { type: WorkspaceType; title: string; subtitle: string; icon: typeof Clapperboard; points: string[] }[] = [
  {
    type: "creator",
    title: "Creator",
    subtitle: "I create content for myself.",
    icon: Clapperboard,
    points: ["Upload long-form videos", "Find and edit clips", "Captions and export"],
  },
  {
    type: "agency",
    title: "Agency",
    subtitle: "I manage clients and editors.",
    icon: Briefcase,
    points: ["Everything in Creator", "Clients, team and jobs", "Client review and approvals"],
  },
];

export default function OnboardingPage() {
  const state = useAppStateOrNull();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [type, setType] = useState<WorkspaceType | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (state?.onboarded && !submitting) router.replace("/dashboard");
  }, [state, router, submitting]);

  if (!state || (state.onboarded && !submitting)) return <LoadingScreen />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Please enter your name.";
    if (!isValidEmail(email)) errs.email = "Enter a valid email address.";
    if (workspace.trim().length < 2) errs.workspace = "Give your workspace a name.";
    setErrors(errs);
    if (Object.keys(errs).length || !type) return;
    setSubmitting(true);
    db.completeOnboarding({ type, name: name.trim(), email: email.trim(), workspaceName: workspace.trim() });
    router.replace("/dashboard");
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
        style={{ background: "radial-gradient(600px 260px at 50% 0%, rgb(124 127 245 / 0.14), transparent 70%)" }}
      />
      <header className="relative flex h-16 items-center px-6">
        <Logo />
      </header>
      <main className="relative flex flex-1 items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="w-full max-w-[560px]">
          <div className="mb-8 flex items-center gap-2 text-xs text-fg-subtle">
            <span className={cn(step === 1 && "text-fg")}>1. Account type</span>
            <span className="h-px w-6 bg-line-strong" />
            <span className={cn(step === 2 && "text-fg")}>2. Your workspace</span>
          </div>

          {step === 1 ? (
            <div className="animate-rise">
              <h1 className="text-2xl font-semibold tracking-tight">Welcome to Clippy</h1>
              <p className="mt-2 text-sm text-fg-muted">How will you be using Clippy? You can add another workspace type later.</p>
              <div role="radiogroup" aria-label="Account type" className="mt-8 grid gap-3 sm:grid-cols-2">
                {OPTIONS.map((o) => {
                  const selected = type === o.type;
                  const Icon = o.icon;
                  return (
                    <button
                      key={o.type}
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setType(o.type)}
                      onDoubleClick={() => (setType(o.type), setStep(2))}
                      className={cn(
                        "group relative rounded-xl border p-5 text-left transition-all",
                        selected ? "border-accent/70 bg-accent-soft ring-1 ring-accent/40" : "border-line-strong bg-surface hover:border-white/20 hover:bg-elevated",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-4 right-4 flex size-5 items-center justify-center rounded-full border transition-colors",
                          selected ? "border-accent bg-accent text-white" : "border-line-strong",
                        )}
                      >
                        {selected && <Check className="size-3" />}
                      </span>
                      <span className="flex size-9 items-center justify-center rounded-lg border border-line-strong bg-elevated">
                        <Icon className="size-[18px] text-fg" />
                      </span>
                      <span className="mt-4 block text-[15px] font-semibold">{o.title}</span>
                      <span className="mt-0.5 block text-[13px] text-fg-muted">{o.subtitle}</span>
                      <ul className="mt-4 flex flex-col gap-1.5">
                        {o.points.map((p) => (
                          <li key={p} className="flex items-center gap-2 text-xs text-fg-muted">
                            <Check className="size-3 text-fg-subtle" />
                            {p}
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
              <div className="mt-8 flex justify-end">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!type}
                  onClick={() => setStep(2)}
                >
                  Continue
                  <ArrowRight />
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="animate-rise" noValidate>
              <h1 className="text-2xl font-semibold tracking-tight">Set up your workspace</h1>
              <p className="mt-2 text-sm text-fg-muted">
                {type === "agency" ? "Your agency workspace is where clients, editors and jobs live." : "Your workspace holds your projects and clips."}
              </p>
              <div className="mt-8 flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
                <Field label="Your name" error={errors.name}>
                  {(id, d, inv) => (
                    <Input id={id} aria-describedby={d} aria-invalid={inv} value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" autoComplete="name" />
                  )}
                </Field>
                <Field label="Email" error={errors.email}>
                  {(id, d, inv) => (
                    <Input id={id} type="email" aria-describedby={d} aria-invalid={inv} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@example.com" autoComplete="email" />
                  )}
                </Field>
                <Field label={type === "agency" ? "Agency name" : "Workspace name"} error={errors.workspace} hint="You can change this later in Settings.">
                  {(id, d, inv) => (
                    <Input
                      id={id}
                      aria-describedby={d}
                      aria-invalid={inv}
                      value={workspace}
                      onChange={(e) => setWorkspace(e.target.value)}
                      placeholder={type === "agency" ? "Northlight Media" : "Alex's channel"}
                    />
                  )}
                </Field>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
                This prototype stores everything in your browser — no account is created on a server. We&apos;ll add sample{" "}
                {type === "agency" ? "clients, jobs and projects" : "projects"} so you can explore right away.
              </p>
              <div className="mt-8 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft />
                  Back
                </Button>
                <Button type="submit" variant="primary" size="lg" loading={submitting}>
                  Open Clippy
                  <ArrowRight />
                </Button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
