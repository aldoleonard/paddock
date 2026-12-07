import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-none font-display font-semibold uppercase tracking-[0.04em] transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B800] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#F5B800] text-[#090A0D] font-bold border border-[#F5B800] hover:bg-[#FFD026] hover:border-[#FFD026] active:bg-[#D9A300]",
        secondary:
          "bg-[#12141A] text-[#F3F4F6] border border-[#262A36] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800] active:bg-[#0E1015]",
        outline:
          "bg-transparent text-[#F3F4F6] border border-[#3A4052] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800] active:bg-[#12141A]",
        ghost:
          "bg-transparent text-[#9CA3AF] border border-transparent hover:bg-[#191C24] hover:text-[#F3F4F6] active:bg-[#0E1015]",
        tournament:
          "bg-[#8B5CF6] text-[#FFFFFF] font-bold border border-[#8B5CF6] hover:bg-[#7C3AED] hover:border-[#7C3AED] active:bg-[#6D28D9]",
        destructive:
          "bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E] hover:bg-[#F43F5E] hover:text-[#090A0D] active:bg-[#E11D48] active:text-[#090A0D]",
      },
      size: {
        sm: "h-9 px-3 text-xs",
        default: "h-10 px-4 text-[13px]",
        lg: "h-11 min-h-[44px] px-5 text-sm",
        icon: "h-10 w-10",
        "icon-lg": "h-11 w-11 min-w-[44px] min-h-[44px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
