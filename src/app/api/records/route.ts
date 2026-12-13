import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { getRecordSummary, listRecords } from "@/lib/db";

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type") || "ALL";
  const category = searchParams.get("category") || "全部";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const search = searchParams.get("search") || undefined;
  const limitParam = Number(searchParams.get("limit") || 300);
  const limit = Number.isFinite(limitParam) ? limitParam : 300;

  const filters = { type, category, startDate, endDate, search, limit };
  const records = listRecords(filters);
  const summary = getRecordSummary(filters);
  return NextResponse.json({ records, summary });
}
