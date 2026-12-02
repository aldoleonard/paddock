"use client";

import { AlertOctagon, Shield, Terminal, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoLoginAction, loginWithCredentialsAction } from "@/server/actions/auth.actions";

interface LoginFormProps {
  callbackUrl?: string;
  demoMode: boolean;
}

export function LoginForm({ callbackUrl, demoMode }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await loginWithCredentialsAction({ email, password, callbackUrl });
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      toast.success("Berhasil masuk ke PadDock.");
      router.push(res.data.redirectTo);
      router.refresh();
    });
  }

  function handleDemoLogin(role: "CUSTOMER" | "OPERATOR" | "ADMIN") {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await demoLoginAction({ role });
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      toast.success(`Masuk sebagai demo ${role}.`);
      router.push(res.data.redirectTo);
      router.refresh();
    });
  }

  const registerHref = callbackUrl
    ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/register";

  return (
    <Card className="w-full max-w-md border-t-2 border-t-[#F5B800]">
      <CardHeader>
        <CardTitle className="text-xl uppercase tracking-[0.04em]">Masuk ke PadDock</CardTitle>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Akses booking unit, Digital Pass QR, saldo paket jam, atau panel operasional.
        </p>
      </CardHeader>

      <CardContent className="space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-[#F43F5E]/10 border border-[#F43F5E]/40 border-l-4 border-l-[#F43F5E] p-3 text-xs text-[#F3F4F6]"
          >
            <AlertOctagon className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Memverifikasi..." : "Masuk"}
          </Button>
        </form>

        {demoMode && (
          <div className="pt-4 border-t border-[#1F232E] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                Quick Demo Login
              </span>
              <span className="font-mono text-[11px] text-[#6B7280]">pass: paddock123</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="default"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => handleDemoLogin("CUSTOMER")}
              >
                <User className="h-4 w-4 text-[#10B981]" />
                <span>Masuk sebagai Customer (Dimas)</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="default"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => handleDemoLogin("OPERATOR")}
              >
                <Terminal className="h-4 w-4 text-[#F5B800]" />
                <span>Masuk sebagai Operator (Sari)</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="default"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => handleDemoLogin("ADMIN")}
              >
                <Shield className="h-4 w-4 text-[#A78BFA]" />
                <span>Masuk sebagai Admin (Hendra)</span>
              </Button>
            </div>
          </div>
        )}

        <p className="text-xs text-[#9CA3AF] text-center pt-2">
          Belum punya akun?{" "}
          <Link href={registerHref} className="text-[#F5B800] hover:underline font-medium">
            Daftar sebagai Pelanggan
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
