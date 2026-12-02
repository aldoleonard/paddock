import { PricingManager } from "@/components/admin/pricing-manager";
import { getAdminPricingData } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminPricingPage() {
  const data = await getAdminPricingData();
  return (
    <PricingManager
      zones={data.zones}
      durationPackages={data.durationPackages}
      prepaidPackages={data.prepaidPackages}
      setting={data.setting}
    />
  );
}
