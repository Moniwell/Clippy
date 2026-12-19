// Builds a static, single-page copy of the app for previewing as a hosted artifact.
// Run with `npm run build:preview`; output goes to preview/dist. The Next.js app is unchanged.
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Demo media paths start with "/" in the app; the preview host needs them relative.
const relativeDemoPaths = (): Plugin => ({
  name: "relative-demo-paths",
  transform(code, id) {
    if (!id.includes("/src/")) return null;
    if (!code.includes("/demo/")) return null;
    return code.replace(/(["'`])\/demo\//g, "$1demo/");
  },
});

export default defineConfig({
  root: here("./"),
  base: "./",
  publicDir: here("../public"),
  plugins: [relativeDemoPaths(), react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "next/navigation", replacement: here("./shims/next-navigation.ts") },
      { find: "next/link", replacement: here("./shims/next-link.tsx") },
      { find: "next/font/google", replacement: here("./shims/next-font.ts") },
      { find: "@", replacement: here("../src") },
    ],
  },
  define: { "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined", "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined" },
  build: { outDir: here("./dist"), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
