"use client";

import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { INTEGRATIONS, type IntegrationState } from "@/lib/services/integrations";
import { askClippy } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Kbd, PageHeader, Panel, PanelHeader } from "@/components/ui/misc";

const FAQ = [
  {
    q: "How do I turn a long video into clips?",
    a: "Create a project and upload your video. In the clipping workspace, add clips at the playhead or load suggestions, drag the handles on the timeline to trim, add captions, then export.",
  },
  {
    q: "Is the AI actually analysing my videos?",
    a: "Not yet. AI analysis and transcription aren't connected in this prototype. Sample projects include hand-written example suggestions labelled “Demo”, and for your own uploads Clippy can add evenly spaced placeholder clips for you to trim.",
  },
  {
    q: "Where are my uploads stored?",
    a: "In this browser, using IndexedDB. Nothing is uploaded to a server. Clearing site data removes them — you can re-link the file from the project afterwards.",
  },
  {
    q: "What format do exports use?",
    a: "Clips render in your browser in real time, with captions burned in. Chrome and Safari typically produce MP4; Firefox produces WebM. Keep the tab open while exporting.",
  },
  {
    q: "How do client approvals work?",
    a: "In an agency workspace, send a job for client review. It appears under Approvals, where you can record the client's decision or copy a review link. Review links only open in this browser until a backend is connected.",
  },
  {
    q: "What can the Clippy assistant do?",
    a: "It runs in simulated mode: it understands a fixed set of commands (resize captions, shorten a clip, list projects, show approvals…) and tells you exactly what it changed. Connecting a language model unlocks open-ended requests.",
  },
];

const STATE: Record<IntegrationState, { label: string; tone: "success" | "warning" | "info" | "neutral" }> = {
  connected: { label: "Connected", tone: "success" },
  demo: { label: "Demo mode", tone: "warning" },
  local: { label: "In browser", tone: "info" },
  not_connected: { label: "Not connected", tone: "neutral" },
};

const SHORTCUTS: [string[], string][] = [
  [["⌘", "J"], "Open or close Clippy AI"],
  [["Space"], "Play or pause (workspace)"],
  [["I"], "Set clip start at playhead"],
  [["O"], "Set clip end at playhead"],
  [["⌘", "S"], "Save clip changes"],
  [["←", "→"], "Nudge selected handle by 0.5s"],
];

export default function HelpPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Help"
        description="Answers, shortcuts and what's connected."
        actions={
          <Button onClick={() => askClippy("What can you do?")}>
            <Sparkles className="text-accent" />
            Ask Clippy
          </Button>
        }
      />
      <div className="flex flex-col gap-6">
        <Panel>
          <PanelHeader title="Frequently asked questions" />
          <ul className="divide-y divide-line border-t border-line">
            {FAQ.map((f, i) => (
              <li key={f.q}>
                <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-[13px] font-medium hover:bg-white/[0.02]">
                  {f.q}
                  <ChevronDown className={cn("size-4 shrink-0 text-fg-subtle transition-transform", open === i && "rotate-180")} />
                </button>
                {open === i && <p className="animate-fade-in px-5 pb-4 text-[13px] leading-relaxed text-fg-muted">{f.a}</p>}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <PanelHeader title="Keyboard shortcuts" />
          <ul className="grid gap-x-8 gap-y-3 px-5 pb-5 sm:grid-cols-2">
            {SHORTCUTS.map(([keys, label]) => (
              <li key={label} className="flex items-center justify-between gap-4 text-[13px] text-fg-muted">
                {label}
                <span className="flex gap-1">
                  {keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <div id="integrations" className="scroll-mt-20" />
          <PanelHeader title="Integrations" description="What this prototype runs on today, and what's needed to connect the real service." />
          <ul className="divide-y divide-line border-t border-line">
            {INTEGRATIONS.map((i) => (
              <li key={i.id} className="px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[13px] font-medium">{i.name}</p>
                  <Badge tone={STATE[i.state].tone} dot>
                    {STATE[i.state].label}
                  </Badge>
                </div>
                <p className="mt-1 text-[13px] text-fg-muted">{i.description}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-fg-subtle">
                  <span className="text-fg-muted">To connect:</span> {i.howToConnect}
                </p>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="flex justify-center">
          <ButtonLink href="/dashboard" variant="ghost">
            Back to overview
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
