import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { generateReportsCsv } from "@/server/services/analytics.service";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "shifts" ? "shifts" : "transactions";
  const csv = await generateReportsCsv(type);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="paddock-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
