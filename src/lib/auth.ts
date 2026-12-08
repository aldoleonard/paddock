import crypto from "node:crypto";
import type { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { authConfig, getHomeRouteForRole } from "@/lib/auth-config";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/server/validators/auth.validator";

export { getHomeRouteForRole };

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const limit = checkRateLimit(`login:${email}`, { max: 10, windowMs: 15 * 60_000 });
        if (!limit.allowed) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            role: true,
            isActive: true,
          },
        });

        if (!user || !user.isActive) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        resetRateLimit(`login:${email}`);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (account?.provider !== "google") return true;
      const email = user.email?.trim().toLowerCase();
      if (!email) return false;

      const existing = await prisma.user.findUnique({
        where: { email },
        select: { id: true, isActive: true },
      });
      if (existing) return existing.isActive;

      const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      await prisma.user.create({
        data: {
          email,
          name: user.name?.trim() || email.split("@")[0] || "Member PadDock",
          passwordHash: randomHash,
          role: "CUSTOMER",
          isActive: true,
        },
      });
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google" && user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email.trim().toLowerCase() },
          select: { id: true, role: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role;
          return token;
        }
      }
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
  },
});

export interface Actor {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export async function requireRole(allowedRoles?: readonly Role[]): Promise<Actor> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new DomainError("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  if (!dbUser || !dbUser.isActive) {
    throw new DomainError("UNAUTHENTICATED", "Sesi tidak valid atau akun dinonaktifkan.");
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(dbUser.role)) {
    throw new DomainError("FORBIDDEN", "Anda tidak memiliki izin untuk aksi ini.");
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
  };
}
