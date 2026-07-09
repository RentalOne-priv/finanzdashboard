"use client";

// Tabellenzeile, die per Klick eine Detailansicht öffnet. Die Aktionen-Zelle
// (Stift/Löschen) wird separat gehalten: ein Klick darauf stoppt die Propagation,
// damit nicht gleichzeitig der Detail-Drawer aufgeht.

import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function ClickableRow({
  onOpen,
  className,
  children,
}: {
  onOpen: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <TableRow
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </TableRow>
  );
}

// Aktionen-Zelle, die Klicks nicht an die Zeile weiterreicht.
export function RowActions({ children }: { children: React.ReactNode }) {
  return (
    <TableCell onClick={(e) => e.stopPropagation()}>
      <span className="flex justify-end">{children}</span>
    </TableCell>
  );
}
