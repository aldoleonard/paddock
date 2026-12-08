import { LoginForm } from "@/components/auth/login-form";
import { isDemoModeEnabled, isGoogleAuthEnabled } from "@/lib/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      callbackUrl={params.callbackUrl}
      demoMode={isDemoModeEnabled()}
      googleEnabled={isGoogleAuthEnabled()}
    />
  );
}
