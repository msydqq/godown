import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "办公室小仓库 · 办公用品与饮料库存管理",
  description: "轻量级办公室内部办公用品、饮料与零食自助领用及库存管理系统",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
