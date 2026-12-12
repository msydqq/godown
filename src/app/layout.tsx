import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "办公室小仓库 · 内部库存管理",
  description: "面向办公室管理员的轻量级办公用品、饮料与零食内部库存管理系统",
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
