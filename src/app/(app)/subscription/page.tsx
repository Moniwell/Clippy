"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import { AGENCY_PLANS, CREATOR_PLANS, monthlyUsage, type Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/form";
import { Badge, DemoBadge, PageHeader, Panel } from "@/components/ui/misc";
import { Dialog, toast } from "@/components/ui/overlay";

export default function SubscriptionPage() {
  const s = useAppState();
  const ws = useWorkspace();
  const [category, setCategory] = useState<"creator" | "agency">(ws.type);
  const [pending, setPending] = useState<Plan | null>(null);
  const plans = category === "creator" ? CREATOR_PLANS : AGENCY_PLANS;
  const current = category === "creator" ? s.plans.creator : s.plans.agency;
  const usage = monthlyUsage(s);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <PageHeader
        title="Subscription"
        description="Plans for creators and agencies. Pricing is a placeholder and no payment is taken."
        eyebrow={<DemoBadge>Billing not connected</DemoBadge>}
      />
      <div className="mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          ariaLabel="Plan category"
          value={category}
          onChange={setCategory}
          options={[
            { value: "creator", label: "Clippy Creator" },
            { value: "agency", label: "Clippy Agency" },
          ]}
        />
        {category === ws.type && (
          <p className="text-xs text-fg-muted">
            This month: <span className="text-fg tabular">{Math.round(usage.minutes)}</span> upload minutes · <span className="text-fg tabular">{usage.exports}</span> exports
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = p.id === current;
          return (
            <Panel key={p.id} className={cn("flex flex-col p-5", p.highlight && "border-accent/40 ring-1 ring-accent/20")}>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">{p.name}</h2>
                {isCurrent ? <Badge tone="accent">Current plan</Badge> : p.highlight ? <Badge>Most popular</Badge> : null}
              </div>
              <p className="mt-1 text-[13px] text-fg-muted">{p.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight tabular">${p.price}</span>
                <span className="text-[13px] text-fg-subtle">/ month</span>
              </p>
              <ul className="mt-5 flex flex-1 flex-col gap-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[13px] text-fg-muted">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-fg" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button className="mt-6 w-full" variant={isCurrent ? "secondary" : p.highlight ? "primary" : "secondary"} disabled={isCurrent} onClick={() => setPending(p)}>
                {isCurrent ? "Current plan" : `Switch to ${p.name}`}
              </Button>
            </Panel>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-fg-subtle">Prices in USD. Payments will be handled by Stripe once billing is connected.</p>

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        size="sm"
        title={`Switch to ${pending?.name}?`}
        description="Payments aren't connected in this prototype. Your plan changes locally so you can see its limits — you won't be charged."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!pending) return;
                db.setPlan(category, pending.id);
                toast(`You're on ${pending.name}`, { description: "Plan changed locally. No payment was taken." });
                setPending(null);
              }}
            >
              Switch plan
            </Button>
          </>
        }
      />
    </div>
  );
}
