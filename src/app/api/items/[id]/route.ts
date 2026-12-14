import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { softDeleteItem, updateItem } from "@/lib/db";
import { CATEGORIES, type Category } from "@/lib/types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "无效的物品 ID" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      category?: string;
      unit?: string;
      minStock?: number;
      location?: string;
      usage?: string;
      imageUrl?: string;
    };

    const name = body.name?.trim() || "";
    if (!name) {
      return NextResponse.json({ error: "物品名称不能为空" }, { status: 400 });
    }

    const category: Category = (CATEGORIES as readonly string[]).includes(
      body.category || "",
    )
      ? (body.category as Category)
      : "其他";
    const minStock = Math.floor(Number(body.minStock ?? 5));
    if (!Number.isFinite(minStock) || minStock < 0) {
      return NextResponse.json({ error: "预警值不能为负数" }, { status: 400 });
    }

    const imageUrl = body.imageUrl?.trim() || "";
    if (
      imageUrl &&
      !imageUrl.startsWith("/api/uploads/") &&
      !/^https?:\/\//i.test(imageUrl)
    ) {
      return NextResponse.json({ error: "图片地址格式无效" }, { status: 400 });
    }

    const updated = updateItem(itemId, {
      name,
      category,
      unit: body.unit?.trim() || "个",
      minStock,
      location: body.location?.trim() || "",
      usage: body.usage?.trim() || "",
      imageUrl,
    });

    if (!updated) {
      return NextResponse.json({ error: "物品不存在" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json({ error: "请求参数格式错误" }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "无效的物品 ID" }, { status: 400 });
  }

  const deleted = softDeleteItem(itemId);
  if (!deleted) {
    return NextResponse.json({ error: "物品不存在或已停用" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
