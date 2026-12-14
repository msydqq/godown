import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { createItem, getDashboardStats, listItems } from "@/lib/db";
import { CATEGORIES, type Category } from "@/lib/types";

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search") || undefined;
  const category = searchParams.get("category") || undefined;
  const lowStockOnly = searchParams.get("lowStockOnly") === "true";

  const items = listItems({ search, category, lowStockOnly });
  const stats = getDashboardStats();
  return NextResponse.json({ items, stats });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      category?: string;
      unit?: string;
      stock?: number;
      minStock?: number;
      location?: string;
      usage?: string;
      imageUrl?: string;
      cost?: number | null;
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
    const unit = body.unit?.trim() || "个";
    const stock = Number.isFinite(Number(body.stock))
      ? Math.floor(Number(body.stock))
      : 0;
    const minStock = Number.isFinite(Number(body.minStock))
      ? Math.floor(Number(body.minStock))
      : 5;

    if (stock < 0 || minStock < 0) {
      return NextResponse.json(
        { error: "库存数量和预警值不能为负数" },
        { status: 400 },
      );
    }

    const cost =
      body.cost !== undefined && body.cost !== null && String(body.cost) !== ""
        ? Number(body.cost)
        : null;
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      return NextResponse.json({ error: "采购金额格式不正确" }, { status: 400 });
    }

    const imageUrl = body.imageUrl?.trim() || "";
    if (
      imageUrl &&
      !imageUrl.startsWith("/api/uploads/") &&
      !/^https?:\/\//i.test(imageUrl)
    ) {
      return NextResponse.json({ error: "图片地址格式无效" }, { status: 400 });
    }

    const item = createItem(
      {
        name,
        category,
        unit,
        stock,
        minStock,
        location: body.location?.trim() || "",
        usage: body.usage?.trim() || "",
        imageUrl,
        cost,
      },
      admin.displayName,
    );

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "请求参数格式错误" }, { status: 400 });
  }
}
