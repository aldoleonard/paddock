"use client";

import { AlertOctagon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerCustomerAction } from "@/server/actions/auth.actions";

export function RegisterForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});
    startTransition(async () => {
      const res = await registerCustomerAction({
        name,
        email,
        phone,
        password,
        confirmPassword,
        callbackUrl,
      });
      if (!res.success) {
        setErrorMsg(res.error);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }
      toast.success("Akun berhasil dibuat. Selamat datang di PadDock!");
      router.push(res.data.redirectTo);
      router.refresh();
    });
  }

  const loginHref = callbackUrl
    ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/login";

  return (
    <Card className="w-full max-w-md border-t-2 border-t-[#F5B800]">
      <CardHeader>
        <CardTitle className="text-xl uppercase tracking-[0.04em]">Daftar Akun Pelanggan</CardTitle>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Buat akun untuk booking unit konsol, kelola saldo jam, dan ikut mini-turnamen.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-[#F43F5E]/10 border border-[#F43F5E]/40 border-l-4 border-l-[#F43F5E] p-3 text-xs text-[#F3F4F6]"
          >
            <AlertOctagon className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <Label htmlFor="reg-name">Nama Lengkap</Label>
            <Input
              id="reg-name"
              required
              placeholder="Dimas Pratama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name?.[0] && (
              <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.name[0]}</p>
            )}
          </div>

          <div>
            <Label htmlFor="reg-email">Email</Label>
            <Input
              id="reg-email"
              type="email"
              required
              placeholder="dimas@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email?.[0] && (
              <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.email[0]}</p>
            )}
          </div>

          <div>
            <Label htmlFor="reg-phone">Nomor WhatsApp</Label>
            <Input
              id="reg-phone"
              type="tel"
              inputMode="tel"
              pattern="^(\+62|62|0)8[1-9][0-9]{6,11}$"
              maxLength={15}
              required
              placeholder="081234567890"
              className="font-mono tabular-nums"
              value={phone}
              onChange={(e) => {
                const raw = e.target.value;
                const sanitized = raw.startsWith("+")
                  ? `+${raw.slice(1).replace(/\D/g, "")}`
                  : raw.replace(/\D/g, "");
                setPhone(sanitized);
              }}
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            {fieldErrors.phone?.[0] && (
              <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.phone[0]}</p>
            )}
          </div>

          <div>
            <Label htmlFor="reg-password">Password (min. 8 karakter)</Label>
            <Input
              id="reg-password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
            />
            {fieldErrors.password?.[0] && (
              <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.password[0]}</p>
            )}
          </div>

          <div>
            <Label htmlFor="reg-confirm">Konfirmasi Password</Label>
            <Input
              id="reg-confirm"
              type="password"
              required
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
            />
            {fieldErrors.confirmPassword?.[0] && (
              <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.confirmPassword[0]}</p>
            )}
          </div>

          <Button type="submit" size="lg" className="w-full mt-2" disabled={isPending}>
            {isPending ? "Mendaftarkan..." : "Daftar Sekarang"}
          </Button>
        </form>

        <p className="text-xs text-[#9CA3AF] text-center pt-1">
          Sudah punya akun?{" "}
          <Link href={loginHref} className="text-[#F5B800] hover:underline font-medium">
            Masuk di sini
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
