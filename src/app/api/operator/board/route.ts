import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOperatorBoardData } from "@/server/services/operator-session.service";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "OPERATOR" && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const data = await getOperatorBoardData();
  return NextResponse.json(data, { status: 200 });
}
