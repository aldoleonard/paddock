"use client";

import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  MessageCircle,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { requestPasswordResetAction } from "@/server/actions/auth.actions";

interface ForgotPasswordFormProps {
  loungePhone: string | null;
}

export function ForgotPasswordForm({ loungePhone }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await requestPasswordResetAction({ email });
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      setSubmittedMsg(res.data.message);
    });
  }

  const waHref = buildWaMeUrl(
    loungePhone,
    `Halo Kasir PadDock, saya lupa kata sandi untuk akun dengan email: ${email || "[tulis email Anda]"}. Mohon bantuannya untuk reset akses akun.`,
  );

  return (
    <div className="w-full bg-[#12141A] border border-[#262A36] p-6 sm:p-7 space-y-5">
      <div>
        <div className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-[0.14em] text-[#F5B800] mb-1.5">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>Pemulihan Akun</span>
        </div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold uppercase tracking-[0.02em] leading-[1.15] text-[#F3F4F6]">
          Lupa Kata Sandi
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1.5 leading-relaxed">
          Masukkan email akun PadDock Anda. Kami akan mencatat permintaan reset dan mengarahkan Anda ke bantuan verifikasi kasir.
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

      {submittedMsg ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 bg-[#10B981]/10 border border-[#10B981]/40 p-4 text-sm text-[#F3F4F6] leading-relaxed"
          >
            <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{submittedMsg}</span>
          </div>

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full h-11 px-4 bg-[#F5B800] hover:bg-[#FFC926] text-[#0B0D12] font-display text-xs font-bold uppercase tracking-[0.08em] transition-colors"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Hubungi Kasir via WhatsApp</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              setSubmittedMsg(null);
              setEmail("");
            }}
            className="w-full h-10 border border-[#2C3140] bg-[#161922] hover:bg-[#1D212D] text-xs font-display font-bold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
          >
            Gunakan Email Lain
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="forgot-email">Email Terdaftar</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Memproses Permintaan..." : "Kirim Permintaan Reset"}
          </Button>
        </form>
      )}

      <div className="pt-4 border-t border-[#262A36] flex items-center justify-between text-xs text-[#9CA3AF]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-[#9CA3AF] hover:text-[#F5B800] transition-colors font-medium"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali ke Halaman Masuk</span>
        </Link>
        {!submittedMsg && waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#F5B800] hover:text-[#FFD026] transition-colors font-medium"
          >
            Bantuan WA
          </a>
        )}
      </div>
    </div>
  );
}
