import {
  BarChart3,
  Coins,
  FileSpreadsheet,
  Gamepad2,
  MonitorPlay,
  Server,
  Trophy,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { auth } from "@/lib/auth";

const adminNav = [
  { href: "/admin", label: "Analytics", icon: BarChart3 },
  { href: "/admin/units", label: "Unit & Maintenance", icon: Server },
  { href: "/admin/games", label: "Katalog Game", icon: Gamepad2 },
  { href: "/admin/pricing", label: "Tarif & Paket", icon: Coins },
  { href: "/admin/fnb", label: "Menu F&B", icon: Utensils },
  { href: "/admin/tournaments", label: "Turnamen", icon: Trophy },
  { href: "/admin/reports", label: "Laporan & Audit", icon: FileSpreadsheet },
] as const;

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="h-screen overflow-hidden flex bg-[#090A0D]">
      <aside className="h-screen w-60 shrink-0 bg-[#0E1015] border-r border-[#262A36] flex flex-col">
        <div className="h-14 shrink-0 px-4 border-b border-[#262A36] flex items-center">
          <Link href="/admin">
            <PadDockLogo size={24} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 space-y-0.5">
          {adminNav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6]"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#262A36] space-y-2">
          <Link
            href="/operator"
            className="h-10 px-3 flex items-center gap-2 bg-[#12141A] border border-[#262A36] text-xs font-display uppercase text-[#F5B800] hover:border-[#F5B800]"
          >
            <MonitorPlay className="h-4 w-4 shrink-0" />
            <span>Ke Meja Kasir</span>
          </Link>
          <div className="text-xs text-[#9CA3AF] truncate">{user?.name}</div>
          <LogoutButton compact />
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <header className="h-14 shrink-0 bg-[#0E1015] border-b border-[#262A36] px-6 flex items-center justify-between">
          <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
            OWNER COMMAND CENTER
          </span>
          <span className="font-mono tabular-nums text-xs text-[#9CA3AF]">{user?.email}</span>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
