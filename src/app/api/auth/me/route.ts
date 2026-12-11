import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { updateAdminPassword } from "@/lib/db";

export async function GET() {
  const user = await getCurrentAdmin();
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await getCurrentAdmin();
  if (!user) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const currentPassword = body.currentPassword || "";
    const newPassword = body.newPassword || "";

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "新密码长度至少为 6 位" },
        { status: 400 },
      );
    }

    const result = updateAdminPassword(user.id, currentPassword, newPassword);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "请求参数错误" }, { status: 400 });
  }
}
