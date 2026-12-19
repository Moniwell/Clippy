# Static preview build

A single-page copy of the app for viewing as a hosted page (for example a Claude artifact),
where there is no Next.js server and files are served under a path prefix.

```bash
npm run build:preview   # writes preview/dist
```

How it differs from the real app (nothing under `src/` changes):

- `next/link` and `next/navigation` are swapped for small shims (`preview/shims`) that keep the
  current route in memory, so the address bar never changes. The route survives a reload through
  sessionStorage.
- Demo media paths are rewritten to relative paths at build time.
- Fonts load from Google Fonts instead of `next/font`.

Everything else (local data, uploads in IndexedDB, the simulated assistant) works as in the app.
