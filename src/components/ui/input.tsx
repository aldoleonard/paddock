import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "w-full rounded-none bg-[#0E1015] border border-[#262A36] text-[#F3F4F6] text-sm px-3 h-10 placeholder:text-[#6B7280] transition-colors duration-100 hover:border-[#3A4052] focus-visible:outline-none focus-visible:border-[#F5B800] focus-visible:ring-1 focus-visible:ring-[#F5B800] disabled:bg-[#090A0D] disabled:border-[#1F232E] disabled:text-[#6B7280] disabled:cursor-not-allowed aria-[invalid=true]:border-[#F43F5E] aria-[invalid=true]:focus-visible:border-[#F43F5E] aria-[invalid=true]:focus-visible:ring-[#F43F5E]",
        className,
      )}
      {...props}
    />
  );
}
