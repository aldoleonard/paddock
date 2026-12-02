import Link from "next/link";
import { auth, getHomeRouteForRole } from "@/lib/auth";

export default async function ForbiddenPage() {
  const session = await auth();
  const homeHref = session?.user?.role ? getHomeRouteForRole(session.user.role) : "/";

  return (
    <div className="min-h-screen bg-[#090A0D] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-[#12141A] border border-[#262A36] border-l-4 border-l-[#F43F5E] p-8 space-y-4">
        <div className="font-display text-5xl font-bold text-[#F5B800] leading-none">403</div>
        <h1 className="font-display text-xl font-bold uppercase tracking-[0.03em] text-[#F3F4F6]">
          Akses Ditolak
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Peran akun Anda tidak memiliki izin untuk membuka halaman ini.
        </p>
        <Link
          href={homeHref}
          className="inline-flex items-center justify-center h-10 px-4 bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026]"
        >
          Kembali ke Beranda Peran
        </Link>
      </div>
    </div>
  );
}
