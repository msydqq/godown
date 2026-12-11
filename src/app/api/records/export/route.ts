import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { listRecords } from "@/lib/db";

const TYPE_LABEL: Record<string, string> = {
  IN: "采购补货",
  OUT: "员工领用",
  ADJUST: "盘点校准",
};

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Prevent CSV formula injection in Excel
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type") || "ALL";
  const search = searchParams.get("search") || undefined;

  const records = listRecords({ type, search, limit: 1000 });

  const header = [
    "时间",
    "物品名称",
    "分类",
    "操作类型",
    "变动数量",
    "单位",
    "变动前库存",
    "变动后库存",
    "操作人/领用人",
    "采购金额(元)",
    "备注",
    "状态",
  ];

  const rows = records.map((r) => [
    r.createdAt,
    r.itemName,
    r.itemCategory,
    TYPE_LABEL[r.type] || r.type,
    r.delta > 0 ? `+${r.delta}` : String(r.delta),
    r.itemUnit,
    r.stockBefore,
    r.stockAfter,
    r.operator,
    r.cost !== null ? r.cost.toFixed(2) : "",
    r.note,
    r.revoked ? "已撤销" : "正常",
  ]);

  const csvBody = [header, ...rows]
    .map((line) => line.map(escapeCsvCell).join(","))
    .join("\r\n");

  // Add UTF-8 BOM so Microsoft Excel displays Chinese characters cleanly
  const content = `\uFEFF${csvBody}`;
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="office-inventory-${dateStamp}.csv"`,
    },
  });
}
