import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-none px-2 py-1 font-display text-[11px] font-bold uppercase tracking-[0.08em] leading-none border",
  {
    variants: {
      variant: {
        available: "bg-[#0F1B14] text-[#38B764] border-[#38B764]/45",
        "in-session": "bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/40",
        warning: "bg-[#F97316]/15 text-[#F97316] border-[#F97316]/40",
        critical: "bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40",
        tournament: "bg-[#1E1630] text-[#DDD6FE] border-[#7C3AED]/70",
        "tournament-subtle": "bg-[#1E1630]/70 text-[#DDD6FE] border-[#7C3AED]/50",
        neutral: "bg-[#0E1015] text-[#9CA3AF] border-[#262A36]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
