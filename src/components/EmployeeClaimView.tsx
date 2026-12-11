"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  type DashboardStats,
  type Item,
} from "@/lib/types";
import { ImageLightbox } from "./ImageLightbox";
import { ItemThumbnail } from "./ItemThumbnail";
import { QrCodeModal } from "./QrCodeModal";

const EMPLOYEE_NAME_KEY = "godown_employee_name";

interface EmployeeClaimViewProps {
  initialItems: Item[];
  initialStats: DashboardStats;
}

export function EmployeeClaimView({
  initialItems,
  initialStats,
}: EmployeeClaimViewProps) {
  const [items, setItems] = useState<Item[]>(initialItems);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("全部");
  const [loading, setLoading] = useState(false);

  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [employeeName, setEmployeeName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(EMPLOYEE_NAME_KEY);
    if (saved) setEmployeeName(saved);
  }, []);

  const fetchItems = useCallback(async (q: string, cat: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (cat !== "全部") params.set("category", cat);
      const res = await fetch(`/api/items?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          items: Item[];
          stats: DashboardStats;
        };
        setItems(data.items);
        setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchItems(search, category);
    }, 180);
    return () => clearTimeout(timer);
  }, [search, category, fetchItems]);

  const openClaimModal = (item: Item) => {
    setSelectedItem(item);
    setQuantity(1);
    setNote("");
    setErrorMsg("");
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!employeeName.trim()) {
      setErrorMsg("请先填写你的姓名，下次会自动记住");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/items/${selectedItem.id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "OUT",
          quantity,
          operator: employeeName.trim(),
          note: note.trim(),
        }),
      });
      const data = (await res.json()) as { item?: Item; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "领用登记失败，请重试");
        return;
      }

      window.localStorage.setItem(EMPLOYEE_NAME_KEY, employeeName.trim());
      setSelectedItem(null);
      setToast(
        `已登记：${employeeName.trim()} 领用 ${selectedItem.name} × ${quantity} ${selectedItem.unit}`,
      );
      setTimeout(() => setToast(""), 3500);
      await fetchItems(search, category);
    } catch {
      setErrorMsg("网络异常，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">办公室小仓库</h1>
              <p className="text-xs text-slate-500">饮料零食 · 办公用品自助领用</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <QrCode className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">扫码贴纸</span>
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" />
              <span>行政管理</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-5">
        {toast && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        <section className="mb-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <p className="text-xs text-slate-500">在架物资</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stats.totalItems}
              <span className="ml-1 text-xs font-normal text-slate-400">种</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <p className="text-xs text-slate-500">今日领用</p>
            <p className="mt-1 text-xl font-bold text-blue-600">
              {stats.todayOutCount}
              <span className="ml-1 text-xs font-normal text-slate-400">次</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <p className="text-xs text-slate-500">库存偏低</p>
            <p
              className={`mt-1 text-xl font-bold ${
                stats.lowStockCount > 0 ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {stats.lowStockCount}
              <span className="ml-1 text-xs font-normal text-slate-400">种</span>
            </p>
          </div>
        </section>

        <section className="mb-5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索饮料、零食、文具或存放位置..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {["全部", ...CATEGORIES].map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {loading && items.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            正在加载物资清单...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-sm font-medium text-slate-600">没有找到匹配的物品</p>
            <p className="mt-1 text-xs text-slate-400">
              可以切换分类或清空搜索关键词试试
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isOut = item.stock === 0;
              const isLow = item.stock > 0 && item.stock <= item.minStock;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition hover:shadow-md ${
                    isOut
                      ? "border-rose-200 bg-rose-50/30"
                      : isLow
                        ? "border-amber-200"
                        : "border-slate-200/80"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <ItemThumbnail
                          src={item.imageUrl}
                          alt={item.name}
                          size="lg"
                          onPreview={(src, alt) =>
                            setPreviewImage({ src, alt })
                          }
                        />
                        <div>
                          <h2 className="font-semibold text-slate-900">
                            {item.name}
                          </h2>
                          <span className="mt-0.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            {item.category}
                          </span>
                        </div>
                      </div>

                      {isOut ? (
                        <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                          已缺货
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          余量偏低
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          库存充足
                        </span>
                      )}
                    </div>

                    {item.location && (
                      <p className="mt-3 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.location}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-xs text-slate-400">当前剩余</p>
                      <p
                        className={`text-2xl font-bold leading-tight ${
                          isOut
                            ? "text-rose-600"
                            : isLow
                              ? "text-amber-600"
                              : "text-slate-900"
                        }`}
                      >
                        {item.stock}
                        <span className="ml-1 text-sm font-normal text-slate-500">
                          {item.unit}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => openClaimModal(item)}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    >
                      {isOut ? "等待补货" : "登记领用"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ItemThumbnail
                  src={selectedItem.imageUrl}
                  alt={selectedItem.name}
                  size="md"
                  onPreview={(src, alt) => setPreviewImage({ src, alt })}
                />
                <div>
                  <h3 className="font-bold text-slate-900">
                    {selectedItem.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    当前剩余 {selectedItem.stock} {selectedItem.unit}
                    {selectedItem.location ? ` · ${selectedItem.location}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleClaim} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  领用数量（{selectedItem.unit}）
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={selectedItem.stock}
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.floor(Number(e.target.value) || 1);
                      setQuantity(
                        Math.min(Math.max(val, 1), selectedItem.stock),
                      );
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 text-center text-lg font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(selectedItem.stock, q + 1))
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  {[1, 2, 3, 5]
                    .filter((n) => n <= selectedItem.stock)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuantity(n)}
                        className={`rounded-lg px-3 py-1 text-xs font-medium ${
                          quantity === n
                            ? "bg-blue-100 text-blue-700"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {n} {selectedItem.unit}
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  领用人姓名 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="输入你的名字（本机自动记住）"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  备注（选填）
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：客户接待 / 部门周会"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
                  {errorMsg}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "提交中..." : "确认领用"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal open={qrOpen} onClose={() => setQrOpen(false)} />

      <ImageLightbox
        src={previewImage?.src ?? null}
        alt={previewImage?.alt ?? ""}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
