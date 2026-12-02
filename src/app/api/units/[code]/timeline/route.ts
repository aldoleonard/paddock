import { NextResponse } from "next/server";
import { DomainError } from "@/lib/errors";
import { getUnitDetailAndTimeline } from "@/server/services/floor-plan.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? undefined;
    const payload = await getUnitDetailAndTimeline(code, date);
    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: err.message },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat timeline unit." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
