export const PATTERNS = [
  "/",
  "/onboarding",
  "/review/:token",
  "/dashboard",
  "/projects",
  "/projects/new",
  "/projects/:id",
  "/videos",
  "/assistant",
  "/clients",
  "/team",
  "/jobs",
  "/approvals",
  "/settings",
  "/subscription",
  "/help",
] as const;

export type Pattern = (typeof PATTERNS)[number];

export function matchRoute(pathname: string): { pattern: Pattern; params: Record<string, string> } | null {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  for (const pattern of PATTERNS) {
    const want = pattern.split("/").filter(Boolean);
    if (want.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (want.every((w, i) => (w.startsWith(":") ? ((params[w.slice(1)] = decodeURIComponent(parts[i])), true) : w === parts[i])))
      return { pattern, params };
  }
  return null;
}
