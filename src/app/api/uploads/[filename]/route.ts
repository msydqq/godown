import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { getUploadsDir } from "@/lib/uploads";

const SAFE_FILENAME_RE = /^[a-f0-9]{16,32}\.(webp|jpg|png)$/;

const CONTENT_TYPE_MAP: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
};

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 });
  }

  const { filename } = await context.params;
  if (!SAFE_FILENAME_RE.test(filename)) {
    return NextResponse.json({ error: "无效的文件名" }, { status: 400 });
  }

  const filePath = path.join(getUploadsDir(), filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "图片不存在" }, { status: 404 });
  }

  const ext = filename.split(".").pop() || "jpg";
  const buffer = fs.readFileSync(filePath);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": CONTENT_TYPE_MAP[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
