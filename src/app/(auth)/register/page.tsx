import { RegisterForm } from "@/components/auth/register-form";
import { isGoogleAuthEnabled } from "@/lib/env";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  return <RegisterForm callbackUrl={params.callbackUrl} googleEnabled={isGoogleAuthEnabled()} />;
}
