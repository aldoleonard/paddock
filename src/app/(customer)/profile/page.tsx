import { ProfileClient } from "@/components/profile/profile-client";
import { requireRole } from "@/lib/auth";
import { getOwnProfile } from "@/server/services/profile.service";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const actor = await requireRole();
  const profile = await getOwnProfile(actor);
  return <ProfileClient user={profile} />;
}
