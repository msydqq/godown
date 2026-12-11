import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { changeStock } from "@/lib/db";
import { sendLowStockAlert } from "@/lib/notify";
import type { RecordType } from "@/lib/types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "无效的物品 ID" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      type?: RecordType;
      quantity?: number;
      operator?: string;
      cost?: number | null;
      note?: string;
    };

    const type = body.type;
    if (type !== "IN" && type !== "OUT" && type !== "ADJUST") {
      return NextResponse.json({ error: "无效的库存操作类型" }, { status: 400 });
    }

    const quantity = Math.floor(Number(body.quantity));
    if (!Number.isFinite(quantity)) {
      return NextResponse.json({ error: "数量格式不正确" }, { status: 400 });
    }

    let operator = body.operator?.trim() || "";

    if (type === "IN" || type === "ADJUST") {
      const admin = await getCurrentAdmin();
      if (!admin) {
        return NextResponse.json(
          { error: "此操作仅限管理员执行，请先登录" },
          { status: 401 },
        );
      }
      if (!operator) {
        operator = admin.displayName;
      }
    } else {
      if (!operator) {
        return NextResponse.json(
          { error: "请填写领用人姓名" },
          { status: 400 },
        );
      }
    }

    const cost =
      type === "IN" &&
      body.cost !== undefined &&
      body.cost !== null &&
      String(body.cost) !== ""
        ? Number(body.cost)
        : null;
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      return NextResponse.json({ error: "金额格式不正确" }, { status: 400 });
    }

    const result = changeStock({
      itemId,
      type,
      quantity,
      operator,
      cost,
      note: body.note?.trim() || "",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }

    if (result.triggeredLowStock) {
      void sendLowStockAlert(result.item);
    }

    return NextResponse.json({
      item: result.item,
      record: result.record,
    });
  } catch {
    return NextResponse.json({ error: "请求参数格式错误" }, { status: 400 });
  }
}
