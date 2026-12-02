import { z } from "zod";
import { normalizeIndonesianPhone } from "@/server/validators/auth.validator";

const ID_PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{6,11}$/;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => ID_PHONE_REGEX.test(v), "Nomor WA harus format Indonesia (08xx / 628xx)")
    .transform(normalizeIndonesianPhone),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
    newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(100),
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Konfirmasi password baru tidak cocok",
    path: ["confirmPassword"],
  });
