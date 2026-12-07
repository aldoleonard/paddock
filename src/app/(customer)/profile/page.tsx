import { BookingStatus } from "@prisma/client";
import { ProfileClient } from "@/components/profile/profile-client";
import { requireRole } from "@/lib/auth";
import { getLoyaltySummary } from "@/lib/loyalty";
import { prisma } from "@/lib/prisma";
import { formatWibDateLong } from "@/lib/time";
import { getOwnProfile } from "@/server/services/profile.service";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const actor = await requireRole();
  const [profile, completedCount] = await Promise.all([
    getOwnProfile(actor),
    actor.role === "CUSTOMER"
      ? prisma.booking.count({
          where: { userId: actor.id, status: BookingStatus.COMPLETED },
        })
      : Promise.resolve(0),
  ]);
  const loyalty = actor.role === "CUSTOMER" ? getLoyaltySummary(completedCount) : null;
  return (
    <ProfileClient
      user={{
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        role: profile.role,
        joinedAtLabel: formatWibDateLong(profile.createdAt),
      }}
      loyalty={loyalty}
    />
  );
}
