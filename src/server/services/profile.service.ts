import bcrypt from "bcryptjs";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function getOwnProfile(actor: Actor) {
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
  });
  if (!user) throw new DomainError("NOT_FOUND", "Profil tidak ditemukan.");
  return user;
}

export async function updateOwnProfile(actor: Actor, input: { name: string; phone: string }) {
  return prisma.user.update({
    where: { id: actor.id },
    data: { name: input.name, phone: input.phone },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
}

export async function changeOwnPassword(
  actor: Actor,
  input: { currentPassword: string; newPassword: string },
) {
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw new DomainError("NOT_FOUND", "Akun tidak ditemukan.");

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new DomainError("VALIDATION_ERROR", "Password saat ini salah.");
  }

  const nextHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({
    where: { id: actor.id },
    data: { passwordHash: nextHash },
  });
}
