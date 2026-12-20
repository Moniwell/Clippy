# Clippy: handoff

Where the project stands and what to do next. Read this first, then `README.md` for the full
architecture.

## The branch

All work is on **`claude/clippy-web-mvp-cso39b`**. `main` only has the first two commits (PR #1
was merged and then reverted on the `revert-1-…` branch), so it has neither the preview build nor
the voice orb.

```bash
git fetch origin
git checkout claude/clippy-web-mvp-cso39b
git pull
npm install
npm run dev        # http://localhost:3000
```

## What Clippy is

An AI video clipping SaaS for individual creators and clipping agencies. It turns long videos into
short clips, and handles clients, editors, jobs and approvals.

- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, lucide-react.
- **This Next.js has breaking changes from older versions.** Read `node_modules/next/dist/docs/`
  before writing Next.js code (see `AGENTS.md`).
- **Data:** everything is in the browser. App state is in localStorage (`clippy:state:v1`) and
  every change goes through `db.*` in `src/lib/store/store.ts`. Uploaded videos are in IndexedDB.
- **Honesty rule:** anything not really connected (AI analysis, the assistant, voice, payments,
  cloud storage) is labelled Demo / Simulated in the UI. Keep it that way until it's real.

## What's done

| Commit | What it added |
| --- | --- |
| `8602945` | The web MVP: onboarding (creator or agency), dashboards, projects, upload, the clipping workspace (timeline, trim, captions, export), the simulated assistant, clients, team, jobs, approvals, review links, settings, plans |
| `86472ce` | Editor layout polish, demo footage, `supabase/schema.sql`, README |
| `3b59673` | Static single-page preview build (`npm run build:preview`, see `preview/README.md`) for hosting the app as a plain page |
| `388b6e4` | Clippy's voice orb and voice chat screen (below) |

## The voice orb

Clippy's voice look is **two glassy ribbons, mint and violet**: dark translucent bodies, glowing
edges, a soft glow, on a near-black background. Each voice state has its own shape, and changing
state **morphs** one shape into the next over 900 ms.

| State | Shape and motion |
| --- | --- |
| idle | A loose curl that slowly sways and folds |
| listening | Two facing arcs that pulse, as if reacting to your voice |
| thinking | Two spirals, one inside the other, spinning opposite ways |
| speaking | Two flat waves, one above the other, rippling fast |
| muted | A small, still, grey sliver |
| **clipping** (designed, **not in the app yet**) | The ribbons straighten into scissor blades crossing at a pivot. They open, snap shut, and each snip sheds a small sliver that spins away and fades. About 1.6 s per cycle |

Files:

- `src/components/assistant/orb-engine.ts`: pure geometry. `liveShape(state, ms)` gives ribbon
  parameters (an elliptical arc centreline, width, wave); `blendShapes` morphs between two;
  `ribbonPath` turns parameters into a closed SVG path (tapered outline, smoothed with
  Catmull-Rom to Bézier curves); `shapePaths` gives the mint ribbon, the violet ribbon and an
  inner fold highlight.
- `src/components/assistant/orb.tsx`: `<ClippyOrb state palette size />`. A requestAnimationFrame
  loop writes the path `d` attributes straight to the DOM, so the animation never re-renders
  React. With reduced motion turned on, shapes hold still and switch without morphing. Palettes:
  `aurora` (mint and violet, the default), `indigo`, `ember`.
- `src/components/assistant/voice-mode.tsx`: the full-screen voice chat. It's opened by the mic
  button in `src/components/assistant/chat.tsx`. Voice is **not connected**: the screen shows a
  "Simulated · voice not connected" badge and "Preview state" buttons to switch states by hand.
  Mute toggle, End button, Escape closes.
- `design/voice-orb/*.dc.html`: the design canvas files the orb came from. They already contain
  the **clipping** state; look for `if (st === 'clipping')` in either file. They also contain two
  engine changes clipping needs: an optional `rot` (degrees) on each ribbon, applied by rotating
  the finished outline points around `(cx, cy)`, and an optional third ribbon `C` that replaces
  the derived fold. `blend` treats a missing `rot` as 0 and a missing `C` as the fold of `A`.

## Next steps

1. **Add the clipping state to the app.** Port it from `design/voice-orb/voice-chat.dc.html` into
   `orb-engine.ts` (`OrbState`, `ORB_STATES`, `liveShape`, the `rot` and `C` support in
   `RibbonParams`, `ribbonPath`, `blendShapes` and `shapePaths`). Then add its label and hint in
   `voice-mode.tsx`: "Clipping" / "Cutting 0:42–1:18 into clip 4".
2. **Real voice.** Hook the voice screen to speech in and out (for example the browser's speech
   recognition and speech synthesis, or a realtime voice API through a server route). Drive the
   orb state from what's actually happening, and drop the Simulated badge only when it's real.
3. **A real assistant.** Implement `AssistantProvider` in `src/lib/services/assistant.ts` with an
   LLM and tool calls mapped to the existing `db.*` actions, called from a server route.
4. The other real services (clip detection, rendering, storage, Supabase, billing) are described
   in `README.md` under "Connecting real services".

## Checks before committing

```bash
npx tsc --noEmit
npm run lint
npm run build
```
