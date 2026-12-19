"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUp, FolderOpen, Sparkles } from "lucide-react";
import { useAppState } from "@/lib/store/store";
import { askClippy } from "@/lib/store/ui";
import { suggestedCommands } from "@/lib/services/assistant";
import type { Project } from "@/lib/types";
import { pluralize, timeAgo } from "@/lib/utils";
import { Panel, PanelHeader, EmptyState } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { ProjectStatusBadge, ProjectThumb } from "@/components/projects/shared";

export function QuickAsk() {
  const s = useAppState();
  const [text, setText] = useState("");
  const suggestions = suggestedCommands(s, false).slice(0, 3);
  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles className="size-4 text-accent" />
            Clippy AI
          </span>
        }
        description="Ask about your work or tell Clippy what to do."
      />
      <div className="px-5 pb-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            askClippy(text.trim());
            setText("");
          }}
          className="flex items-center gap-1.5 rounded-lg border border-line-strong bg-bg/60 p-1 pl-3 focus-within:border-accent/60"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What are we working on today?"
            aria-label="Ask Clippy"
            className="h-7 min-w-0 flex-1 bg-transparent text-[13px] placeholder:text-fg-subtle focus:outline-none"
          />
          <button type="submit" aria-label="Send" disabled={!text.trim()} className="flex size-7 items-center justify-center rounded-md bg-accent text-white disabled:opacity-40">
            <ArrowUp className="size-3.5" />
          </button>
        </form>
        <div className="mt-3 flex flex-col">
          {suggestions.map((c) => (
            <button key={c} onClick={() => askClippy(c)} className="-mx-2 rounded-md px-2 py-1.5 text-left text-[13px] text-fg-muted transition-colors hover:bg-hover hover:text-fg">
              {c}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function RecentProjects({ projects, showClient }: { projects: Project[]; showClient?: boolean }) {
  const s = useAppState();
  return (
    <Panel>
      <PanelHeader
        title="Recent projects"
        action={
          <ButtonLink href="/projects" variant="ghost" size="sm">
            View all
          </ButtonLink>
        }
      />
      {projects.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description="Upload a video to create your first project."
          action={
            <ButtonLink href="/projects/new" variant="primary">
              Upload video
            </ButtonLink>
          }
        />
      ) : (
        <ul className="px-2 pb-2">
          {projects.map((p) => {
            const client = showClient ? s.clients.find((c) => c.id === p.clientId) : undefined;
            return (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-hover">
                  <ProjectThumb project={p} className="h-10 w-16 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{p.name}</p>
                    <p className="truncate text-xs text-fg-muted">
                      {client ? `${client.company} · ` : ""}
                      {pluralize(p.clips.length, "clip")} · Updated {timeAgo(p.updatedAt)}
                    </p>
                  </div>
                  <ProjectStatusBadge project={p} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
