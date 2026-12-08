"use client";

import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerCustomerAction } from "@/server/actions/auth.actions";

interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  hasMinLength: boolean;
  hasLetters: boolean;
  hasNumberOrSymbol: boolean;
}

function evaluatePassword(pw: string): PasswordStrength {
  const hasMinLength = pw.length >= 8;
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigit = /\d/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  const hasLetters = hasLower || hasUpper;
  const hasNumberOrSymbol = hasDigit || hasSymbol;

  if (!pw) {
    return {
      score: 0,
      label: "Belum diisi",
      color: "#6B7280",
      hasMinLength,
      hasLetters,
      hasNumberOrSymbol,
    };
  }

  let points = 0;
  if (hasMinLength) points += 1;
  if (hasLower && hasUpper) points += 1;
  if (hasDigit) points += 1;
  if (hasSymbol || pw.length >= 12) points += 1;

  if (!hasMinLength || points <= 1) {
    return {
      score: 1,
      label: "Lemah",
      color: "#F43F5E",
      hasMinLength,
      hasLetters,
      hasNumberOrSymbol,
    };
  }
  if (points === 2) {
    return {
      score: 2,
      label: "Cukup",
      color: "#F5B800",
      hasMinLength,
      hasLetters,
      hasNumberOrSymbol,
    };
  }
  if (points === 3) {
    return {
      score: 3,
      label: "Kuat",
      color: "#34D399",
      hasMinLength,
      hasLetters,
      hasNumberOrSymbol,
    };
  }
  return {
    score: 4,
    label: "Sangat Kuat",
    color: "#10B981",
    hasMinLength,
    hasLetters,
    hasNumberOrSymbol,
  };
}

export function RegisterForm({
  callbackUrl,
  googleEnabled = false,
}: {
  callbackUrl?: string;
  googleEnabled?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isPending, startTransition] = useTransition();

  const strength = evaluatePassword(password);
  const confirmTouched = confirmPassword.length > 0;
  const passwordsMatch = confirmTouched && password === confirmPassword;

  function syncCapsLock(e: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState("CapsLock"));
  }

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
    <div className="w-full bg-[#12141A] border border-[#262A36] p-6 sm:p-7 space-y-5">
      <div>
        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F5B800] mb-1.5">
          Registrasi Member
        </p>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold uppercase tracking-[0.02em] leading-[1.15] text-[#F3F4F6]">
          Daftar Akun Pelanggan
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1.5 leading-relaxed">
          Booking unit konsol, pantau saldo paket jam, dan ikut mini-turnamen.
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
          <Label htmlFor="reg-name">Nama Lengkap</Label>
          <Input
            id="reg-name"
            autoComplete="name"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <Label htmlFor="reg-email">Email</Label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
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
              autoComplete="tel"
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
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor="reg-password" className="mb-0">
              Kata Sandi
            </Label>
            <span className="font-mono text-xs tabular-nums text-[#6B7280]">
              {password.length} / 8+ karakter
            </span>
          </div>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={100}
              placeholder="Minimal 8 karakter"
              className="pr-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={syncCapsLock}
              onKeyUp={syncCapsLock}
              aria-invalid={Boolean(fieldErrors.password)}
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

          {/* 4-segment Password Strength Meter */}
          <div className="mt-2.5 space-y-2">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((seg) => (
                <div
                  key={seg}
                  className="h-1.5 transition-colors duration-200"
                  style={{
                    backgroundColor: strength.score >= seg ? strength.color : "#1F232E",
                  }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6B7280]">Kekuatan sandi</span>
              <span className="font-medium" style={{ color: strength.color }}>
                {strength.label}
              </span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5 text-xs">
              {[
                { ok: strength.hasMinLength, text: "Min. 8 karakter" },
                { ok: strength.hasLetters, text: "Ada huruf" },
                { ok: strength.hasNumberOrSymbol, text: "Angka / simbol" },
              ].map((item) => (
                <li
                  key={item.text}
                  className={`flex items-center gap-1.5 ${
                    item.ok ? "text-[#10B981]" : "text-[#6B7280]"
                  }`}
                >
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${item.ok ? "opacity-100" : "opacity-30"}`}
                    aria-hidden="true"
                  />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {fieldErrors.password?.[0] && (
            <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.password[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="reg-confirm">Konfirmasi Kata Sandi</Label>
          <div className="relative">
            <Input
              id="reg-confirm"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              placeholder="Ulangi kata sandi"
              className="pr-11"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={syncCapsLock}
              onKeyUp={syncCapsLock}
              aria-invalid={Boolean(fieldErrors.confirmPassword) || (confirmTouched && !passwordsMatch)}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? "Sembunyikan konfirmasi sandi" : "Tampilkan konfirmasi sandi"}
              aria-pressed={showConfirm}
              className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {confirmTouched && (
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-xs ${
                passwordsMatch ? "text-[#10B981]" : "text-[#F43F5E]"
              }`}
            >
              {passwordsMatch ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kata sandi cocok</span>
                </>
              ) : (
                <>
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Konfirmasi kata sandi belum cocok</span>
                </>
              )}
            </p>
          )}
          {fieldErrors.confirmPassword?.[0] && (
            <p className="text-xs text-[#F43F5E] mt-1">{fieldErrors.confirmPassword[0]}</p>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Mendaftarkan..." : "Daftar Sekarang"}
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
            <span>Daftar dengan Google</span>
          </Button>
        </div>
      )}

      <p className="text-xs text-[#9CA3AF] text-center pt-1">
        Sudah punya akun?{" "}
        <Link href={loginHref} className="text-[#F5B800] hover:text-[#FFD026] transition-colors font-medium">
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}
