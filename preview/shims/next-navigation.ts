import { useMemo } from "react";
import { back, navigate, useRoute } from "./router";
import { matchRoute } from "../routes-match";

const router = {
  push: (href: string) => navigate(href),
  replace: (href: string) => navigate(href, true),
  back,
  forward: () => {},
  refresh: () => {},
  prefetch: () => {},
};

export function useRouter() {
  return router;
}

export function usePathname() {
  return useRoute().pathname;
}

export function useSearchParams() {
  const { search } = useRoute();
  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useParams<T extends Record<string, string>>(): T {
  const { pathname } = useRoute();
  return useMemo(() => (matchRoute(pathname)?.params ?? {}) as T, [pathname]);
}

export function redirect(href: string): never {
  navigate(href, true);
  throw new Error("redirect");
}

export function notFound(): never {
  throw new Error("not found");
}
