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
