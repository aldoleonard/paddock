"use client";

import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Shield,
  Terminal,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoLoginAction, loginWithCredentialsAction } from "@/server/actions/auth.actions";

const REMEMBERED_EMAIL_KEY = "paddock_remembered_email";

interface LoginFormProps {
  callbackUrl?: string;
  demoMode: boolean;
  googleEnabled?: boolean;
}

export function LoginForm({ callbackUrl, demoMode, googleEnabled = false }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (saved) {
        setEmail(saved);
        setRememberEmail(true);
      }
    } catch {
      // Abaikan bila storage diblokir browser
    }
  }, []);

  function syncCapsLock(e: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState("CapsLock"));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    try {
      if (rememberEmail && email.trim()) {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim().toLowerCase());
      } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Abaikan bila storage diblokir browser
    }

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
    <div className="w-full bg-[#12141A] border border-[#262A36] p-6 sm:p-7 space-y-5">
      <div>
        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F5B800] mb-1.5">
          Akses Akun
        </p>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold uppercase tracking-[0.02em] leading-[1.15] text-[#F3F4F6]">
          Masuk ke PadDock
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1.5 leading-relaxed">
          Kelola booking unit, Digital Pass QR, saldo paket jam, atau panel operasional.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-[#F43F5E]/10 border border-[#F43F5E]/40 p-3.5 text-xs text-[#F3F4F6]"
        >
          <AlertOctagon className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5" aria-hidden="true" />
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
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor="login-password" className="mb-0">
              Kata Sandi
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs text-[#9CA3AF] hover:text-[#F5B800] transition-colors"
            >
              Lupa kata sandi?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Masukkan kata sandi"
              className="pr-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={syncCapsLock}
              onKeyUp={syncCapsLock}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPassword}
              className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {capsLockOn && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#F5B800]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Caps Lock sedang aktif</span>
            </p>
          )}
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberEmail}
            onChange={(e) => setRememberEmail(e.target.checked)}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`h-4 w-4 flex items-center justify-center border transition-colors ${
              rememberEmail
                ? "bg-[#F5B800] border-[#F5B800] text-[#090A0D]"
                : "bg-[#0E1015] border-[#262A36] text-transparent"
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
          <span className="text-xs text-[#9CA3AF]">Ingat email saya di perangkat ini</span>
        </label>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Memverifikasi..." : "Masuk"}
        </Button>
      </form>

      {googleEnabled && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-[#262A36]" aria-hidden="true" />
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Atau
            </span>
            <span className="h-px flex-1 bg-[#262A36]" aria-hidden="true" />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="w-full"
            disabled={isPending}
            onClick={() => signIn("google", { callbackUrl: callbackUrl || "/dashboard" })}
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.48-3.48C18.08 1.38 15.27 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4.06 3.15C6.31 6.95 8.93 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
              />
              <path
                fill="#FBBC05"
                d="M5.34 14.25a7.18 7.18 0 0 1 0-4.5L1.28 6.6A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4.06-3.15z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-3.07 0-5.69-1.91-6.66-4.62L1.28 17.4C3.25 21.31 7.31 24 12 24z"
              />
            </svg>
            <span>Masuk dengan Google</span>
          </Button>
        </div>
      )}

      {demoMode && (
        <div className="pt-4 border-t border-[#262A36] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-bold uppercase tracking-[0.1em] text-[#9CA3AF]">
              Akses Cepat Demo
            </span>
            <span className="font-mono text-xs text-[#6B7280] tabular-nums">pass: paddock123</span>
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
              <User className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
              <span>Customer (Dimas)</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="default"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => handleDemoLogin("OPERATOR")}
            >
              <Terminal className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
              <span>Operator (Sari)</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="default"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => handleDemoLogin("ADMIN")}
            >
              <Shield className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
              <span>Admin (Hendra)</span>
            </Button>
          </div>
        </div>
      )}

      <p className="text-xs text-[#9CA3AF] text-center pt-1">
        Belum punya akun?{" "}
        <Link href={registerHref} className="text-[#F5B800] hover:text-[#FFD026] transition-colors font-medium">
          Daftar sebagai Pelanggan
        </Link>
      </p>
    </div>
  );
}
