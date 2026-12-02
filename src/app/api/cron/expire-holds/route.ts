import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { expireStaleHolds } from "@/server/services/hold.service";

export async function POST(request: Request) {
  const env = getEnv();
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
  }

  const counts = await expireStaleHolds();
  return NextResponse.json({ ok: true, ...counts }, { status: 200 });
}
