"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/server/actions/auth.actions";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size={compact ? "sm" : "default"}
      disabled={isPending}
      onClick={() => startTransition(() => logoutAction())}
      className="text-[#9CA3AF] hover:text-[#F43F5E]"
    >
      <LogOut className="h-4 w-4" />
      <span>{isPending ? "Keluar..." : "Keluar"}</span>
    </Button>
  );
}
