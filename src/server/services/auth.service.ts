import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import type { RegisterInput } from "@/server/validators/auth.validator";

export const DEMO_ACCOUNTS: Readonly<Record<Role, { email: string; password: string }>> = {
  CUSTOMER: { email: "customer@paddock.test", password: "paddock123" },
  OPERATOR: { email: "operator@paddock.test", password: "paddock123" },
  ADMIN: { email: "admin@paddock.test", password: "paddock123" },
};

export async function registerCustomerAccount(input: RegisterInput): Promise<{
  id: string;
  email: string;
  name: string;
  role: Role;
}> {
  const limit = checkRateLimit(`register:${input.email}`, { max: 5, windowMs: 15 * 60_000 });
  if (!limit.allowed) {
    throw new DomainError(
      "RATE_LIMITED",
      `Terlalu banyak percobaan pendaftaran. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new DomainError("VALIDATION_ERROR", "Email sudah terdaftar. Silakan masuk.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: Role.CUSTOMER,
    },
    select: { id: true, email: true, name: true, role: true },
  });
}

export async function getUserRoleByEmail(email: string): Promise<Role | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { role: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return user.role;
}
