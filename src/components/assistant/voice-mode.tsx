"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Mic, MicOff, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/misc";
import { ClippyOrb, ORB_LABEL_COLOR } from "./orb";
import { ORB_STATES, type OrbState } from "./orb-engine";

const STATE_LABEL: Record<OrbState, string> = {
  idle: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  muted: "Muted",
};

const STATE_HINT: Record<OrbState, string> = {
  idle: "Say “Hey Clippy” or tap the mic.",
  listening: "Go ahead, I’m listening.",
  thinking: "Working out what you asked.",
  speaking: "Interrupt any time by talking.",
  muted: "Your mic is off. Clippy can’t hear you.",
};

function useMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/**
 * Full-screen voice chat with Clippy's orb. Voice isn't connected in this prototype, so the
 * screen says so and offers a state picker to preview how the orb looks in each state.
 */
export function VoiceMode({ open, onClose, caption }: { open: boolean; onClose: () => void; caption?: string }) {
  const mounted = useMounted();
  const [picked, setPicked] = useState<Exclude<OrbState, "muted">>("listening");
  const [muted, setMuted] = useState(false);
  const endRef = useRef<HTMLButtonElement>(null);
  const state: OrbState = muted ? "muted" : picked;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => endRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Voice chat with Clippy" className="fixed inset-0 z-[60] flex flex-col bg-bg animate-fade-in">
      <header className="flex h-14 items-center justify-between gap-3 border-b border-line px-5">
        <span className="text-[13px] font-medium">Clippy voice</span>
        <DemoBadge>Simulated · voice not connected</DemoBadge>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
        <ClippyOrb state={state} size={220} />
        <div className="flex max-w-md flex-col items-center gap-2" aria-live="polite">
          <span className="text-xs font-medium" style={{ color: ORB_LABEL_COLOR.aurora }}>
            {STATE_LABEL[state]}
          </span>
          {caption && state === "speaking" ? (
            <p className="line-clamp-4 text-lg leading-snug text-fg [text-wrap:balance]">{caption}</p>
          ) : null}
          <p className="text-[13px] text-fg-subtle">{STATE_HINT[state]}</p>
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Preview state">
          <span className="mr-1 text-xs text-fg-subtle">Preview state</span>
          {ORB_STATES.map((s) => {
            const active = state === s;
            return (
              <button
                key={s}
                aria-pressed={active}
                onClick={() => {
                  if (s === "muted") setMuted(true);
                  else {
                    setMuted(false);
                    setPicked(s);
                  }
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                  active ? "border-white/20 bg-active text-fg" : "border-line-strong text-fg-muted hover:bg-hover hover:text-fg",
                )}
              >
                {STATE_LABEL[s]}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="lg"
            className="size-11 rounded-full p-0"
            aria-pressed={muted}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <MicOff /> : <Mic />}
          </Button>
          <button
            ref={endRef}
            onClick={onClose}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-danger px-5 text-sm font-medium text-white transition-colors hover:bg-danger/85 [&_svg]:size-4"
          >
            <X />
            End
          </button>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
