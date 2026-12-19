"use client";

import Link from "next/link";
import { Film, Play, Upload } from "lucide-react";
import { useAppState, useWorkspace } from "@/lib/store/store";
import { currentPlan, monthlyUsage } from "@/lib/plans";
import { formatDuration, greeting } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, PanelHeader, Progress } from "@/components/ui/misc";
import { QuickAsk, RecentProjects } from "./common";

export function CreatorDashboard() {
  const s = useAppState();
  const ws = useWorkspace();
  const projects = s.projects.filter((p) => p.workspaceId === ws.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const clips = projects
    .flatMap((p) => p.clips.map((c) => ({ ...c, project: p })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  const firstName = s.profile.name.split(" ")[0];
  const sample = projects.find((p) => p.source.kind === "demo" && p.clips.length);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={`Here's what's happening in ${ws.name}.`}
        actions={
          <ButtonLink href="/projects/new" variant="primary">
            <Upload />
            Upload video
          </ButtonLink>
        }
      />

      <Panel className="relative mb-6 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(520px 220px at 85% 0%, rgb(124 127 245 / 0.13), transparent 70%)" }}
        />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-md">
            <h2 className="text-lg font-semibold tracking-tight">Ready to create something?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Upload a podcast, stream or long video. Pick the moments worth sharing, add captions, and export clips ready for Shorts, Reels and TikTok.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href="/projects/new" variant="primary" size="lg">
                <Upload />
                Upload your video
              </ButtonLink>
              {sample && (
                <ButtonLink href={`/projects/${sample.id}`} variant="secondary" size="lg">
                  <Play />
                  Open sample project
                </ButtonLink>
              )}
            </div>
          </div>
          <TimelineIllustration />
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <RecentProjects projects={projects.slice(0, 4)} />
          <Panel>
            <PanelHeader
              title="Recently generated clips"
              action={
                <Link href="/videos" className="text-[13px] text-fg-muted hover:text-fg">
                  View all
                </Link>
              }
            />
            {clips.length === 0 ? (
              <EmptyState icon={Film} title="No clips yet" description="Clips you create in a project will show up here." />
            ) : (
              <div className="grid grid-cols-3 gap-3 px-5 pb-5 sm:grid-cols-6">
                {clips.map((c) => (
                  <Link key={c.id} href={`/projects/${c.project.id}?clip=${c.id}`} className="group">
                    <div className="relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-elevated">
                      {c.thumbnail && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.thumbnail} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      )}
                      <span className="absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1 text-[10px] tabular text-white">{formatDuration(c.end - c.start)}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-fg-muted group-hover:text-fg">{c.title}</p>
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <UsagePanel />
          <QuickAsk />
        </div>
      </div>
    </div>
  );
}

function UsagePanel() {
  const s = useAppState();
  const plan = currentPlan(s, "creator");
  const usage = monthlyUsage(s);
  const rows = [
    { label: "Upload minutes", used: usage.minutes, limit: plan.minutes, fmt: (n: number) => `${Math.round(n)}` },
    { label: "Exports", used: usage.exports, limit: plan.exports, fmt: (n: number) => `${n}` },
  ];
  return (
    <Panel>
      <PanelHeader
        title="Monthly usage"
        description={`${plan.name} plan`}
        action={
          <ButtonLink href="/subscription" variant="ghost" size="sm">
            Manage
          </ButtonLink>
        }
      />
      <div className="flex flex-col gap-4 px-5 pb-5">
        {rows.map((r) => {
          const pct = r.limit ? r.used / r.limit : 0;
          return (
            <div key={r.label}>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                <span className="text-fg-muted">{r.label}</span>
                <span className="tabular text-fg">
                  {r.fmt(r.used)} <span className="text-fg-subtle">/ {r.limit ?? "∞"}</span>
                </span>
              </div>
              <Progress value={r.limit ? pct : 0.04} tone={pct > 0.85 ? "warning" : "accent"} />
            </div>
          );
        })}
        <p className="text-xs text-fg-subtle">{usage.clips} clips created this month. Resets on the 1st.</p>
      </div>
    </Panel>
  );
}

function TimelineIllustration() {
  const segs = [
    [6, 14],
    [22, 34],
    [41, 49],
    [58, 70],
    [78, 88],
  ];
  return (
    <div aria-hidden className="hidden w-full max-w-[300px] shrink-0 md:block">
      <div className="rounded-lg border border-line-strong bg-bg/70 p-3 shadow-soft">
        <div className="mb-2 flex items-center justify-between text-[10px] text-fg-subtle">
          <span>episode-42.mp4</span>
          <span className="tabular">58:12</span>
        </div>
        <div className="relative h-8 rounded bg-white/[0.04]">
          <div className="absolute inset-0 flex items-center gap-[2px] px-1 opacity-50">
            {Array.from({ length: 60 }, (_, i) => (
              <span key={i} className="w-full rounded-full bg-white/25" style={{ height: `${20 + ((i * 37) % 70)}%` }} />
            ))}
          </div>
          {segs.map(([a, b], i) => (
            <span
              key={i}
              className="absolute inset-y-0 rounded border border-accent/70 bg-accent/25"
              style={{ left: `${a}%`, width: `${b - a}%`, opacity: i === 1 ? 1 : 0.65 }}
            />
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex aspect-[9/16] w-12 items-end rounded border border-line bg-white/[0.03] p-1">
              <span className="h-1 w-full rounded-full bg-white/30" />
            </div>
          ))}
          <div className="flex flex-1 flex-col justify-center gap-1.5 pl-1">
            <span className="h-1.5 w-3/4 rounded-full bg-white/15" />
            <span className="h-1.5 w-1/2 rounded-full bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
