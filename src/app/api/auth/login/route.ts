import { NextResponse } from "next/server";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth";
import { authenticateAdmin } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const username = body.username?.trim() || "";
    const password = body.password || "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "请输入账号和密码" },
        { status: 400 },
      );
    }

    const user = authenticateAdmin(username, password);
    if (!user) {
      return NextResponse.json(
        { error: "账号或密码错误" },
        { status: 401 },
      );
    }

    const token = createSessionToken(user);
    const response = NextResponse.json({ user });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "登录请求格式错误" }, { status: 400 });
  }
}
