import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * PadDock Skeleton Primitive — sudut 0px mutlak (rounded-none), kontras halus di atas #12141A / #090A0D.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-none bg-[#191C24] animate-pulse", className)}
      {...props}
    />
  );
}
