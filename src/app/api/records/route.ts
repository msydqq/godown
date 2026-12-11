import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { listRecords } from "@/lib/db";

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type") || "ALL";
  const search = searchParams.get("search") || undefined;
  const limitParam = Number(searchParams.get("limit") || 200);
  const limit = Number.isFinite(limitParam) ? limitParam : 200;

  const records = listRecords({ type, search, limit });
  return NextResponse.json({ records });
}
