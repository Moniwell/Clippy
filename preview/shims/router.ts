// In-memory router used only by the static preview build (see preview/README.md).
// The artifact host serves files under a path prefix and links that start with "/"
// break there, so the preview keeps the route in memory instead of the address bar.
import { useSyncExternalStore } from "react";

type Route = { pathname: string; search: string };

const KEY = "clippy:preview:route";
const listeners = new Set<() => void>();
const stack: Route[] = [];

function parse(href: string): Route {
  const [path, query = ""] = href.split("#")[0].split("?");
  return { pathname: path || "/", search: query };
}

function initial(): Route {
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved) return parse(saved);
  } catch {}
  return { pathname: "/", search: "" };
}

let current = initial();

function save() {
  try {
    sessionStorage.setItem(KEY, current.pathname + (current.search ? "?" + current.search : ""));
  } catch {}
}

function set(next: Route, push: boolean) {
  if (push) stack.push(current);
  current = next;
  save();
  listeners.forEach((l) => l());
  try {
    window.scrollTo(0, 0);
    document.querySelectorAll("main").forEach((m) => (m.scrollTop = 0));
  } catch {}
}

export const navigate = (href: string, replace = false) => {
  if (/^(https?:|mailto:|tel:)/.test(href)) {
    window.open(href, "_blank", "noopener");
    return;
  }
  const next = parse(href);
  if (!href.startsWith("/")) next.pathname = "/" + next.pathname;
  set(next, !replace);
};

export const back = () => {
  const prev = stack.pop();
  if (prev) set(prev, false);
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
