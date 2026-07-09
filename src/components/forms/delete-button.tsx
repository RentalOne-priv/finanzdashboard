"use client";

// Löschen mit Bestätigungs-Dialog. Erwartet eine bereits an die ID gebundene
// Server Action (z. B. deleteFixedCost.bind(null, id)).

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";

interface DeleteButtonProps {
  action: () => Promise<ActionState>;
  itemLabel: string;
  // Optional: z. B. Navigation zurück zur Übersicht, wenn die Detailseite
  // des gelöschten Eintrags gerade offen ist.
  onSuccess?: () => void;
}

export function DeleteButton({ action, itemLabel, onSuccess }: DeleteButtonProps) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={`${itemLabel} löschen`} disabled={pending}>
            <Trash2 className="h-4 w-4" />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Eintrag löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            „{itemLabel}“ wird dauerhaft gelöscht und aus der Projektion entfernt.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction
            onClick={() =>
              startTransition(async () => {
                const result = await action();
                if (result.status === "success") {
                  toast.success(result.message ?? "Gelöscht.");
                  onSuccess?.();
                } else {
                  toast.error(result.message ?? "Löschen fehlgeschlagen.");
                }
              })
            }
          >
            Löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
