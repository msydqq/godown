"use client";

import type { RefObject } from "react";
import {
  ArrowDownToLine,
  BarChart3,
  Calendar,
  FileSpreadsheet,
  History,
  List,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  formatRecordTime,
  getDatePresetRange,
  type DatePreset,
} from "@/lib/stock";
import {
  CATEGORIES,
  type RecordSummary,
  type StockRecord,
} from "@/lib/types";

export type RecordViewMode = "detail" | "summary";

const RECORD_TYPE_META = {
  IN: { label: "采购入库", badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/70" },
  OUT: { label: "出库消耗", badge: "bg-blue-50 text-blue-700 border border-blue-200/70" },
  ADJUST: { label: "盘点校准", badge: "bg-amber-50 text-amber-800 border border-amber-200/70" },
} as const;

const DATE_PRESETS: Array<{ key: Exclude<DatePreset, "custom">; label: string }> = [
  { key: "all", label: "全部时间" },
  { key: "today", label: "今天" },
  { key: "7d", label: "近 7 天" },
  { key: "month", label: "本月" },
  { key: "lastMonth", label: "上月" },
  { key: "30d", label: "近 30 天" },
];

interface RecordsPanelProps {
  records: StockRecord[];
  summary: RecordSummary;
  viewMode: RecordViewMode;
  onViewModeChange: (mode: RecordViewMode) => void;
  recordType: string;
  onRecordTypeChange: (type: string) => void;
  recordCategory: string;
  onRecordCategoryChange: (category: string) => void;
  datePreset: DatePreset;
  startDate: string;
  endDate: string;
  onDatePresetSelect: (preset: Exclude<DatePreset, "custom">) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  recordSearch: string;
  onRecordSearchChange: (val: string) => void;
  onResetFilters: () => void;
  onRequestRevoke: (rec: StockRecord) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  loading?: boolean;
}

export function RecordsPanel({
  records,
  summary,
  viewMode,
  onViewModeChange,
  recordType,
  onRecordTypeChange,
  recordCategory,
  onRecordCategoryChange,
  datePreset,
  startDate,
  endDate,
  onDatePresetSelect,
  onStartDateChange,
  onEndDateChange,
  recordSearch,
  onRecordSearchChange,
  onResetFilters,
  onRequestRevoke,
  searchInputRef,
  loading = false,
}: RecordsPanelProps) {
  const buildExportUrl = (mode: "detail" | "summary") => {
    const params = new URLSearchParams();
    params.set("mode", mode);
    if (recordType !== "ALL") params.set("type", recordType);
    if (recordCategory !== "全部") params.set("category", recordCategory);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (recordSearch.trim()) params.set("search", recordSearch.trim());
    return `/api/records/export?${params.toString()}`;
  };

  const hasFilters =
    recordType !== "ALL" ||
    recordCategory !== "全部" ||
    startDate !== "" ||
    endDate !== "" ||
    recordSearch.trim() !== "";

  return (
    <section className="space-y-4">
      {/* 筛选条件面板：时间预设 + 起止日期 + 分类 + 类型 + 搜索 */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              时间：
            </span>
            {DATE_PRESETS.map((p) => {
              const active = datePreset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onDatePresetSelect(p.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              aria-label="开始日期"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <span className="text-slate-400">至</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              aria-label="结束日期"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <span className="mr-1 text-xs font-medium text-slate-500">分类：</span>
          {["全部", ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onRecordCategoryChange(cat)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                recordCategory === cat
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {cat === "全部" ? "全部分类" : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={recordSearch}
              onChange={(e) => onRecordSearchChange(e.target.value)}
              placeholder="搜索物品名、位置、操作人或备注…（按 / 快速搜索）"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            {recordSearch && (
              <button
                type="button"
                onClick={() => onRecordSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="清空搜索"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "ALL", label: "全部类型" },
              { key: "IN", label: "采购入库" },
              { key: "OUT", label: "出库消耗" },
              { key: "ADJUST", label: "盘点校准" },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onRecordTypeChange(opt.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  recordType === opt.key
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}

            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                重置
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 当前筛选区间的 4 格简明统计条 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 px-4 py-3">
          <p className="text-xs text-emerald-700">区间累计入库</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-800">
            +{summary.inTotalQty}
            <span className="ml-1.5 text-xs font-normal text-emerald-700/80">
              件（{summary.inCount} 笔）
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 px-4 py-3">
          <p className="text-xs text-blue-700">区间累计出库</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-blue-800">
            -{summary.outTotalQty}
            <span className="ml-1.5 text-xs font-normal text-blue-700/80">
              件（{summary.outCount} 笔）
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">区间采购金额</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            ¥{summary.inTotalCost.toFixed(2)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">有效记录笔数</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {summary.totalCount}
            <span className="ml-1.5 text-xs font-normal text-slate-400">
              笔（含校准 {summary.adjustCount} 笔）
            </span>
          </p>
        </div>
      </div>

      {/* 视图切换（简明汇总 / 详细明细） + 按当前筛选条件导出 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => onViewModeChange("summary")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              viewMode === "summary"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            简明汇总
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("detail")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              viewMode === "detail"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            详细明细（{records.length}）
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildExportUrl("summary")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4" />
            导出简明汇总 (CSV)
          </a>
          <a
            href={buildExportUrl("detail")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <ArrowDownToLine className="h-4 w-4" />
            导出详细明细 (CSV)
          </a>
        </div>
      </div>

      {/* ==================== 视图 A: 简明汇总 ==================== */}
      {viewMode === "summary" && (
        <div className={`space-y-4 ${loading ? "opacity-60" : ""}`}>
          {summary.totalCount === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
              <BarChart3 className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2.5 text-sm font-medium text-slate-600">
                当前筛选条件下暂无有效出入库统计
              </p>
            </div>
          ) : (
            <>
              {/* 按分类简明卡片 */}
              {summary.byCategory.length > 0 && (
                <div>
                  <h3 className="mb-2.5 text-xs font-semibold text-slate-500">
                    按分类汇总（点击分类可查看对应明细）
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {summary.byCategory.map((cat) => (
                      <button
                        key={cat.category}
                        type="button"
                        onClick={() => {
                          onRecordCategoryChange(cat.category);
                          onViewModeChange("detail");
                        }}
                        className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">
                            {cat.category}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {cat.totalCount} 笔
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                          <div>
                            <p className="text-slate-400">入库</p>
                            <p className="mt-0.5 font-bold tabular-nums text-emerald-600">
                              +{cat.inQty}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">出库</p>
                            <p className="mt-0.5 font-bold tabular-nums text-blue-600">
                              -{cat.outQty}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">采购额</p>
                            <p className="mt-0.5 font-bold tabular-nums text-slate-800">
                              ¥{cat.inCost.toFixed(0)}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 按物品简明汇总表 */}
              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-500">
                  按物品简明汇总（共 {summary.byItem.length} 种物品发生变动）
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-300/80 bg-white shadow-xs">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">物品名称</th>
                        <th className="px-4 py-3 font-semibold">分类</th>
                        <th className="px-4 py-3 font-semibold">累计入库</th>
                        <th className="px-4 py-3 font-semibold">累计出库</th>
                        <th className="px-4 py-3 font-semibold">校准净变动</th>
                        <th className="px-4 py-3 font-semibold">采购总金额</th>
                        <th className="px-4 py-3 text-right font-semibold">
                          有效笔数
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {summary.byItem.map((it) => (
                        <tr
                          key={it.itemId}
                          className="odd:bg-white even:bg-slate-50/50 hover:bg-blue-50/35"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {it.itemName}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                              {it.itemCategory}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-emerald-600">
                            {it.inQty > 0 ? `+${it.inQty} ${it.itemUnit}` : "-"}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-blue-600">
                            {it.outQty > 0 ? `-${it.outQty} ${it.itemUnit}` : "-"}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-600">
                            {it.adjustDelta === 0
                              ? "-"
                              : `${it.adjustDelta > 0 ? `+${it.adjustDelta}` : it.adjustDelta} ${it.itemUnit}`}
                          </td>
                          <td className="px-4 py-3 font-medium tabular-nums text-slate-800">
                            {it.inCost > 0 ? `¥${it.inCost.toFixed(2)}` : "-"}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                            {it.totalCount} 笔
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== 视图 B: 详细明细 ==================== */}
      {viewMode === "detail" && (
        <div className={loading ? "opacity-60" : ""}>
          {records.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
              <History className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2.5 text-sm font-medium text-slate-600">
                当前筛选条件下暂无出入库明细
              </p>
            </div>
          ) : (
            <>
              {/* 桌面端明细表格 */}
              <div className="hidden overflow-x-auto rounded-2xl border border-slate-300/80 bg-white shadow-xs md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">时间</th>
                      <th className="px-4 py-3 font-semibold">物品 / 分类</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">类型</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">变动</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">变动前后</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">操作人</th>
                      <th className="w-44 whitespace-nowrap px-4 py-3 font-semibold">
                        金额 / 备注
                      </th>
                      <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {records.map((rec) => {
                      const meta = RECORD_TYPE_META[rec.type];
                      return (
                        <tr
                          key={rec.id}
                          className={
                            rec.revoked
                              ? "bg-slate-50/80 opacity-55"
                              : "odd:bg-white even:bg-slate-50/45 hover:bg-blue-50/35"
                          }
                        >
                          <td
                            className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500"
                            title={rec.createdAt}
                          >
                            {formatRecordTime(rec.createdAt)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {rec.itemName}
                            </p>
                            <span className="mt-0.5 inline-block text-[11px] text-slate-400">
                              {rec.itemCategory}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 font-bold tabular-nums ${
                              rec.delta > 0
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {rec.delta > 0 ? `+${rec.delta}` : rec.delta}{" "}
                            <span className="text-xs font-normal text-slate-400">
                              {rec.itemUnit}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500">
                            {rec.stockBefore} → {rec.stockAfter}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                            {rec.operator}
                          </td>
                          <td className="max-w-[180px] px-4 py-3 text-xs text-slate-500">
                            <div
                              className="flex items-center gap-1.5"
                              title={rec.note || undefined}
                            >
                              {rec.cost !== null && (
                                <span className="shrink-0 font-semibold tabular-nums text-slate-800">
                                  ¥{rec.cost.toFixed(2)}
                                </span>
                              )}
                              <span className="truncate">{rec.note || "-"}</span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {rec.revoked ? (
                              <span className="text-xs text-slate-400">
                                已撤销
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onRequestRevoke(rec)}
                                className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                撤销
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 移动端明细卡片 */}
              <div className="space-y-3 md:hidden">
                {records.map((rec) => {
                  const meta = RECORD_TYPE_META[rec.type];
                  return (
                    <div
                      key={rec.id}
                      className={`rounded-2xl border border-slate-300/90 bg-white p-3.5 shadow-xs ${
                        rec.revoked ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                          <span className="truncate font-semibold text-slate-900">
                            {rec.itemName}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold tabular-nums ${
                            rec.delta > 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {rec.delta > 0 ? `+${rec.delta}` : rec.delta}{" "}
                          {rec.itemUnit}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {rec.itemCategory} · 库存 {rec.stockBefore} →{" "}
                          {rec.stockAfter}
                        </span>
                        <span className="tabular-nums text-slate-400">
                          {formatRecordTime(rec.createdAt)}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
                        <div className="truncate text-slate-500">
                          <span className="mr-2 text-slate-600">
                            {rec.operator}
                          </span>
                          {rec.cost !== null && (
                            <span className="mr-1.5 font-semibold text-slate-800">
                              ¥{rec.cost.toFixed(2)}
                            </span>
                          )}
                          <span>{rec.note || ""}</span>
                        </div>
                        {rec.revoked ? (
                          <span className="shrink-0 text-slate-400">已撤销</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRequestRevoke(rec)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            撤销
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export { getDatePresetRange };
