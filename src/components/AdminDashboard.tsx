"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ClipboardCopy,
  History,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  Scale,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import {
  getDatePresetRange,
  getStockStatus,
  stockLevelPercent,
  suggestRestockQty,
  type DatePreset,
} from "@/lib/stock";
import {
  CATEGORIES,
  type AdminUser,
  type DashboardStats,
  type Item,
  type RecordSummary,
  type StockRecord,
} from "@/lib/types";
import {
  ItemDetailModal,
  ItemFormModal,
  PasswordModal,
  StockActionModal,
} from "./AdminModals";
import { ImageLightbox } from "./ImageLightbox";
import { ItemThumbnail } from "./ItemThumbnail";
import { RecordsPanel, type RecordViewMode } from "./RecordsPanel";
import {
  ConfirmDialog,
  ToastViewport,
  useToasts,
  type ConfirmOptions,
} from "./ui";

type AdminTab = "items" | "restock" | "records";
type StatusFilter = "all" | "low" | "out";
type SortMode =
  | "default"
  | "name-asc"
  | "name-desc"
  | "stock-asc"
  | "stock-desc"
  | "updated";

interface AdminDashboardProps {
  admin: AdminUser;
  initialItems: Item[];
  initialStats: DashboardStats;
  initialRecords: StockRecord[];
  initialRecordSummary: RecordSummary;
}

function StatusBadge({ item }: { item: Item }) {
  const status = getStockStatus(item);
  if (status === "out") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
        已缺货
      </span>
    );
  }
  if (status === "low") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        <AlertTriangle className="h-3 w-3" />
        需补货
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
      正常
    </span>
  );
}

function StockBar({ item }: { item: Item }) {
  const status = getStockStatus(item);
  const pct = stockLevelPercent(item);
  const barColor =
    status === "out"
      ? "bg-rose-500"
      : status === "low"
        ? "bg-amber-500"
        : "bg-emerald-500";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function AdminDashboard({
  admin,
  initialItems,
  initialStats,
  initialRecords,
  initialRecordSummary,
}: AdminDashboardProps) {
  const router = useRouter();
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();

  const [tab, setTab] = useState<AdminTab>("items");
  const [allItems, setAllItems] = useState<Item[]>(initialItems);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [records, setRecords] = useState<StockRecord[]>(initialRecords);
  const [recordSummary, setRecordSummary] =
    useState<RecordSummary>(initialRecordSummary);
  const [recordsLoading, setRecordsLoading] = useState(false);

  // 物品筛选与排序（本地实时响应，零延迟）
  const [itemSearch, setItemSearch] = useState("");
  const [itemCategory, setItemCategory] = useState("全部");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("default");

  // 历史记录视图与筛选（支持时间段 + 分类 + 类型 + 关键词）
  const [recordViewMode, setRecordViewMode] =
    useState<RecordViewMode>("detail");
  const [recordType, setRecordType] = useState("ALL");
  const [recordCategory, setRecordCategory] = useState("全部");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [recordSearch, setRecordSearch] = useState("");

  // 弹窗与交互状态
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);
  const [stockModal, setStockModal] = useState<{
    mode: "IN" | "OUT" | "ADJUST";
    item: Item;
  } | null>(null);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [confirmOptions, setConfirmOptions] = useState<ConfirmOptions | null>(
    null,
  );
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const [copiedRestock, setCopiedRestock] = useState(false);

  const itemSearchRef = useRef<HTMLInputElement | null>(null);
  const recordSearchRef = useRef<HTMLInputElement | null>(null);

  const refreshItems = useCallback(async () => {
    const res = await fetch("/api/items", { cache: "no-store" });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as {
        items: Item[];
        stats: DashboardStats;
      };
      setAllItems(data.items);
      setStats(data.stats);
    }
  }, [router]);

  const refreshRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const params = new URLSearchParams();
      if (recordType !== "ALL") params.set("type", recordType);
      if (recordCategory !== "全部") params.set("category", recordCategory);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (recordSearch.trim()) params.set("search", recordSearch.trim());

      const res = await fetch(`/api/records?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          records: StockRecord[];
          summary: RecordSummary;
        };
        setRecords(data.records);
        setRecordSummary(data.summary);
      }
    } finally {
      setRecordsLoading(false);
    }
  }, [recordType, recordCategory, startDate, endDate, recordSearch, router]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshItems(), refreshRecords()]);
  }, [refreshItems, refreshRecords]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshRecords();
    }, 160);
    return () => clearTimeout(timer);
  }, [refreshRecords]);

  // 快捷键 "/" 快速聚焦当前页签的搜索框
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (
        itemModalOpen ||
        detailItem ||
        stockModal ||
        pwdOpen ||
        confirmOptions ||
        previewImage
      ) {
        return;
      }
      const target =
        tab === "items"
          ? itemSearchRef.current
          : tab === "records"
            ? recordSearchRef.current
            : null;
      if (target) {
        e.preventDefault();
        target.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, itemModalOpen, detailItem, stockModal, pwdOpen, confirmOptions, previewImage]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 全部: allItems.length };
    for (const c of CATEGORIES) counts[c] = 0;
    for (const item of allItems) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [allItems]);

  const existingLocations = useMemo(() => {
    const set = new Set<string>();
    for (const item of allItems) {
      if (item.location.trim()) set.add(item.location.trim());
    }
    return Array.from(set);
  }, [allItems]);

  const lowStockItems = useMemo(() => {
    return allItems
      .filter((item) => item.minStock > 0 && item.stock <= item.minStock)
      .sort((a, b) => {
        if ((a.stock === 0) !== (b.stock === 0)) return a.stock === 0 ? -1 : 1;
        return a.stock - a.minStock - (b.stock - b.minStock);
      });
  }, [allItems]);

  const visibleItems = useMemo(() => {
    const kw = itemSearch.trim().toLowerCase();
    const filtered = allItems.filter((item) => {
      if (itemCategory !== "全部" && item.category !== itemCategory) {
        return false;
      }
      const status = getStockStatus(item);
      if (statusFilter === "low" && status === "ok") return false;
      if (statusFilter === "out" && status !== "out") return false;
      if (kw) {
        const matchName = item.name.toLowerCase().includes(kw);
        const matchLoc = item.location.toLowerCase().includes(kw);
        const matchCat = item.category.toLowerCase().includes(kw);
        const matchUsage = (item.usage || "").toLowerCase().includes(kw);
        if (!matchName && !matchLoc && !matchCat && !matchUsage) return false;
      }
      return true;
    });

    if (sortMode === "name-asc") {
      return [...filtered].sort((a, b) =>
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
      );
    }
    if (sortMode === "name-desc") {
      return [...filtered].sort((a, b) =>
        b.name.localeCompare(a.name, "zh-CN", { numeric: true }),
      );
    }
    if (sortMode === "stock-asc") {
      return [...filtered].sort((a, b) => a.stock - b.stock);
    }
    if (sortMode === "stock-desc") {
      return [...filtered].sort((a, b) => b.stock - a.stock);
    }
    if (sortMode === "updated") {
      return [...filtered].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
    }
    return filtered;
  }, [allItems, itemSearch, itemCategory, statusFilter, sortMode]);

  const toggleNameSort = () => {
    setSortMode((prev) => (prev === "name-asc" ? "name-desc" : "name-asc"));
  };

  const toggleStockSort = () => {
    setSortMode((prev) => (prev === "stock-asc" ? "stock-desc" : "stock-asc"));
  };

  const hasActiveItemFilter =
    itemSearch.trim() !== "" ||
    itemCategory !== "全部" ||
    statusFilter !== "all";

  const resetItemFilters = () => {
    setItemSearch("");
    setItemCategory("全部");
    setStatusFilter("all");
  };

  const handleDatePresetSelect = (preset: Exclude<DatePreset, "custom">) => {
    setDatePreset(preset);
    const range = getDatePresetRange(preset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const resetRecordFilters = () => {
    setRecordType("ALL");
    setRecordCategory("全部");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setRecordSearch("");
  };

  // 撤销指定流水记录（供 Toast 快捷撤销 & 历史记录页撤销共用）
  const executeRevoke = useCallback(
    async (recordId: number, itemName: string) => {
      try {
        const res = await fetch(`/api/records/${recordId}/revoke`, {
          method: "POST",
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          pushToast(data.error || "撤销失败", { variant: "error" });
          return;
        }
        pushToast(`已撤销并恢复库存：${itemName}`, { variant: "info" });
        await refreshAll();
      } catch {
        pushToast("网络异常，撤销失败", { variant: "error" });
      }
    },
    [pushToast, refreshAll],
  );

  const requestDeleteItem = (item: Item) => {
    setConfirmOptions({
      title: "停用物品",
      message: (
        <>
          确定要停用 <strong className="text-slate-900">{item.name}</strong>{" "}
          吗？停用后不会出现在库存列表中，但历史出入库记录仍会完整保留。
        </>
      ),
      confirmLabel: "确认停用",
      danger: true,
      onConfirm: async () => {
        const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
        if (!res.ok) {
          pushToast("停用失败，请重试", { variant: "error" });
          return;
        }
        pushToast(`已停用物品：${item.name}`, { variant: "info" });
        await refreshAll();
      },
    });
  };

  const requestRevokeRecord = (rec: StockRecord) => {
    const rollbackText =
      rec.delta > 0 ? `-${rec.delta}` : `+${Math.abs(rec.delta)}`;
    setConfirmOptions({
      title: "撤销流水记录",
      message: (
        <>
          确定要撤销这条记录吗？系统将把{" "}
          <strong className="text-slate-900">{rec.itemName}</strong> 的库存回滚{" "}
          <strong className="text-slate-900">
            {rollbackText} {rec.itemUnit}
          </strong>
          。
        </>
      ),
      confirmLabel: "确认撤销",
      danger: true,
      onConfirm: async () => {
        await executeRevoke(rec.id, rec.itemName);
      },
    });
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
        const suggest = suggestRestockQty(item);
        return `${idx + 1}. ${item.name}：当前 ${item.stock} ${item.unit}（预警 ${item.minStock}），建议补货 ${suggest} ${item.unit}${item.location ? ` [${item.location}]` : ""}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedRestock(true);
      setTimeout(() => setCopiedRestock(false), 2000);
      pushToast("待补货清单已复制，可直接粘贴到采购群");
    } catch {
      pushToast("浏览器未允许自动复制，请检查剪贴板权限", {
        variant: "error",
      });
    }
  };

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                办公室小仓库
              </h1>
              <p className="text-xs text-slate-500">
                管理员：{admin.displayName}（{admin.username}）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPwdOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              改密码
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        {/* 顶部 4 张可点击 KPI 卡片 */}
        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setTab("items");
              setStatusFilter("all");
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-slate-300 hover:shadow-sm"
          >
            <p className="text-xs text-slate-500">在管物品 / 总库存</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalItems}
              <span className="ml-1 text-xs font-normal text-slate-400">
                种 · 共 {stats.totalUnits} 件
              </span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab("restock")}
            className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:shadow-sm ${
              stats.lowStockCount > 0
                ? "border-amber-300/80 hover:border-amber-400"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <p className="text-xs text-slate-500">待补货预警</p>
            <p
              className={`mt-1.5 text-2xl font-bold tabular-nums ${
                stats.lowStockCount > 0 ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {stats.lowStockCount}
              <span className="ml-1 text-xs font-normal text-slate-400">
                种（已缺货 {stats.outOfStockCount}）
              </span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("records");
              setRecordType("OUT");
              handleDatePresetSelect("today");
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
          >
            <p className="text-xs text-slate-500">今日出库登记</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-blue-600">
              {stats.todayOutCount}
              <span className="ml-1 text-xs font-normal text-slate-400">次</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("records");
              setRecordType("IN");
              handleDatePresetSelect("month");
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-emerald-300 hover:shadow-sm"
          >
            <p className="text-xs text-slate-500">本月采购开销</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              ¥{stats.monthPurchaseCost.toFixed(2)}
            </p>
          </button>
        </section>

        {/* 主导航与右侧操作 */}
        <nav className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab("items")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === "items"
                  ? "bg-slate-900 text-white shadow-xs"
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
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShoppingCart className="h-4 w-4" />
              待补货清单
              {stats.lowStockCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                  {stats.lowStockCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("records")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === "records"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <History className="h-4 w-4" />
              历史出入库
            </button>
          </div>

          {tab === "items" && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              新增物品
            </button>
          )}

          {tab === "restock" && lowStockItems.length > 0 && (
            <button
              type="button"
              onClick={handleCopyRestockList}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
            >
              {copiedRestock ? (
                <>
                  <Check className="h-4 w-4" />
                  已复制清单
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-4 w-4" />
                  复制采购清单
                </>
              )}
            </button>
          )}
        </nav>

        {/* ==================== Tab 1: 物品库存 ==================== */}
        {tab === "items" && (
          <section className="space-y-4">
            <div className="space-y-2.5">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={itemSearchRef}
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="搜索物品名称、分类、位置或用途…（按 / 快速搜索）"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  />
                  {itemSearch && (
                    <button
                      type="button"
                      onClick={() => setItemSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="清空搜索"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as StatusFilter)
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                    aria-label="按库存状态筛选"
                  >
                    <option value="all">全部状态</option>
                    <option value="low">仅看需补货</option>
                    <option value="out">仅看已缺货</option>
                  </select>

                  <div className="relative flex items-center">
                    <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                    <select
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      className="rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                      aria-label="排序方式"
                    >
                      <option value="default">默认排序</option>
                      <option value="name-asc">名称 A → Z</option>
                      <option value="name-desc">名称 Z → A</option>
                      <option value="stock-asc">库存从低到高</option>
                      <option value="stock-desc">库存从高到低</option>
                      <option value="updated">最近更新优先</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {["全部", ...CATEGORIES].map((cat) => {
                  const active = itemCategory === cat;
                  const count = categoryCounts[cat] ?? 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setItemCategory(cat)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.2 text-[11px] tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                <Package className="mx-auto h-9 w-9 text-slate-300" />
                <p className="mt-2.5 text-sm font-semibold text-slate-700">
                  {hasActiveItemFilter
                    ? "没有找到符合条件的物品"
                    : "还没有添加任何物品"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {hasActiveItemFilter
                    ? "可以调整关键词、分类或库存状态筛选"
                    : "点击下方按钮录入办公室的第一件饮料或办公用品"}
                </p>
                <div className="mt-4">
                  {hasActiveItemFilter ? (
                    <button
                      type="button"
                      onClick={resetItemFilters}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      清空全部筛选
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setItemModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Plus className="h-4 w-4" />
                      新增第一件物品
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* 桌面端表格：明显分割线 + 清晰斑马底色 + 移除快捷加减 */}
                <div className="hidden overflow-x-auto rounded-2xl border border-slate-300/90 bg-white shadow-xs md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-3.5 font-semibold">
                          <button
                            type="button"
                            onClick={toggleNameSort}
                            className={`inline-flex cursor-pointer items-center gap-1 transition hover:text-slate-800 ${
                              sortMode === "name-asc" || sortMode === "name-desc"
                                ? "text-blue-600"
                                : ""
                            }`}
                            title="点击按物品名称排序"
                          >
                            <span>物品</span>
                            {sortMode === "name-asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : sortMode === "name-desc" ? (
                              <ArrowDown className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                            )}
                          </button>
                        </th>
                        <th className="px-4 py-3.5 font-semibold">分类 / 位置</th>
                        <th className="w-44 px-4 py-3.5 font-semibold">
                          <button
                            type="button"
                            onClick={toggleStockSort}
                            className={`inline-flex cursor-pointer items-center gap-1 transition hover:text-slate-800 ${
                              sortMode === "stock-asc" || sortMode === "stock-desc"
                                ? "text-blue-600"
                                : ""
                            }`}
                            title="点击按当前库存排序"
                          >
                            <span>当前库存</span>
                            {sortMode === "stock-asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : sortMode === "stock-desc" ? (
                              <ArrowDown className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                            )}
                          </button>
                        </th>
                        <th className="px-4 py-3.5 font-semibold">状态</th>
                        <th className="px-4 py-3.5 text-right font-semibold">
                          操作
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleItems.map((item) => (
                        <tr
                          key={item.id}
                          className="odd:bg-white even:bg-slate-50/55 transition hover:bg-blue-50/35"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <ItemThumbnail
                                src={item.imageUrl}
                                alt={item.name}
                                size="md"
                                onPreview={(src, alt) =>
                                  setPreviewImage({ src, alt })
                                }
                              />
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setDetailItem(item)}
                                  className="block max-w-full cursor-pointer truncate text-left font-semibold text-slate-900 transition hover:text-blue-600 hover:underline"
                                  title="点击查看物品详细信息"
                                >
                                  {item.name}
                                </button>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  预警线 {item.minStock} {item.unit}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="rounded-md border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 text-xs text-slate-600">
                              {item.category}
                            </span>
                            {item.location && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                                <span className="truncate">{item.location}</span>
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="space-y-1.5">
                              <div className="flex items-baseline gap-1">
                                <span className="text-lg font-bold tabular-nums text-slate-900">
                                  {item.stock}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {item.unit}
                                </span>
                              </div>
                              <StockBar item={item} />
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <StatusBadge item={item} />
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStockModal({ mode: "IN", item })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/70 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                              >
                                <PackagePlus className="h-3.5 w-3.5" />
                                入库
                              </button>
                              <button
                                type="button"
                                disabled={item.stock === 0}
                                onClick={() =>
                                  setStockModal({ mode: "OUT", item })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200/70 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <PackageMinus className="h-3.5 w-3.5" />
                                出库
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setStockModal({ mode: "ADJUST", item })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200/70 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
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
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
                                title="编辑资料"
                                aria-label={`编辑 ${item.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteItem(item)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                title="停用物品"
                                aria-label={`停用 ${item.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* 移动端卡片列表：明显边框与内部分隔线，移除快捷加减 */}
                <div className="space-y-3.5 md:hidden">
                  {visibleItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <ItemThumbnail
                            src={item.imageUrl}
                            alt={item.name}
                            size="lg"
                            onPreview={(src, alt) =>
                              setPreviewImage({ src, alt })
                            }
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="block max-w-full cursor-pointer truncate text-left font-semibold text-slate-900 transition hover:text-blue-600 hover:underline"
                            >
                              {item.name}
                            </button>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                {item.category}
                              </span>
                              {item.location && (
                                <span className="truncate text-[11px] text-slate-400">
                                  {item.location}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <StatusBadge item={item} />
                      </div>

                      <div className="mt-3.5 space-y-2 border-y border-slate-200 py-3">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="text-xl font-bold tabular-nums text-slate-900">
                              {item.stock}
                            </span>{" "}
                            <span className="text-xs text-slate-500">
                              {item.unit}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400">
                            预警线 {item.minStock} {item.unit}
                          </span>
                        </div>
                        <StockBar item={item} />
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex flex-1 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStockModal({ mode: "IN", item })}
                            className="flex-1 rounded-xl border border-emerald-200/70 bg-emerald-50 py-2 text-xs font-semibold text-emerald-700"
                          >
                            入库
                          </button>
                          <button
                            type="button"
                            disabled={item.stock === 0}
                            onClick={() => setStockModal({ mode: "OUT", item })}
                            className="flex-1 rounded-xl border border-blue-200/70 bg-blue-50 py-2 text-xs font-semibold text-blue-700 disabled:opacity-40"
                          >
                            出库
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStockModal({ mode: "ADJUST", item })
                            }
                            className="flex-1 rounded-xl border border-amber-200/70 bg-amber-50 py-2 text-xs font-semibold text-amber-800"
                          >
                            校准
                          </button>
                        </div>

                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setItemModalOpen(true);
                            }}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="编辑"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteItem(item)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="停用"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* ==================== Tab 2: 待补货清单 ==================== */}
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
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {lowStockItems.map((item) => {
                  const isOut = item.stock === 0;
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xs ${
                        isOut ? "border-rose-300" : "border-amber-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <ItemThumbnail
                            src={item.imageUrl}
                            alt={item.name}
                            size="lg"
                            onPreview={(src, alt) =>
                              setPreviewImage({ src, alt })
                            }
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailItem(item)}
                                className="cursor-pointer truncate text-left font-semibold text-slate-900 transition hover:text-blue-600 hover:underline"
                                title="点击查看物品详细信息"
                              >
                                {item.name}
                              </button>
                              <StatusBadge item={item} />
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              当前{" "}
                              <strong className="tabular-nums text-rose-600">
                                {item.stock} {item.unit}
                              </strong>{" "}
                              / 预警 {item.minStock} {item.unit}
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
                          className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          补货
                        </button>
                      </div>

                      <StockBar item={item} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== Tab 3: 历史出入库 ==================== */}
        {tab === "records" && (
          <RecordsPanel
            records={records}
            summary={recordSummary}
            viewMode={recordViewMode}
            onViewModeChange={setRecordViewMode}
            recordType={recordType}
            onRecordTypeChange={setRecordType}
            recordCategory={recordCategory}
            onRecordCategoryChange={setRecordCategory}
            datePreset={datePreset}
            startDate={startDate}
            endDate={endDate}
            onDatePresetSelect={handleDatePresetSelect}
            onStartDateChange={(val) => {
              setDatePreset("custom");
              setStartDate(val);
            }}
            onEndDateChange={(val) => {
              setDatePreset("custom");
              setEndDate(val);
            }}
            recordSearch={recordSearch}
            onRecordSearchChange={setRecordSearch}
            onResetFilters={resetRecordFilters}
            onRequestRevoke={requestRevokeRecord}
            searchInputRef={recordSearchRef}
            loading={recordsLoading}
          />
        )}
      </main>

      <ItemDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onStockAction={(mode, item) => setStockModal({ mode, item })}
        onEdit={(item) => {
          setEditingItem(item);
          setItemModalOpen(true);
        }}
        onPreviewImage={(src, alt) => setPreviewImage({ src, alt })}
      />

      <ItemFormModal
        open={itemModalOpen}
        editingItem={editingItem}
        existingLocations={existingLocations}
        onClose={() => setItemModalOpen(false)}
        onSaved={(msg) => {
          setItemModalOpen(false);
          pushToast(msg);
          void refreshAll();
        }}
      />

      <StockActionModal
        mode={stockModal?.mode ?? null}
        item={stockModal?.item ?? null}
        onClose={() => setStockModal(null)}
        onSuccess={({ message, record }) => {
          const itemName = stockModal?.item.name || "物品";
          setStockModal(null);
          pushToast(message, {
            action: record
              ? {
                  label: "撤销",
                  onClick: () => void executeRevoke(record.id, itemName),
                }
              : undefined,
          });
          void refreshAll();
        }}
      />

      <PasswordModal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        onSuccess={(msg) => {
          setPwdOpen(false);
          pushToast(msg);
        }}
      />

      <ConfirmDialog
        options={confirmOptions}
        onClose={() => setConfirmOptions(null)}
      />

      <ImageLightbox
        src={previewImage?.src ?? null}
        alt={previewImage?.alt ?? ""}
        onClose={() => setPreviewImage(null)}
      />

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
