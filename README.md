# Clippy

AI-assisted video production for creators and clipping agencies: turn long-form video into short-form clips, and manage clients, editors and approvals in one place.

This is the **web MVP**. It runs entirely in the browser. Anything that needs a real backend (AI analysis, transcription, LLM assistant, cloud storage, payments) is labelled **Demo** in the UI and has a single integration point in code.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Onboarding asks whether you're a **Creator** or an **Agency** and seeds a workspace with sample data. You can add the other workspace type later from the workspace switcher. To start over, open the user menu → **Reset demo**.

Other scripts: `npm run build`, `npm start`, `npm run lint`.

## What works

| Area | Status |
| --- | --- |
| Onboarding, creator and agency dashboards, workspace switcher, notifications | Working |
| Video upload (drag and drop, validation, real chunked progress, preview) | Working. Stored in this browser (IndexedDB) |
| Clipping workspace: timeline with drag handles, clip list, trim, rename, aspect ratio, captions (text, style, size, position), save/discard, keyboard shortcuts | Working |
| Export | Working. Renders in the browser in real time with burned-in captions (MP4 or WebM, depending on the browser) |
| Clip suggestions | **Demo.** Sample projects ship hand-written suggestions. For your own uploads, Clippy offers evenly spaced *placeholder* clips and does not claim to analyse them |
| Clippy AI assistant | **Simulated.** Fixed set of commands. It changes local data only when it says so (green "performed" chips) |
| Clients, team, production jobs, approvals, client review links | Working on local data. Review links only open in the same browser until a backend exists |
| Settings, caption/editing defaults, subscription plans | Working. Plan changes are local and **no payment is taken** |

All data persists in `localStorage` (`clippy:state:v1`), so changes survive a page refresh.

## Architecture

```
src/
  app/                    Next.js App Router pages
    (app)/                Authenticated shell: dashboard, projects, videos, assistant,
                          clients, team, jobs, approvals, settings, subscription, help
    onboarding/           Account-type selection
    review/[token]/       Client-facing review page (no shell)
  components/
    ui/                   Design system: buttons, form controls, dialogs, sheets, toasts…
    shell/                Sidebar, top bar, workspace switcher
    editor/               Clipping workspace: player stage, timeline, inspector, export
    assistant/            Chat UI shared by the side panel and the full page
    agency/, dashboard/, projects/
  lib/
    types.ts              Domain model (mirrors supabase/schema.sql)
    store/store.ts        Local data layer: every mutation goes through `db.*`
    data/                 Seed and demo data
    services/
      storage.ts          StorageService: IndexedDB now, cloud later
      analysis.ts         ClipAnalysisService: demo now, transcription + LLM later
      render.ts           RenderService: browser MediaRecorder now, FFmpeg later
      assistant.ts        AssistantProvider: simulated now, LLM + tool calls later
      integrations.ts     The single list of what's connected (shown on /help)
supabase/schema.sql       Postgres schema and RLS policies, ready for Supabase
scripts/generate-demo-video.sh   Rebuilds the synthetic demo footage with ffmpeg
```

Design tokens (colours, shadows, animations) live in `src/app/globals.css` as Tailwind v4 `@theme` variables.

## Connecting real services

Each service is an interface with one implementation exported at the bottom of its file. Swap the export and the UI keeps working.

- **AI clip detection**: implement `ClipAnalysisService.suggest()` in `src/lib/services/analysis.ts`. Transcribe the source (Whisper, Deepgram or AssemblyAI), have an LLM score transcript windows, and return clips with `origin: "ai_suggestion"`, titles, reasons and caption text. Needs a transcription API key and an LLM API key, called from a server route.
- **Assistant**: implement `AssistantProvider` in `src/lib/services/assistant.ts`. Send the message and a compact context to a server route that calls an LLM with tools mapped to the existing `db.*` actions, and return each applied change in `performed`. Needs an LLM API key.
- **Rendering**: implement `RenderService` with an FFmpeg worker (queue + object storage) for fast server-side H.264 MP4.
- **Storage**: implement `StorageService` with Supabase Storage or S3 multipart uploads.
- **Database & auth**: set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`), run `supabase/schema.sql`, then port `src/lib/store/store.ts` to the Supabase client in `src/lib/supabase/client.ts`.
- **Billing**: Stripe Checkout and the customer portal; store the plan on `workspaces.plan`.

## Notes

- The demo footage (`public/demo/clippy-demo.mp4`) is synthetic and silent, generated by `scripts/generate-demo-video.sh`.
- Browser export plays the clip in real time, so a 30-second clip takes about 30 seconds. Keep the tab open while it runs.
