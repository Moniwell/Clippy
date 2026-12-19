"use client";

import Link from "next/link";
import { useState } from "react";
import { Film, Search, Upload, Video } from "lucide-react";
import { useAppState, useWorkspace } from "@/lib/store/store";
import type { AspectRatio } from "@/lib/types";
import { formatBytes, formatDate, formatDuration, pluralize } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Input, Segmented } from "@/components/ui/form";
import { Badge, DemoBadge, EmptyState, PageHeader, Panel } from "@/components/ui/misc";
import { ProjectThumb } from "@/components/projects/shared";

export default function VideosPage() {
  const s = useAppState();
  const ws = useWorkspace();
  const [tab, setTab] = useState<"clips" | "sources">("clips");
  const [q, setQ] = useState("");
  const [aspect, setAspect] = useState<"all" | AspectRatio>("all");
  const projects = s.projects.filter((p) => p.workspaceId === ws.id);
  const clips = projects
    .flatMap((p) => p.clips.map((c) => ({ ...c, project: p, exported: p.exports.some((e) => e.clipId === c.id) })))
    .filter((c) => (aspect === "all" || c.aspect === aspect) && (!q || `${c.title} ${c.project.name}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const sources = projects
    .filter((p) => !q || `${p.name} ${p.source.fileName}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <PageHeader
        title="My Videos"
        description="Every clip you've made and the source videos behind them."
        actions={
          <ButtonLink href="/projects/new" variant="primary">
            <Upload />
            Upload video
          </ButtonLink>
        }
      />
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Segmented
          ariaLabel="View"
          value={tab}
          onChange={setTab}
          options={[
            { value: "clips", label: `Clips` },
            { value: "sources", label: `Source videos` },
          ]}
        />
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-8" aria-label="Search videos" />
        </div>
        {tab === "clips" && (
          <Segmented
            ariaLabel="Filter by format"
            className="sm:ml-auto"
            value={aspect}
            onChange={setAspect}
            options={[
              { value: "all", label: "All" },
              { value: "9:16", label: "9:16" },
              { value: "1:1", label: "1:1" },
              { value: "16:9", label: "16:9" },
            ]}
          />
        )}
      </div>

      {tab === "clips" ? (
        clips.length === 0 ? (
          <Panel>
            <EmptyState
              icon={Film}
              title={q || aspect !== "all" ? "No matching clips" : "No clips yet"}
              description={q || aspect !== "all" ? "Try a different search or format." : "Open a project and add clips to see them here."}
            />
          </Panel>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {clips.map((c) => (
                <Link key={c.id} href={`/projects/${c.project.id}?clip=${c.id}`} className="group">
                  <div className="relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-elevated">
                    {c.thumbnail && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.thumbnail} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    )}
                    <div className="absolute inset-x-0 top-0 flex justify-between p-2">
                      <span className="rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">{c.aspect}</span>
                      {c.exported && <Badge tone="success" className="bg-black/65">Exported</Badge>}
                    </div>
                    <span className="absolute right-2 bottom-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white tabular">{formatDuration(c.end - c.start)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[13px] leading-snug font-medium group-hover:text-fg">{c.title}</p>
                  <p className="mt-0.5 truncate text-xs text-fg-subtle">{c.project.name}</p>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-xs text-fg-subtle">{pluralize(clips.length, "clip")}</p>
          </>
        )
      ) : sources.length === 0 ? (
        <Panel>
          <EmptyState icon={Video} title="No source videos" description="Upload a video to get started." />
        </Panel>
      ) : (
        <Panel className="divide-y divide-line">
          {sources.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.02]">
              <ProjectThumb project={p} className="h-12 w-20 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{p.source.fileName}</p>
                <p className="truncate text-xs text-fg-muted">{p.name}</p>
              </div>
              <div className="hidden text-right text-xs text-fg-muted sm:block">
                <p className="tabular">{formatDuration(p.source.duration)} · {formatBytes(p.source.sizeBytes)}</p>
                <p className="text-fg-subtle">Added {formatDate(p.createdAt)}</p>
              </div>
              {p.source.kind === "demo" ? <DemoBadge>Sample</DemoBadge> : <Badge>Local</Badge>}
            </Link>
          ))}
        </Panel>
      )}
    </div>
  );
}
