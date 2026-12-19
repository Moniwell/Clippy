"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useAppStateOrNull } from "@/lib/store/store";
import { setUI, useUI } from "@/lib/store/ui";
import { LoadingScreen } from "@/components/loading-screen";
import { ChatView } from "@/components/assistant/chat";
import { Button } from "@/components/ui/button";
import { MobileNav, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppStateOrNull();
  const router = useRouter();
  const ui = useUI();
  const pathname = usePathname();
  const showPanel = ui.assistantOpen && pathname !== "/assistant";

  useEffect(() => {
    if (state && !state.onboarded) router.replace("/onboarding");
  }, [state, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setUI({ assistantOpen: !ui.assistantOpen });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui.assistantOpen]);

  if (!state || !state.onboarded || !state.workspaces.length) return <LoadingScreen />;

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-[248px] shrink-0 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>
      {ui.mobileNavOpen && <MobileNav />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="scrollbar-thin flex-1 overflow-y-auto">{children}</main>
      </div>
      {showPanel && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 animate-fade-in min-[1600px]:hidden" onClick={() => setUI({ assistantOpen: false })} />
          <aside
            aria-label="Clippy AI assistant"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col border-l border-line bg-surface shadow-pop animate-slide-in-right min-[1600px]:static min-[1600px]:z-auto min-[1600px]:w-[380px] min-[1600px]:shadow-none"
          >
            <div className="relative flex min-h-0 flex-1 flex-col">
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-3.5 right-3 z-10"
                aria-label="Close assistant"
                onClick={() => setUI({ assistantOpen: false })}
              >
                <X />
              </Button>
              <ChatView onNavigate={() => window.innerWidth < 1600 && setUI({ assistantOpen: false })} />
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
