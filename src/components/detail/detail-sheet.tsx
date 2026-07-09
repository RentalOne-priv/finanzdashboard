"use client";

// Wiederverwendbarer Detail-Drawer (rechts) für die „Ansehen per Klick"-Funktion.
// Öffnet sich per Zeilen-/Datenpunkt-Klick und zeigt die vollständige
// Aufschlüsselung; das Bearbeiten bleibt separat auf dem Stift-Button.

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface DetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

export function DetailSheet({ open, onOpenChange, title, description, children }: DetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="flex flex-col gap-0 p-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

// Eine Zeile Label → Wert in der Detailansicht.
export function DetailField({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b py-2.5 last:border-b-0", className)}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{children}</span>
    </div>
  );
}
