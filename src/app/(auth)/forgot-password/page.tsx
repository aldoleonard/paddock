import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getLoungeFooterInfo } from "@/server/services/floor-plan.service";

export default async function ForgotPasswordPage() {
  const lounge = await getLoungeFooterInfo();
  return <ForgotPasswordForm loungePhone={lounge.loungePhone} />;
}
