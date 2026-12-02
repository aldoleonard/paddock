"use client";

import { KeyRound, Save, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePasswordAction, updateProfileAction } from "@/server/actions/profile.actions";

interface ProfileClientProps {
  user: {
    name: string;
    email: string;
    phone: string | null;
    role: string;
  };
}

export function ProfileClient({ user }: ProfileClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdErrors, setPwdErrors] = useState<Record<string, string[]>>({});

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
      toast.success("Password berhasil diubah.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Profil &amp; Keamanan
          </h1>
          <p className="text-sm text-[#9CA3AF]">Kelola informasi akun dan keamanan password Anda.</p>
        </div>
        <Badge variant="in-session">ROLE: {user.role}</Badge>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <User className="h-4 w-4 text-[#F5B800]" />
          <CardTitle className="uppercase">Informasi Akun</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <Label htmlFor="pf-email">Email (Read-Only)</Label>
              <Input id="pf-email" value={user.email} disabled className="font-mono" />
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
              {profileErrors.phone?.[0] && (
                <p className="text-xs text-[#F43F5E] mt-1">{profileErrors.phone[0]}</p>
              )}
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                <Save className="h-4 w-4" />
                <span>Simpan Profil</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#F5B800]" />
          <CardTitle className="uppercase">Ganti Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <Label htmlFor="pf-cur">Password Saat Ini</Label>
              <Input
                id="pf-cur"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="pf-new">Password Baru (min. 8 karakter)</Label>
                <Input
                  id="pf-new"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={Boolean(pwdErrors.newPassword)}
                />
                {pwdErrors.newPassword?.[0] && (
                  <p className="text-xs text-[#F43F5E] mt-1">{pwdErrors.newPassword[0]}</p>
                )}
              </div>
              <div>
                <Label htmlFor="pf-conf">Konfirmasi Password Baru</Label>
                <Input
                  id="pf-conf"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={Boolean(pwdErrors.confirmPassword)}
                />
                {pwdErrors.confirmPassword?.[0] && (
                  <p className="text-xs text-[#F43F5E] mt-1">{pwdErrors.confirmPassword[0]}</p>
                )}
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="secondary" disabled={isPending}>
                Ubah Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
