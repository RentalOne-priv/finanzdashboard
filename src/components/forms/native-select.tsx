// Nativer <select> im Look der übrigen Inputs — nativ, damit der Wert bei
// Server-Action-Formularen garantiert in der FormData landet.

import { cn } from "@/lib/utils";

export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none",
        "dark:bg-input/30",
        className,
      )}
      {...props}
    />
  );
}
