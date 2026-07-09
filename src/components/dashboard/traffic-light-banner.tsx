// Frühwarn-Ampel mit Klartext-Hinweis. Status wird nie über Farbe allein
// transportiert: Icon + Text-Label sind immer dabei.

import { AlertTriangle, CheckCircle2, OctagonAlert } from "lucide-react";
import type { TrafficLight } from "@/lib/liquidity/kpis";
import { formatEuroRounded } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Props {
  trafficLight: TrafficLight;
  message: string;
  reserveCents: number;
  warningMonths: number;
}

const VARIANTS = {
  GREEN: {
    icon: CheckCircle2,
    label: "Grün",
    className: "border-[var(--status-good)]/40 bg-[var(--status-good)]/10",
    iconClassName: "text-[var(--status-good)]",
  },
  YELLOW: {
    icon: AlertTriangle,
    label: "Gelb",
    className: "border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10",
    iconClassName: "text-[var(--status-warning)]",
  },
  RED: {
    icon: OctagonAlert,
    label: "Rot",
    className: "border-[var(--status-critical)]/50 bg-[var(--status-critical)]/10",
    iconClassName: "text-[var(--status-critical)]",
  },
} as const;

export function TrafficLightBanner({ trafficLight, message, reserveCents, warningMonths }: Props) {
  const variant = VARIANTS[trafficLight];
  const Icon = variant.icon;

  return (
    <div className={cn("flex items-start gap-3 rounded-lg border px-4 py-3", variant.className)}>
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", variant.iconClassName)} aria-hidden />
      <div>
        <p className="text-sm font-medium">
          Ampel: {variant.label} — {message}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Mindestreserve: {formatEuroRounded(reserveCents)} · Vorwarnzeit: {warningMonths}{" "}
          {warningMonths === 1 ? "Monat" : "Monate"}
        </p>
      </div>
    </div>
  );
}
