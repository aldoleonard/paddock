import { LoginForm } from "@/components/auth/login-form";
import { isDemoModeEnabled } from "@/lib/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-10">
      <LoginForm callbackUrl={params.callbackUrl} demoMode={isDemoModeEnabled()} />
    </div>
  );
}
