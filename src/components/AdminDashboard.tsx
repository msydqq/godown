"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  ClipboardCopy,
  History,
  KeyRound,
  LogOut,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  ShoppingCart,
  Store,
  Trash2,
} from "lucide-react";
import {
  CATEGORIES,
  type AdminUser,
  type DashboardStats,
  type Item,
  type StockRecord,
} from "@/lib/types";
import {
  ItemFormModal,
  PasswordModal,
  StockActionModal,
} from "./AdminModals";
import { ImageLightbox } from "./ImageLightbox";
import { ItemThumbnail } from "./ItemThumbnail";
import { QrCodeModal } from "./QrCodeModal";

type AdminTab = "items" | "restock" | "records";

interface AdminDashboardProps {
  admin: AdminUser;
  initialItems: Item[];
  initialStats: DashboardStats;
  initialRecords: StockRecord[];
}

const RECORD_TYPE_META = {
  IN: { label: "采购补货", badge: "bg-emerald-50 text-emerald-700" },
  OUT: { label: "员工领用", badge: "bg-blue-50 text-blue-700" },
  ADJUST: { label: "盘点校准", badge: "bg-amber-50 text-amber-800" },
} as const;

export function AdminDashboard({
  admin,
  initialItems,
  initialStats,
  initialRecords,
}: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("items");
  const [items, setItems] = useState<Item[]>(initialItems);
  const [lowStockItems, setLowStockItems] = useState<Item[]>(() =>
    initialItems.filter((item) => item.stock <= item.minStock),
  );
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [records, setRecords] = useState<StockRecord[]>(initialRecords);

  const [itemSearch, setItemSearch] = useState("");
  const [itemCategory, setItemCategory] = useState("全部");
  const [recordType, setRecordType] = useState("ALL");
  const [recordSearch, setRecordSearch] = useState("");

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [stockModal, setStockModal] = useState<{
    mode: "IN" | "ADJUST";
    item: Item;
  } | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const refreshItems = useCallback(async () => {
    const params = new URLSearchParams();
    if (itemSearch.trim()) params.set("search", itemSearch.trim());
    if (itemCategory !== "全部") params.set("category", itemCategory);
    const res = await fetch(`/api/items?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { items: Item[]; stats: DashboardStats };
      setItems(data.items);
      setStats(data.stats);
    }
  }, [itemSearch, itemCategory]);

  const refreshRecords = useCallback(async () => {
    const params = new URLSearchParams();
    if (recordType !== "ALL") params.set("type", recordType);
    if (recordSearch.trim()) params.set("search", recordSearch.trim());
    const res = await fetch(`/api/records?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { records: StockRecord[] };
      setRecords(data.records);
    }
  }, [recordType, recordSearch]);

  const refreshLowStock = useCallback(async () => {
    const res = await fetch("/api/items?lowStockOnly=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { items: Item[] };
      setLowStockItems(data.items);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshItems(), refreshLowStock(), refreshRecords()]);
  }, [refreshItems, refreshLowStock, refreshRecords]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshItems();
    }, 180);
    return () => clearTimeout(timer);
  }, [refreshItems]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshRecords();
    }, 180);
    return () => clearTimeout(timer);
  }, [refreshRecords]);

  const handleDeleteItem = async (item: Item) => {
    if (!window.confirm(`确定要停用“${item.name}”吗？历史流水仍会保留。`)) {
      return;
    }
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`已停用物品：${item.name}`);
      await refreshAll();
    }
  };

  const handleRevokeRecord = async (rec: StockRecord) => {
    if (
      !window.confirm(
        `确定要撤销这条记录吗？系统将把“${rec.itemName}”的库存回滚 ${rec.delta > 0 ? -rec.delta : `+${-rec.delta}`} ${rec.itemUnit}。`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/records/${rec.id}/revoke`, {
      method: "POST",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      window.alert(data.error || "撤销失败");
      return;
    }
    showToast(`已撤销流水并恢复库存：${rec.itemName}`);
    await refreshAll();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleCopyRestockList = async () => {
    if (lowStockItems.length === 0) return;
    const lines = [
      `【办公室物资待补货清单】（${new Date().toLocaleDateString("zh-CN")}）`,
      ...lowStockItems.map((item, idx) => {
        const suggest = Math.max(item.minStock * 2 - item.stock, item.minStock || 5);
        return `${idx + 1}. ${item.name}：当前 ${item.stock} ${item.unit}（预警 ${item.minStock}），建议补货 ${suggest} ${item.unit}${item.location ? ` [${item.location}]` : ""}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("待补货清单已复制，可直接粘贴到采购群");
    } catch {
      window.alert("浏览器不允许自动复制，请手动选择复制");
    }
  };

  const exportUrl = `/api/records/export?type=${encodeURIComponent(recordType)}&search=${encodeURIComponent(recordSearch.trim())}`;

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                行政库存管理台
              </h1>
              <p className="text-xs text-slate-500">
                当前登录：{admin.displayName}（{admin.username}）
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Store className="h-4 w-4 text-slate-500" />
              员工领用页
            </Link>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <QrCode className="h-4 w-4 text-slate-500" />
              扫码贴纸
            </button>
            <button
              type="button"
              onClick={() => setPwdOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-4 w-4 text-slate-500" />
              改密码
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        {toast && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">在管物品 / 总库存</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {stats.totalItems}
              <span className="ml-1 text-xs font-normal text-slate-400">
                种 · 共 {stats.totalUnits} 件
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTab("restock")}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition hover:border-amber-300"
          >
            <p className="text-xs text-slate-500">待补货预警</p>
            <p
              className={`mt-1.5 text-2xl font-bold ${
                stats.lowStockCount > 0 ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {stats.lowStockCount}
              <span className="ml-1 text-xs font-normal text-slate-400">
                种（已缺货 {stats.outOfStockCount}）
              </span>
            </p>
          </button>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">今日领用登记</p>
            <p className="mt-1.5 text-2xl font-bold text-blue-600">
              {stats.todayOutCount}
              <span className="ml-1 text-xs font-normal text-slate-400">次</span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">本月采购开销</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              ¥{stats.monthPurchaseCost.toFixed(2)}
            </p>
          </div>
        </section>

        <nav className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("items")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === "items"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Package className="h-4 w-4" />
              物品库存
            </button>
            <button
              type="button"
              onClick={() => setTab("restock")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === "restock"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShoppingCart className="h-4 w-4" />
              待补货清单
              {stats.lowStockCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {stats.lowStockCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("records")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === "records"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <History className="h-4 w-4" />
              出入库流水
            </button>
          </div>

          {tab === "items" && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              新增物品
            </button>
          )}

          {tab === "restock" && lowStockItems.length > 0 && (
            <button
              type="button"
              onClick={handleCopyRestockList}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700"
            >
              <ClipboardCopy className="h-4 w-4" />
              复制采购清单
            </button>
          )}

          {tab === "records" && (
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <ArrowDownToLine className="h-4 w-4" />
              导出 Excel (CSV)
            </a>
          )}
        </nav>

        {tab === "items" && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="搜索物品名称或位置..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {["全部", ...CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setItemCategory(cat)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium ${
                      itemCategory === cat
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">物品</th>
                    <th className="px-4 py-3 font-medium">分类 / 位置</th>
                    <th className="px-4 py-3 font-medium">当前库存</th>
                    <th className="px-4 py-3 font-medium">预警线</th>
                    <th className="px-4 py-3 font-medium">状态</th>
                    <th className="px-4 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const isOut = item.stock === 0;
                    const isLow = item.stock > 0 && item.stock <= item.minStock;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <ItemThumbnail
                              src={item.imageUrl}
                              alt={item.name}
                              size="sm"
                              onPreview={(src, alt) =>
                                setPreviewImage({ src, alt })
                              }
                            />
                            <span className="font-semibold text-slate-900">
                              {item.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            {item.category}
                          </span>
                          {item.location && (
                            <p className="mt-1 text-xs text-slate-400">
                              {item.location}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {item.stock}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            {item.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {item.minStock} {item.unit}
                        </td>
                        <td className="px-4 py-3">
                          {isOut ? (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                              已缺货
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              需补货
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                              正常
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setStockModal({ mode: "IN", item })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                            >
                              <PackagePlus className="h-3.5 w-3.5" />
                              补货
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setStockModal({ mode: "ADJUST", item })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                            >
                              <Scale className="h-3.5 w-3.5" />
                              校准
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setItemModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              title="编辑资料"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="停用物品"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-sm text-slate-400"
                      >
                        暂无符合条件的物品
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "restock" && (
          <section>
            {lowStockItems.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 py-14 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="mt-2 font-semibold text-emerald-900">
                  所有物资库存都很充足
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  当前没有低于预警线的物品需要补货
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {lowStockItems.map((item) => {
                  const suggested = Math.max(
                    item.minStock * 2 - item.stock,
                    item.minStock || 5,
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex items-center gap-3">
                        <ItemThumbnail
                          src={item.imageUrl}
                          alt={item.name}
                          size="md"
                          onPreview={(src, alt) =>
                            setPreviewImage({ src, alt })
                          }
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-slate-900">
                              {item.name}
                            </h3>
                            {item.stock === 0 && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                已缺货
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            当前{" "}
                            <strong className="text-rose-600">
                              {item.stock} {item.unit}
                            </strong>{" "}
                            / 预警 {item.minStock} {item.unit} · 建议补货{" "}
                            <strong className="text-slate-800">
                              {suggested} {item.unit}
                            </strong>
                          </p>
                          {item.location && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              位置：{item.location}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStockModal({ mode: "IN", item })}
                        className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        立即补货
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === "records" && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="搜索物品名、领用人或备注..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5">
                {[
                  { key: "ALL", label: "全部流水" },
                  { key: "OUT", label: "员工领用" },
                  { key: "IN", label: "采购补货" },
                  { key: "ADJUST", label: "盘点校准" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRecordType(opt.key)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                      recordType === opt.key
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">时间</th>
                    <th className="px-4 py-3 font-medium">物品</th>
                    <th className="px-4 py-3 font-medium">类型</th>
                    <th className="px-4 py-3 font-medium">变动</th>
                    <th className="px-4 py-3 font-medium">变动前后</th>
                    <th className="px-4 py-3 font-medium">操作/领用人</th>
                    <th className="px-4 py-3 font-medium">金额 / 备注</th>
                    <th className="px-4 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((rec) => {
                    const meta = RECORD_TYPE_META[rec.type];
                    return (
                      <tr
                        key={rec.id}
                        className={rec.revoked ? "bg-slate-50/70 opacity-60" : ""}
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {rec.createdAt}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {rec.itemName}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 font-bold ${
                            rec.delta > 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {rec.delta > 0 ? `+${rec.delta}` : rec.delta}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            {rec.itemUnit}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {rec.stockBefore} → {rec.stockAfter}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {rec.operator}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {rec.cost !== null && (
                            <span className="mr-1.5 font-semibold text-slate-800">
                              ¥{rec.cost.toFixed(2)}
                            </span>
                          )}
                          <span>{rec.note || "-"}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {rec.revoked ? (
                            <span className="text-xs text-slate-400">已撤销</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRevokeRecord(rec)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              撤销
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {records.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-12 text-center text-sm text-slate-400"
                      >
                        暂无出入库流水记录
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <ItemFormModal
        open={itemModalOpen}
        editingItem={editingItem}
        onClose={() => setItemModalOpen(false)}
        onSaved={(msg) => {
          setItemModalOpen(false);
          showToast(msg);
          void refreshAll();
        }}
      />

      <StockActionModal
        mode={stockModal?.mode ?? null}
        item={stockModal?.item ?? null}
        onClose={() => setStockModal(null)}
        onSuccess={(msg) => {
          setStockModal(null);
          showToast(msg);
          void refreshAll();
        }}
      />

      <QrCodeModal open={qrOpen} onClose={() => setQrOpen(false)} />

      <PasswordModal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        onSuccess={(msg) => {
          setPwdOpen(false);
          showToast(msg);
        }}
      />

      <ImageLightbox
        src={previewImage?.src ?? null}
        alt={previewImage?.alt ?? ""}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
