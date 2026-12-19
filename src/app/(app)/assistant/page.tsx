"use client";

import { useEffect } from "react";
import { ChatView } from "@/components/assistant/chat";
import { setUI } from "@/lib/store/ui";

export default function AssistantPage() {
  // the full-page view replaces the side panel
  useEffect(() => setUI({ assistantOpen: false }), []);
  return (
    <div className="h-full">
      <ChatView variant="page" />
    </div>
  );
}
