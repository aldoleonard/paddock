import { StaffShell } from "@/components/shared/staff-shell";
import { auth } from "@/lib/auth";
import { getStaffShellData } from "@/server/services/staff-shell.service";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, shellData] = await Promise.all([auth(), getStaffShellData("ADMIN")]);
  const user = session?.user;

  return (
    <StaffShell
      mode="ADMIN"
      user={{
        name: user?.name ?? "Admin",
        email: user?.email,
        role: "ADMIN",
      }}
      data={shellData}
    >
      {children}
    </StaffShell>
  );
}
