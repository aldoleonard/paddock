import { FloorPlanClient } from "@/components/floor-plan/floor-plan-client";
import { getFloorPlanData } from "@/server/services/floor-plan.service";

export const dynamic = "force-dynamic";

export default async function FloorPlanPage({
  searchParams,
}: {
  searchParams: Promise<{
    console?: string;
    room?: string;
    game?: string;
    available?: string;
    unit?: string;
  }>;
}) {
  const params = await searchParams;
  const consoleType =
    params.console === "PS4" || params.console === "PS5" ? params.console : undefined;
  const roomCategory =
    params.room === "REGULAR" || params.room === "VIP" ? params.room : undefined;
  const availableOnly = params.available === "1" || params.available === "true";

  const initialData = await getFloorPlanData({
    console: consoleType,
    room: roomCategory,
    game: params.game || undefined,
    availableOnly,
  });

  return (
    <FloorPlanClient
      initialData={initialData}
      initialFilters={{
        console: consoleType,
        room: roomCategory,
        game: params.game || undefined,
        availableOnly,
        unit: params.unit || undefined,
      }}
    />
  );
}
