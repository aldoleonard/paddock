"use client";

import {
  AlertTriangle,
  Calendar,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { TierEmblem } from "@/components/shared/tier-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { getLoyaltySummary } from "@/lib/loyalty";
import { changePasswordAction, updateProfileAction } from "@/server/actions/profile.actions";

interface ProfileClientProps {
  user: {
    name: string;
    email: string;
    phone: string | null;
    role: string;
    joinedAtLabel: string;
  };
  loyalty?: ReturnType<typeof getLoyaltySummary> | null;
}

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
    return { score: 1, label: "Lemah", color: "#F43F5E", hasMinLength, hasLetters, hasNumberOrSymbol };
  }
  if (points === 2) {
    return { score: 2, label: "Cukup", color: "#F5B800", hasMinLength, hasLetters, hasNumberOrSymbol };
  }
  if (points === 3) {
    return { score: 3, label: "Kuat", color: "#34D399", hasMinLength, hasLetters, hasNumberOrSymbol };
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

export function ProfileClient({ user, loyalty }: ProfileClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [pwdErrors, setPwdErrors] = useState<Record<string, string[]>>({});

  const strength = evaluatePassword(newPassword);
  const confirmTouched = confirmPassword.length > 0;
  const passwordsMatch = confirmTouched && newPassword === confirmPassword;
  const hasProfileChanges = name.trim() !== user.name || phone.trim() !== (user.phone ?? "");

  function syncCapsLock(e: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState("CapsLock"));
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErrors({});
    startTransition(async () => {
      const res = await updateProfileAction({ name, phone });
      if (!res.success) {
        toast.error(res.error);
        if (res.fieldErrors) setProfileErrors(res.fieldErrors);
        return;
      }
      toast.success("Profil berhasil diperbarui.");
      router.refresh();
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdErrors({});
    startTransition(async () => {
      const res = await changePasswordAction({ currentPassword, newPassword, confirmPassword });
      if (!res.success) {
        toast.error(res.error);
        if (res.fieldErrors) setPwdErrors(res.fieldErrors);
        return;
      }
      toast.success("Kata sandi berhasil diubah.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    });
  }

  return (
    <div className="space-y-8">
      {/* Header Halaman: Konsisten full-width dengan halaman lain */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1F232E] pb-6">
        <div className="space-y-1.5 max-w-xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Profil &amp; Keamanan
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Kelola data identitas akun, nomor WhatsApp aktif, dan keamanan kata sandi PadDock.
          </p>
        </div>
        {loyalty ? (
          <div className="flex items-center gap-3 border border-[#262A36] bg-[#12141A] px-4 py-2.5 shrink-0">
            <TierEmblem tier={loyalty.tier} size={28} className="shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                Member {loyalty.tier}
              </p>
              <p className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                {loyalty.completedCount} sesi · +{loyalty.rewardMinutesPer10} mnt / 10 sesi
              </p>
            </div>
          </div>
        ) : (
          <Badge variant="in-session">ROLE: {user.role}</Badge>
        )}
      </div>

      {/* Ringkasan Akun 3-Kolom (Identik dengan /packages) */}
      <section
        aria-label="Ringkasan akun"
        className="grid grid-cols-1 md:grid-cols-3 bg-[#12141A] border border-[#262A36] divide-y md:divide-y-0 md:divide-x divide-[#262A36]"
      >
        <div className="p-5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-[#9CA3AF]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em]">
              Status Akun
            </p>
          </div>
          <p className="font-display text-base font-bold uppercase text-[#F3F4F6]">
            Aktif &amp; Terverifikasi
          </p>
          <p className="font-mono text-xs text-[#9CA3AF] truncate">{user.email}</p>
        </div>

        <div className="p-5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-[#9CA3AF]">
            <Calendar className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em]">
              Bergabung Sejak
            </p>
          </div>
          <p className="font-mono text-base font-bold text-[#F3F4F6] tabular-nums">
            {user.joinedAtLabel}
          </p>
          <p className="text-xs text-[#9CA3AF]">Akses penuh booking, paket jam &amp; turnamen</p>
        </div>

        <div className="p-5 flex flex-col justify-between gap-1.5">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            {loyalty ? "Progres Tier Member" : "Hak Akses"}
          </p>
          {loyalty ? (
            <>
              <p className="font-mono text-base font-bold text-[#F5B800] tabular-nums">
                {loyalty.progressInCycle}/10 Sesi ({loyalty.tier})
              </p>
              <p className="text-xs text-[#9CA3AF]">
                {loyalty.nextTier
                  ? `${loyalty.sessionsToNextTier} sesi selesai lagi menuju ${loyalty.nextTier}`
                  : "Tier tertinggi terbuka dengan bonus maksimal"}
              </p>
            </>
          ) : (
            <>
              <p className="font-mono text-base font-bold text-[#F5B800]">{user.role}</p>
              <p className="text-xs text-[#9CA3AF]">Akun internal operasional PadDock</p>
            </>
          )}
        </div>
      </section>

      {/* Split 2-Kolom Sejajar Penuh (items-stretch + Footer Bar Simetris) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 bg-[#12141A] border border-[#262A36] flex flex-col">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#262A36]">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Informasi Akun
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#9CA3AF]">IDENTITAS</span>
          </div>

          <form onSubmit={handleSaveProfile} className="flex-1 flex flex-col justify-between">
            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <Label htmlFor="pf-email">Email Akun</Label>
                <Input id="pf-email" value={user.email} disabled className="font-mono" />
                <p className="text-[11px] text-[#6B7280] mt-1.5">
                  Email digunakan untuk login &amp; struk transaksi. Hubungi kasir untuk perubahan.
                </p>
              </div>

              <div>
                <Label htmlFor="pf-name">Nama Lengkap</Label>
                <Input
                  id="pf-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(profileErrors.name)}
                />
                {profileErrors.name?.[0] && (
                  <p className="text-xs text-[#F43F5E] mt-1">{profileErrors.name[0]}</p>
                )}
              </div>

              <div>
                <Label htmlFor="pf-phone">Nomor WhatsApp</Label>
                <Input
                  id="pf-phone"
                  type="tel"
                  inputMode="tel"
                  maxLength={15}
                  required
                  placeholder="6281234567890"
                  className="font-mono tabular-nums"
                  value={phone}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const sanitized = raw.startsWith("+")
                      ? `+${raw.slice(1).replace(/\D/g, "")}`
                      : raw.replace(/\D/g, "");
                    setPhone(sanitized);
                  }}
                  aria-invalid={Boolean(profileErrors.phone)}
                />
                {profileErrors.phone?.[0] ? (
                  <p className="text-xs text-[#F43F5E] mt-1">{profileErrors.phone[0]}</p>
                ) : (
                  <p className="text-[11px] text-[#6B7280] mt-1.5">
                    Dipakai untuk konfirmasi check-in, jadwal turnamen, dan bantuan kasir.
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 sm:px-6 border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#9CA3AF]">
                {hasProfileChanges ? "Ada perubahan belum disimpan." : "Data profil sudah sinkron."}
              </span>
              <Button
                type="submit"
                disabled={isPending || !hasProfileChanges}
                className="w-full sm:w-auto"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Profil</span>
              </Button>
            </div>
          </form>
        </section>

        <section className="lg:col-span-6 bg-[#12141A] border border-[#262A36] flex flex-col">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#262A36]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Ganti Kata Sandi
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#9CA3AF]">KEAMANAN</span>
          </div>

          <form onSubmit={handleChangePassword} className="flex-1 flex flex-col justify-between">
            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <Label htmlFor="pf-cur">Kata Sandi Saat Ini</Label>
                <div className="relative">
                  <Input
                    id="pf-cur"
                    type={showCurrent ? "text" : "password"}
                    required
                    placeholder="Masukkan sandi saat ini"
                    className="pr-11"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    onKeyUp={syncCapsLock}
                    onKeyDown={syncCapsLock}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label={
                      showCurrent ? "Sembunyikan sandi saat ini" : "Tampilkan sandi saat ini"
                    }
                    className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="pf-new">Kata Sandi Baru</Label>
                  <div className="relative">
                    <Input
                      id="pf-new"
                      type={showNew ? "text" : "password"}
                      required
                      minLength={8}
                      placeholder="Min. 8 karakter"
                      className="pr-11"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      onKeyUp={syncCapsLock}
                      onKeyDown={syncCapsLock}
                      aria-invalid={Boolean(pwdErrors.newPassword)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((p) => !p)}
                      aria-label={showNew ? "Sembunyikan sandi baru" : "Tampilkan sandi baru"}
                      className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {pwdErrors.newPassword?.[0] && (
                    <p className="text-xs text-[#F43F5E] mt-1">{pwdErrors.newPassword[0]}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="pf-conf">Konfirmasi Sandi Baru</Label>
                  <div className="relative">
                    <Input
                      id="pf-conf"
                      type={showConfirm ? "text" : "password"}
                      required
                      placeholder="Ulangi sandi baru"
                      className="pr-11"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onKeyUp={syncCapsLock}
                      onKeyDown={syncCapsLock}
                      aria-invalid={Boolean(pwdErrors.confirmPassword)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((p) => !p)}
                      aria-label={showConfirm ? "Sembunyikan konfirmasi" : "Tampilkan konfirmasi"}
                      className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {pwdErrors.confirmPassword?.[0] ? (
                    <p className="text-xs text-[#F43F5E] mt-1">{pwdErrors.confirmPassword[0]}</p>
                  ) : confirmTouched ? (
                    <p
                      className={`text-xs mt-1 flex items-center gap-1 ${
                        passwordsMatch ? "text-[#10B981]" : "text-[#F43F5E]"
                      }`}
                    >
                      {passwordsMatch ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Kata sandi cocok</span>
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5" />
                          <span>Kata sandi belum cocok</span>
                        </>
                      )}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Password Strength Meter & Checklist (Konsisten dengan Halaman Register) */}
              <div className="border border-[#262A36] bg-[#0E1015] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Kekuatan Kata Sandi
                  </span>
                  <span className="font-mono font-bold" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((bar) => (
                    <div
                      key={bar}
                      className="h-1.5 transition-colors"
                      style={{
                        backgroundColor: strength.score >= bar ? strength.color : "#262A36",
                      }}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono">
                  <span
                    className={
                      strength.hasMinLength ? "text-[#10B981]" : "text-[#6B7280]"
                    }
                  >
                    {strength.hasMinLength ? "✓" : "·"} Min. 8 karakter
                  </span>
                  <span
                    className={strength.hasLetters ? "text-[#10B981]" : "text-[#6B7280]"}
                  >
                    {strength.hasLetters ? "✓" : "·"} Huruf A-Z
                  </span>
                  <span
                    className={
                      strength.hasNumberOrSymbol ? "text-[#10B981]" : "text-[#6B7280]"
                    }
                  >
                    {strength.hasNumberOrSymbol ? "✓" : "·"} Angka / Simbol
                  </span>
                </div>
              </div>

              {capsLockOn && (
                <div className="flex items-center gap-2 border border-[#F5B800]/50 bg-[#F5B800]/10 px-3 py-2 text-xs text-[#F5B800]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Caps Lock sedang aktif pada keyboard Anda.</span>
                </div>
              )}
            </div>

            <div className="p-4 sm:px-6 border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#9CA3AF]">
                Gunakan kombinasi unik agar akun tetap aman.
              </span>
              <Button
                type="submit"
                variant="secondary"
                disabled={isPending || !currentPassword || !newPassword || !passwordsMatch}
                className="w-full sm:w-auto"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Ubah Kata Sandi</span>
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
