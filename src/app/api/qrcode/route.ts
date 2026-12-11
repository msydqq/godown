import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";

export async function GET(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get("url")?.trim();
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    return NextResponse.json(
      { error: "请提供有效的 http/https 链接" },
      { status: 400 },
    );
  }

  try {
    const svg = await QRCode.toString(targetUrl, {
      type: "svg",
      margin: 2,
      width: 280,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });
    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "二维码生成失败" }, { status: 500 });
  }
}
