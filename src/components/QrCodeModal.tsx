"use client";

import { useEffect, useState } from "react";
import { Printer, QrCode, X } from "lucide-react";

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export function QrCodeModal({ open, onClose }: QrCodeModalProps) {
  const [targetUrl, setTargetUrl] = useState("");

  useEffect(() => {
    if (open && typeof window !== "undefined") {
      setTargetUrl(window.location.origin);
    }
  }, [open]);

  if (!open) return null;

  const isValidUrl = /^https?:\/\//i.test(targetUrl.trim());
  const qrSrc = isValidUrl
    ? `/api/qrcode?url=${encodeURIComponent(targetUrl.trim())}`
    : "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="no-print mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <QrCode className="h-5 w-5 text-blue-600" />
            <span>扫码领用贴纸</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="no-print mb-4">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            员工扫码访问地址（部署到内网时请填局域网 IP，如 http://192.168.1.10:3000）
          </label>
          <input
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="http://192.168.x.x:3000"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-lg font-bold text-slate-900">办公室小仓库</p>
          <p className="mt-1 text-sm text-slate-500">
            茶水间饮料 / 零食 / 办公用品 · 微信扫码自助领用
          </p>
          <div className="my-4 flex justify-center">
            {qrSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrSrc}
                alt="自助领用二维码"
                className="h-56 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
              />
            ) : (
              <div className="flex h-56 w-56 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-400">
                请输入有效的 http/https 地址
              </div>
            )}
          </div>
          <p className="break-all text-xs text-slate-400">{targetUrl}</p>
        </div>

        <div className="no-print mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            关闭
          </button>
          <button
            type="button"
            disabled={!isValidUrl}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            打印贴纸
          </button>
        </div>
      </div>
    </div>
  );
}
