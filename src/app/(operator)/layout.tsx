import { StaffShell } from "@/components/shared/staff-shell";
import { auth } from "@/lib/auth";
import { getStaffShellData } from "@/server/services/staff-shell.service";

export default async function OperatorLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, shellData] = await Promise.all([auth(), getStaffShellData("OPERATOR")]);
  const user = session?.user;

  return (
    <StaffShell
      mode="OPERATOR"
      user={{
        name: user?.name ?? "Operator",
        email: user?.email,
        role: user?.role === "ADMIN" ? "ADMIN" : "OPERATOR",
      }}
      data={shellData}
    >
      {children}
    </StaffShell>
  );
}
