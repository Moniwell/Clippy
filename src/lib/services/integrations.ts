/**
 * Single source of truth for what is actually connected. The UI reads this to label demo
 * features honestly. Flip these on as real services are wired up.
 */
export type IntegrationState = "connected" | "demo" | "local" | "not_connected";

export interface Integration {
  id: string;
  name: string;
  state: IntegrationState;
  description: string;
  howToConnect: string;
}

const supabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const INTEGRATIONS: Integration[] = [
  {
    id: "assistant",
    name: "Clippy AI assistant",
    state: "demo",
    description: "Simulated. Understands a fixed set of commands and only acts on your local data.",
    howToConnect:
      "Implement AssistantProvider in src/lib/services/assistant.ts with an LLM API (server route + API key) and map tool calls to the existing actions.",
  },
  {
    id: "analysis",
    name: "AI clip detection",
    state: "demo",
    description: "Sample suggestions for demo footage, evenly spaced placeholders for your uploads.",
    howToConnect: "Implement ClipAnalysisService in src/lib/services/analysis.ts — transcript in, scored moments out.",
  },
  {
    id: "transcription",
    name: "Transcription",
    state: "not_connected",
    description: "Captions are typed by you and paced evenly across each clip.",
    howToConnect: "Add a speech-to-text provider (e.g. Whisper, Deepgram, AssemblyAI) and store word-level timestamps.",
  },
  {
    id: "render",
    name: "Video rendering",
    state: "local",
    description: "Clips render in your browser in real time (MP4 or WebM, depending on browser).",
    howToConnect: "Implement RenderService in src/lib/services/render.ts with an FFmpeg worker for faster, server-side MP4 output.",
  },
  {
    id: "storage",
    name: "Video storage",
    state: "local",
    description: "Uploads are stored in this browser (IndexedDB). They are not uploaded anywhere.",
    howToConnect: "Implement StorageService in src/lib/services/storage.ts with Supabase Storage or S3 multipart uploads.",
  },
  {
    id: "database",
    name: "Accounts & database",
    state: supabaseConfigured ? "connected" : "local",
    description: supabaseConfigured
      ? "Supabase keys are present. Data still uses the local store until the repository is switched over."
      : "Workspace data is saved in this browser's local storage.",
    howToConnect: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, run supabase/schema.sql, then port src/lib/store/store.ts.",
  },
  {
    id: "billing",
    name: "Payments",
    state: "not_connected",
    description: "Plan changes are saved locally. No payment is taken.",
    howToConnect: "Connect Stripe Checkout and the customer portal; store the subscription on the workspace.",
  },
  {
    id: "voice",
    name: "Voice input",
    state: "not_connected",
    description: "The microphone button is a placeholder.",
    howToConnect: "Use the Web Speech API or a streaming speech-to-text provider and feed text into the assistant.",
  },
];
