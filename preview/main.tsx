import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";
import { useRoute } from "./shims/router";
import { matchRoute, type Pattern } from "./routes-match";

import Home from "@/app/page";
import NotFound from "@/app/not-found";
import Onboarding from "@/app/onboarding/page";
import Review from "@/app/review/[token]/page";
import Dashboard from "@/app/(app)/dashboard/page";
import Projects from "@/app/(app)/projects/page";
import NewProject from "@/app/(app)/projects/new/page";
import Project from "@/app/(app)/projects/[id]/page";
import Videos from "@/app/(app)/videos/page";
import Assistant from "@/app/(app)/assistant/page";
import Clients from "@/app/(app)/clients/page";
import Team from "@/app/(app)/team/page";
import Jobs from "@/app/(app)/jobs/page";
import Approvals from "@/app/(app)/approvals/page";
import Settings from "@/app/(app)/settings/page";
import Subscription from "@/app/(app)/subscription/page";
import Help from "@/app/(app)/help/page";

const PAGES: Record<Pattern, [ComponentType, boolean]> = {
  "/": [Home, false],
  "/onboarding": [Onboarding, false],
  "/review/:token": [Review, false],
  "/dashboard": [Dashboard, true],
  "/projects": [Projects, true],
  "/projects/new": [NewProject, true],
  "/projects/:id": [Project, true],
  "/videos": [Videos, true],
  "/assistant": [Assistant, true],
  "/clients": [Clients, true],
  "/team": [Team, true],
  "/jobs": [Jobs, true],
  "/approvals": [Approvals, true],
  "/settings": [Settings, true],
  "/subscription": [Subscription, true],
  "/help": [Help, true],
};

function App() {
  const { pathname, search } = useRoute();
  const match = matchRoute(pathname);
  if (!match) return <NotFound />;
  const [Page, inShell] = PAGES[match.pattern];
  const page = <Page key={pathname + "?" + search} />;
  return inShell ? <AppShell>{page}</AppShell> : page;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
