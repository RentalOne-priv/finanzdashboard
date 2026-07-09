"use client";

// Steuerleiste oben im Dashboard: Chart-Zeitraum (3/6/12/18 Monate) und
// Startmonat als reine Ansichts-Zustände (sofort, ohne Reload). Alles in einer
// Ebene. Mindestreserve, Vorwarnzeit und Planungshorizont werden in den
// Einstellungen gepflegt (nicht mehr hier), damit die Leiste kompakt bleibt.

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { MonthPicker } from "@/components/forms/month-picker";

const RANGE_OPTIONS = [3, 6, 12, 18] as const;

interface Props {
  rangeMonths: number;
  onRangeChange: (months: number) => void;
  startMonth: string;
  onStartMonthChange: (month: string) => void;
}

export function ControlBar({ rangeMonths, onRangeChange, startMonth, onStartMonthChange }: Props) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-3 py-3">
        <div className="flex items-center gap-3">
          <Label className="text-xs font-medium text-muted-foreground">Zeitraum</Label>
          <div className="flex gap-1">
            {RANGE_OPTIONS.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={rangeMonths === option ? "default" : "outline"}
                onClick={() => onRangeChange(option)}
              >
                {option} M
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Label className="text-xs font-medium text-muted-foreground">Startmonat</Label>
          <div className="w-44">
            <MonthPicker defaultValue={startMonth} onChange={onStartMonthChange} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
