"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Check, Mic, Trash2 } from "lucide-react";
import { db, getState, useAppState } from "@/lib/store/store";
import { setUI, useUI } from "@/lib/store/ui";
import { assistant, getEditorBridge, suggestedCommands } from "@/lib/services/assistant";
import type { AssistantAction, ChatMessage } from "@/lib/types";
import { cn, greeting } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/misc";
import { toast } from "@/components/ui/overlay";
import { VoiceMode } from "./voice-mode";

export function ChatView({ variant = "panel", onNavigate }: { variant?: "panel" | "page"; onNavigate?: () => void }) {
  const s = useAppState();
  const ui = useUI();
  const router = useRouter();
  const pathname = usePathname();
  const messages = s.chats[s.activeWorkspaceId] ?? [];
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inEditor = /^\/projects\/(?!new)[^/]+$/.test(pathname);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, thinking]);

  const ctx = () => ({ state: getState()!, pathname, editor: getEditorBridge() });

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    setInput("");
    db.appendChat({ role: "user", content: t });
    setThinking(true);
    try {
      const reply = await assistant.respond(t, ctx());
      db.appendChat({ role: "assistant", simulated: !assistant.isLive, ...reply });
    } catch {
      db.appendChat({ role: "assistant", simulated: !assistant.isLive, content: "Something went wrong on my side. Try that again?" });
    } finally {
      setThinking(false);
    }
  };

  // prompts handed over from elsewhere in the app (dashboard quick-ask etc.)
  useEffect(() => {
    if (!ui.assistantDraft) return;
    const draft = ui.assistantDraft;
    setUI({ assistantDraft: null });
    // a prompt handed over from elsewhere (external UI store) — sending it here is intentional
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft.autoSend) void send(draft.text);
    else {
      setInput(draft.text);
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.assistantDraft]);

  const runAction = async (a: AssistantAction) => {
    if (a.type === "navigate") {
      router.push(a.href);
      onNavigate?.();
      return;
    }
    setThinking(true);
    try {
      const reply = await assistant.runCommand(a.command, a.args, ctx());
      db.appendChat({ role: "assistant", simulated: !assistant.isLive, ...reply });
    } finally {
      setThinking(false);
    }
  };

  const suggestions = suggestedCommands(s, inEditor);
  const closeVoice = useCallback(() => setVoiceOpen(false), []);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b border-line px-4", variant === "panel" ? "h-14 pr-12" : "h-12")}>
        <div className="flex items-center gap-2">
          <LogoMark size={18} />
          <span className="text-[13px] font-medium">Clippy AI</span>
          {!assistant.isLive && <DemoBadge>Simulated</DemoBadge>}
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear conversation"
              title="Clear conversation"
              onClick={() => {
                db.clearChat();
                toast("Conversation cleared", { tone: "info" });
              }}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="scrollbar-thin flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
        <div className={cn("mx-auto flex flex-col gap-5", variant === "page" && "max-w-2xl")}>
          <AssistantBubble>
            <p>{greeting()}. Clippy is ready. What are we working on today?</p>
            {!assistant.isLive && (
              <p className="mt-2 text-xs leading-relaxed text-fg-subtle">
                No AI provider is connected, so I&apos;m running a simulated assistant. I&apos;ll tell you plainly what I actually changed.
              </p>
            )}
          </AssistantBubble>
          {messages.map((m) => (
            <Message key={m.id} m={m} onAction={runAction} />
          ))}
          {thinking && (
            <AssistantBubble>
              <span className="inline-flex gap-1 py-1" aria-label="Clippy is thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-pulse rounded-full bg-fg-muted" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </span>
            </AssistantBubble>
          )}
        </div>
      </div>

      <div className="border-t border-line p-3">
        <div className={cn("mx-auto", variant === "page" && "max-w-2xl")}>
          {messages.length < 3 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {suggestions.map((c) => (
                <button
                  key={c}
                  onClick={() => send(c)}
                  disabled={thinking}
                  className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-fg-muted transition-colors hover:border-white/20 hover:bg-hover hover:text-fg disabled:opacity-50"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-end gap-1.5 rounded-xl border border-line-strong bg-bg/60 p-1.5 transition-colors focus-within:border-accent/60"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder="Ask Clippy…"
              aria-label="Message Clippy"
              className="max-h-32 min-h-8 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13px] leading-5 text-fg placeholder:text-fg-subtle focus:outline-none"
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open voice chat"
              title="Voice chat (preview)"
              onClick={() => setVoiceOpen(true)}
            >
              <Mic />
            </Button>
            <Button type="submit" variant="primary" size="icon" aria-label="Send" disabled={!input.trim() || thinking}>
              <ArrowUp />
            </Button>
          </form>
        </div>
      </div>
      <VoiceMode
        open={voiceOpen}
        onClose={closeVoice}
        caption={[...messages].reverse().find((m) => m.role === "assistant")?.content ?? "Clippy is ready. What are we working on today?"}
      />
    </div>
  );
}

function AssistantBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 animate-rise">
      <span className="mt-0.5 shrink-0">
        <LogoMark size={22} />
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-fg">{children}</div>
    </div>
  );
}

function Message({ m, onAction }: { m: ChatMessage; onAction: (a: AssistantAction) => void }) {
  if (m.role === "user") {
    return (
      <div className="flex justify-end animate-rise">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-active px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap text-fg">{m.content}</div>
      </div>
    );
  }
  return (
    <AssistantBubble>
      <p className="whitespace-pre-wrap">{m.content}</p>
      {!!m.performed?.length && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {m.performed.map((p) => (
            <span key={p} className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
              <Check className="size-3" />
              {p}
            </span>
          ))}
        </div>
      )}
      {!!m.actions?.length && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {m.actions.map((a) => (
            <Button key={a.label} size="sm" variant="secondary" onClick={() => onAction(a)}>
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </AssistantBubble>
  );
}
