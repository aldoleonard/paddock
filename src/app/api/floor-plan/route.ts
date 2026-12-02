import { NextResponse } from "next/server";
import { z } from "zod";
import { getFloorPlanData } from "@/server/services/floor-plan.service";

const querySchema = z.object({
  console: z.enum(["PS4", "PS5"]).optional(),
  room: z.enum(["REGULAR", "VIP"]).optional(),
  game: z.string().trim().min(1).max(100).optional(),
  available: z.enum(["1", "true"]).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    console: searchParams.get("console") || undefined,
    room: searchParams.get("room") || undefined,
    game: searchParams.get("game") || undefined,
    available: searchParams.get("available") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter filter tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const payload = await getFloorPlanData({
    console: parsed.data.console,
    room: parsed.data.room,
    game: parsed.data.game,
    availableOnly: Boolean(parsed.data.available),
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
