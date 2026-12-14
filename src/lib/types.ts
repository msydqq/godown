export const CATEGORIES = [
  "饮料",
  "零食",
  "办公文具",
  "日常耗材",
  "其他",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type RecordType = "IN" | "OUT" | "ADJUST";

export interface AdminUser {
  id: number;
  username: string;
  displayName: string;
}

export interface Item {
  id: number;
  name: string;
  category: Category;
  unit: string;
  stock: number;
  minStock: number;
  location: string;
  usage: string;
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockRecord {
  id: number;
  itemId: number;
  itemName: string;
  itemUnit: string;
  itemCategory: Category;
  type: RecordType;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  operator: string;
  cost: number | null;
  note: string;
  revoked: boolean;
  createdAt: string;
}

export interface DashboardStats {
  totalItems: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  todayOutCount: number;
  monthPurchaseCost: number;
}

export interface CategoryRecordSummary {
  category: Category;
  inCount: number;
  inQty: number;
  outCount: number;
  outQty: number;
  adjustCount: number;
  inCost: number;
  totalCount: number;
}

export interface ItemRecordSummary {
  itemId: number;
  itemName: string;
  itemCategory: Category;
  itemUnit: string;
  inCount: number;
  inQty: number;
  outCount: number;
  outQty: number;
  adjustDelta: number;
  inCost: number;
  totalCount: number;
}

export interface RecordSummary {
  totalCount: number;
  inCount: number;
  inTotalQty: number;
  inTotalCost: number;
  outCount: number;
  outTotalQty: number;
  adjustCount: number;
  byCategory: CategoryRecordSummary[];
  byItem: ItemRecordSummary[];
}
