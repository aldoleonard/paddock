import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { auth, getHomeRouteForRole } from "@/lib/auth";

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0D]">
      <header className="sticky top-0 z-40 h-16 bg-[#0E1015] border-b border-[#262A36]">
        <div className="mx-auto max-w-7xl h-full px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8 h-full">
            <Link href="/" className="focus-visible:outline-2 focus-visible:outline-[#F5B800]">
              <PadDockLogo size={26} />
            </Link>
            <nav className="hidden md:flex items-center h-full gap-1">
              <Link
                href="/"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
              >
                Beranda
              </Link>
              <Link
                href="/floor-plan"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
              >
                Denah Unit
              </Link>
              <Link
                href="/tournaments"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
              >
                Turnamen
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  href={getHomeRouteForRole(user.role)}
                  className="h-9 px-3.5 inline-flex items-center rounded-none bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026]"
                >
                  {user.role === "CUSTOMER"
                    ? "Dashboard"
                    : user.role === "OPERATOR"
                      ? "Meja Kasir"
                      : "Panel Admin"}
                </Link>
                <LogoutButton compact />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="h-9 px-3.5 inline-flex items-center rounded-none border border-[#3A4052] text-[#F3F4F6] font-display text-xs font-semibold uppercase tracking-[0.05em] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800]"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="h-9 px-3.5 inline-flex items-center rounded-none bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026]"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#262A36] bg-[#0E1015] py-6">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#9CA3AF]">
          <span>PadDock Gaming Lounge · Jam Operasional 10:00–24:00 WIB</span>
          <span className="font-mono tabular-nums">Fase 1 Foundation</span>
        </div>
      </footer>
    </div>
  );
}
