import type { Item } from "./types";

export type StockStatus = "out" | "low" | "ok";

export function getStockStatus(item: Pick<Item, "stock" | "minStock">): StockStatus {
  if (item.minStock <= 0) return "ok";
  if (item.stock <= 0) return "out";
  if (item.stock <= item.minStock) return "low";
  return "ok";
}

/** 建议补货量：补到预警线的 2 倍（至少比预警线多 5，且不少于 10） */
export function suggestRestockQty(item: Pick<Item, "stock" | "minStock">): number {
  const target = Math.max(item.minStock * 2, item.minStock + 5, 10);
  return Math.max(target - item.stock, 1);
}

/** 库存条百分比：以预警线 2 倍作为“满格” */
export function stockLevelPercent(item: Pick<Item, "stock" | "minStock">): number {
  const full = Math.max(item.minStock * 2, 1);
  return Math.max(0, Math.min(100, Math.round((item.stock / full) * 100)));
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export type DatePreset = "all" | "today" | "7d" | "month" | "lastMonth" | "30d" | "custom";

export function getDatePresetRange(preset: Exclude<DatePreset, "custom">): {
  startDate: string;
  endDate: string;
} {
  if (preset === "all") return { startDate: "", endDate: "" };
  const now = new Date();
  const today = toDateKey(now);

  if (preset === "today") {
    return { startDate: today, endDate: today };
  }
  if (preset === "7d") {
    const start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { startDate: toDateKey(start), endDate: today };
  }
  if (preset === "30d") {
    const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    return { startDate: toDateKey(start), endDate: today };
  }
  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: toDateKey(start), endDate: today };
  }
  // lastMonth
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 0);
  return { startDate: toDateKey(start), endDate: toDateKey(end) };
}

/** 把 "YYYY-MM-DD HH:MM:SS" 格式化为“今天 14:03 / 昨天 09:10 / 12-01 08:00 / 2025-12-01” */
export function formatRecordTime(raw: string): string {
  const [datePart, timePart = ""] = raw.split(" ");
  const hm = timePart.slice(0, 5);
  const now = new Date();
  const today = toDateKey(now);
  const yesterday = toDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  if (datePart === today) return `今天 ${hm}`;
  if (datePart === yesterday) return `昨天 ${hm}`;
  if (datePart.startsWith(`${now.getFullYear()}-`)) return `${datePart.slice(5)} ${hm}`;
  return datePart;
}
