import { FnbManager } from "@/components/admin/fnb-manager";
import { listAdminMenuItems } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminFnbPage() {
  const items = await listAdminMenuItems();
  return <FnbManager items={items} />;
}
