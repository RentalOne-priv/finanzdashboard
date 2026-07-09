"use client";

// Monatsauswahl in Kalender-Optik: Button öffnet ein Popover mit Jahres-Navigation
// und einem Raster aus 12 Monaten. Der ausgewählte Wert ("JJJJ-MM") wird über ein
// verstecktes <input name> ins Formular übernommen — funktioniert damit auch mit
// Server-Action-Formularen ohne zusätzliches JavaScript beim Absenden.

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

const MONTH_LABELS = [
  "Jan", "Feb", "März", "Apr", "Mai", "Jun",
  "Jul", "Aug", "Sep", "Okt", "Nov", "Dez",
];

interface MonthPickerProps {
  name?: string;
  id?: string;
  defaultValue?: string; // "JJJJ-MM"
  placeholder?: string;
  // Optionaler Callback, wenn die Auswahl gebraucht wird, ohne Formular-Submit.
  onChange?: (value: string) => void;
}

function currentYear(): number {
  // Jahr aus einem ISO-String ableiten wäre server-abhängig; hier reicht das
  // Client-Jahr als Startansicht, wenn noch nichts gewählt ist.
  return new Date().getFullYear();
}

export function MonthPicker({ name, id, defaultValue, placeholder = "Monat wählen", onChange }: MonthPickerProps) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const initialYear = value ? Number(value.slice(0, 4)) : currentYear();
  const [year, setYear] = useState(initialYear);

  const selectedYear = value ? Number(value.slice(0, 4)) : null;
  const selectedMonth = value ? Number(value.slice(5, 7)) : null;

  function choose(monthIndex: number) {
    const month = String(monthIndex + 1).padStart(2, "0");
    const next = `${year}-${month}`;
    setValue(next);
    onChange?.(next);
    setOpen(false);
  }

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              id={id}
              className={cn("w-full justify-start font-normal", !value && "text-muted-foreground")}
            >
              <CalendarDays className="h-4 w-4" />
              {value ? formatMonth(value) : placeholder}
            </Button>
          }
        />
        <PopoverContent className="w-64 p-3" align="start">
          <div className="mb-2 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Vorheriges Jahr"
              onClick={() => setYear((y) => y - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium tabular-nums">{year}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Nächstes Jahr"
              onClick={() => setYear((y) => y + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_LABELS.map((label, index) => {
              const isSelected = selectedYear === year && selectedMonth === index + 1;
              return (
                <Button
                  key={label}
                  type="button"
                  variant={isSelected ? "default" : "ghost"}
                  size="sm"
                  className="font-normal"
                  onClick={() => choose(index)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
