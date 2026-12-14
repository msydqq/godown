import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { getRecordSummary, listRecords } from "@/lib/db";

const TYPE_LABEL: Record<string, string> = {
  IN: "采购入库",
  OUT: "出库消耗",
  ADJUST: "盘点校准",
};

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  // Prevent CSV formula injection in Excel for string values
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return `\uFEFF${rows
    .map((line) => line.map(escapeCsvCell).join(","))
    .join("\r\n")}`;
}

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const mode = searchParams.get("mode") === "summary" ? "summary" : "detail";
  const type = searchParams.get("type") || "ALL";
  const category = searchParams.get("category") || "全部";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const search = searchParams.get("search") || undefined;

  const filters = { type, category, startDate, endDate, search, limit: 10000 };

  const rangeLabel =
    startDate && endDate
      ? `${startDate}至${endDate}`
      : startDate
        ? `${startDate}起`
        : endDate
          ? `截至${endDate}`
          : "全部时间";
  const catLabel = category && category !== "全部" ? category : "全部分类";
  const now = new Date();
  const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  let content: string;
  let utf8Filename: string;
  let asciiFilename: string;

  if (mode === "summary") {
    const summary = getRecordSummary(filters);
    const rows: Array<Array<string | number | null | undefined>> = [
      ["统计区间", rangeLabel, "物品分类", catLabel, "操作类型", type === "ALL" ? "全部" : TYPE_LABEL[type] || type],
      [],
      [
        "按分类简明汇总",
        "入库次数",
        "累计入库数量",
        "出库次数",
        "累计出库数量",
        "盘点校准次数",
        "采购总金额(元)",
        "有效记录数",
      ],
      ...summary.byCategory.map((c) => [
        c.category,
        c.inCount,
        c.inQty,
        c.outCount,
        c.outQty,
        c.adjustCount,
        Number(c.inCost.toFixed(2)),
        c.totalCount,
      ]),
      [
        "合计",
        summary.inCount,
        summary.inTotalQty,
        summary.outCount,
        summary.outTotalQty,
        summary.adjustCount,
        Number(summary.inTotalCost.toFixed(2)),
        summary.totalCount,
      ],
      [],
      [
        "按物品简明汇总",
        "分类",
        "单位",
        "入库次数",
        "累计入库",
        "出库次数",
        "累计出库",
        "校准净变动",
        "采购金额(元)",
        "有效记录数",
      ],
      ...summary.byItem.map((it) => [
        it.itemName,
        it.itemCategory,
        it.itemUnit,
        it.inCount,
        it.inQty,
        it.outCount,
        it.outQty,
        it.adjustDelta,
        Number(it.inCost.toFixed(2)),
        it.totalCount,
      ]),
    ];

    content = buildCsv(rows);
    utf8Filename = `出入库汇总_${rangeLabel}_${catLabel}.csv`;
    asciiFilename = `office-inventory-summary-${dateStamp}.csv`;
  } else {
    const records = listRecords(filters);
    const header = [
      "时间",
      "物品名称",
      "分类",
      "操作类型",
      "变动数量",
      "单位",
      "变动前库存",
      "变动后库存",
      "操作人",
      "采购金额(元)",
      "备注",
      "状态",
    ];
    const detailRows = records.map((r) => [
      r.createdAt,
      r.itemName,
      r.itemCategory,
      TYPE_LABEL[r.type] || r.type,
      r.delta,
      r.itemUnit,
      r.stockBefore,
      r.stockAfter,
      r.operator,
      r.cost !== null ? Number(r.cost.toFixed(2)) : "",
      r.note,
      r.revoked ? "已撤销" : "正常",
    ]);

    content = buildCsv([header, ...detailRows]);
    utf8Filename = `出入库明细_${rangeLabel}_${catLabel}.csv`;
    asciiFilename = `office-inventory-detail-${dateStamp}.csv`;
  }

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodeURIComponent(utf8Filename)}`,
    },
  });
}
