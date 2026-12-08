import { CustomerMobileNav } from "@/components/shared/customer-mobile-nav";
import { SiteHeader } from "@/components/shared/site-header";
import { auth, getHomeRouteForRole } from "@/lib/auth";
import { getHeaderCustomerContext } from "@/server/services/notification.service";

export default async function CustomerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  const headerCtx =
    user?.role === "CUSTOMER" ? await getHeaderCustomerContext(user.id) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0D] overflow-x-clip pb-16 xl:pb-0">
      <SiteHeader
        user={
          user
            ? {
                id: user.id,
                name: user.name ?? "Pengguna",
                role: user.role,
                homeRoute: getHomeRouteForRole(user.role),
              }
            : null
        }
        activeSession={headerCtx?.activeSession ?? null}
        notifications={headerCtx?.notifications ?? []}
        liveTournaments={headerCtx?.liveTournaments ?? []}
        serverNowIso={headerCtx?.serverNowIso}
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">{children}</main>

      {user?.role === "CUSTOMER" && <CustomerMobileNav />}
    </div>
  );
}
