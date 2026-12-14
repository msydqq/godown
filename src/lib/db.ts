import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword, verifyPassword } from "./auth";
import {
  CATEGORIES,
  type AdminUser,
  type Category,
  type CategoryRecordSummary,
  type DashboardStats,
  type Item,
  type ItemRecordSummary,
  type RecordSummary,
  type RecordType,
  type StockRecord,
} from "./types";

type SqlParam = string | number | null;

interface ItemRow {
  id: number;
  name: string;
  category: string;
  unit: string;
  stock: number;
  min_stock: number;
  location: string;
  usage: string | null;
  image_url: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface RecordRow {
  id: number;
  item_id: number;
  item_name: string;
  item_unit: string;
  item_category: string;
  type: RecordType;
  delta: number;
  stock_before: number;
  stock_after: number;
  operator: string;
  cost: number | null;
  note: string;
  revoked: number;
  created_at: string;
}

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  display_name: string;
}

const globalForDb = globalThis as unknown as { __godownDb?: DatabaseSync };

function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data", "inventory.db");
}

function mapItem(row: ItemRow): Item {
  const category = (CATEGORIES as readonly string[]).includes(row.category)
    ? (row.category as Category)
    : "其他";
  return {
    id: row.id,
    name: row.name,
    category,
    unit: row.unit,
    stock: row.stock,
    minStock: row.min_stock,
    location: row.location,
    usage: row.usage || "",
    imageUrl: row.image_url || "",
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecord(row: RecordRow): StockRecord {
  const itemCategory = (CATEGORIES as readonly string[]).includes(
    row.item_category,
  )
    ? (row.item_category as Category)
    : "其他";
  return {
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name,
    itemUnit: row.item_unit,
    itemCategory,
    type: row.type,
    delta: row.delta,
    stockBefore: row.stock_before,
    stockAfter: row.stock_after,
    operator: row.operator,
    cost: row.cost,
    note: row.note,
    revoked: row.revoked === 1,
    createdAt: row.created_at,
  };
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '其他',
      unit TEXT NOT NULL DEFAULT '个',
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      min_stock INTEGER NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
      location TEXT NOT NULL DEFAULT '',
      usage TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES items(id),
      type TEXT NOT NULL CHECK (type IN ('IN', 'OUT', 'ADJUST')),
      delta INTEGER NOT NULL,
      stock_before INTEGER NOT NULL,
      stock_after INTEGER NOT NULL,
      operator TEXT NOT NULL,
      cost REAL,
      note TEXT NOT NULL DEFAULT '',
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_items_active_category ON items(is_active, category);
    CREATE INDEX IF NOT EXISTS idx_records_created_at ON records(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_records_item_id ON records(item_id);
  `);

  // 自动兼容旧版数据库：补齐 image_url 与 usage 字段
  const columns = db.prepare("PRAGMA table_info(items)").all() as Array<{
    name: string;
  }>;
  if (!columns.some((col) => col.name === "image_url")) {
    db.exec("ALTER TABLE items ADD COLUMN image_url TEXT NOT NULL DEFAULT ''");
  }
  if (!columns.some((col) => col.name === "usage")) {
    db.exec("ALTER TABLE items ADD COLUMN usage TEXT NOT NULL DEFAULT ''");
  }

  const userCount = db
    .prepare("SELECT COUNT(*) as count FROM users")
    .get() as { count: number };
  if (userCount.count === 0) {
    const username = process.env.ADMIN_USERNAME?.trim() || "admin";
    const password = process.env.ADMIN_PASSWORD?.trim() || "admin123";
    const displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || "行政管理员";
    db.prepare(
      "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
    ).run(username, hashPassword(password), displayName);
  }

  const itemCount = db
    .prepare("SELECT COUNT(*) as count FROM items")
    .get() as { count: number };
  if (itemCount.count === 0) {
    seedInitialItems(db);
  }
}

function seedInitialItems(db: DatabaseSync): void {
  const sampleItems: Array<{
    name: string;
    category: Category;
    unit: string;
    stock: number;
    minStock: number;
    location: string;
  }> = [
    {
      name: "无糖可乐 330ml",
      category: "饮料",
      unit: "罐",
      stock: 18,
      minStock: 10,
      location: "茶水间冰箱上层",
    },
    {
      name: "东方树叶茉莉花茶",
      category: "饮料",
      unit: "瓶",
      stock: 6,
      minStock: 10,
      location: "茶水间冰箱中层",
    },
    {
      name: "农夫山泉矿泉水",
      category: "饮料",
      unit: "瓶",
      stock: 24,
      minStock: 12,
      location: "茶水间饮水区",
    },
    {
      name: "挂耳黑咖啡",
      category: "饮料",
      unit: "包",
      stock: 30,
      minStock: 10,
      location: "茶水间咖啡角",
    },
    {
      name: "每日坚果",
      category: "零食",
      unit: "袋",
      stock: 15,
      minStock: 8,
      location: "零食架 1 层",
    },
    {
      name: "苏打饼干",
      category: "零食",
      unit: "盒",
      stock: 3,
      minStock: 5,
      location: "零食架 2 层",
    },
    {
      name: "A4 打印纸 70g",
      category: "日常耗材",
      unit: "包",
      stock: 4,
      minStock: 5,
      location: "打印区下柜",
    },
    {
      name: "黑色中性笔 0.5mm",
      category: "办公文具",
      unit: "支",
      stock: 22,
      minStock: 10,
      location: "行政文具柜 A 格",
    },
    {
      name: "便利贴 76×76mm",
      category: "办公文具",
      unit: "本",
      stock: 12,
      minStock: 5,
      location: "行政文具柜 B 格",
    },
    {
      name: "抽纸（3层）",
      category: "日常耗材",
      unit: "包",
      stock: 14,
      minStock: 8,
      location: "储物间货架",
    },
  ];

  const insertItem = db.prepare(
    `INSERT INTO items (name, category, unit, stock, min_stock, location, image_url)
     VALUES (?, ?, ?, ?, ?, ?, '')`,
  );
  const insertRecord = db.prepare(
    `INSERT INTO records (item_id, type, delta, stock_before, stock_after, operator, note)
     VALUES (?, 'IN', ?, 0, ?, '系统初始化', '初始示例库存')`,
  );

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const item of sampleItems) {
      const res = insertItem.run(
        item.name,
        item.category,
        item.unit,
        item.stock,
        item.minStock,
        item.location,
      );
      insertRecord.run(Number(res.lastInsertRowid), item.stock, item.stock);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__godownDb) {
    const dbPath = getDatabasePath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    globalForDb.__godownDb = db;
  }
  return globalForDb.__godownDb;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors if transaction already ended
    }
    throw err;
  }
}

export function authenticateAdmin(
  username: string,
  password: string,
): AdminUser | null {
  const db = getDb();
  const user = db
    .prepare(
      "SELECT id, username, password_hash, display_name FROM users WHERE username = ?",
    )
    .get(username) as UserRow | undefined;
  if (!user) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
  };
}

export function updateAdminPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
): { ok: true } | { ok: false; error: string } {
  const db = getDb();
  const user = db
    .prepare("SELECT id, password_hash FROM users WHERE id = ?")
    .get(userId) as { id: number; password_hash: string } | undefined;
  if (!user) return { ok: false, error: "账号不存在" };
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return { ok: false, error: "当前密码不正确" };
  }
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
    hashPassword(newPassword),
    userId,
  );
  return { ok: true };
}

export function listItems(filters?: {
  search?: string;
  category?: string;
  lowStockOnly?: boolean;
  includeInactive?: boolean;
}): Item[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (!filters?.includeInactive) {
    conditions.push("is_active = 1");
  }
  if (filters?.category && filters.category !== "全部") {
    conditions.push("category = ?");
    params.push(filters.category);
  }
  if (filters?.search?.trim()) {
    conditions.push("(name LIKE ? OR location LIKE ? OR usage LIKE ?)");
    const keyword = `%${filters.search.trim()}%`;
    params.push(keyword, keyword, keyword);
  }
  if (filters?.lowStockOnly) {
    conditions.push("min_stock > 0 AND stock <= min_stock");
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderBy = filters?.lowStockOnly
    ? "ORDER BY (stock = 0) DESC, (stock - min_stock) ASC, id ASC"
    : "ORDER BY category ASC, id DESC";

  const rows = db
    .prepare(`SELECT * FROM items ${whereClause} ${orderBy}`)
    .all(...params) as unknown as ItemRow[];
  return rows.map(mapItem);
}

export function getItemById(id: number): Item | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM items WHERE id = ?")
    .get(id) as ItemRow | undefined;
  return row ? mapItem(row) : null;
}

export function createItem(
  input: {
    name: string;
    category: Category;
    unit: string;
    stock: number;
    minStock: number;
    location: string;
    usage?: string;
    imageUrl?: string;
    cost?: number | null;
  },
  operator: string,
): Item {
  return runInTransaction((db) => {
    const res = db
      .prepare(
        `INSERT INTO items (name, category, unit, stock, min_stock, location, usage, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.name.trim(),
        input.category,
        input.unit.trim() || "个",
        input.stock,
        input.minStock,
        input.location.trim(),
        (input.usage || "").trim(),
        (input.imageUrl || "").trim(),
      );
    const id = Number(res.lastInsertRowid);
    if (input.stock > 0) {
      db.prepare(
        `INSERT INTO records (item_id, type, delta, stock_before, stock_after, operator, cost, note)
         VALUES (?, 'IN', ?, 0, ?, ?, ?, '新增物品初始入库')`,
      ).run(id, input.stock, input.stock, operator, input.cost ?? null);
    }
    const row = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(id) as unknown as ItemRow;
    return mapItem(row);
  });
}

export function updateItem(
  id: number,
  input: {
    name: string;
    category: Category;
    unit: string;
    minStock: number;
    location: string;
    usage?: string;
    imageUrl?: string;
  },
): Item | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM items WHERE id = ? AND is_active = 1")
    .get(id);
  if (!existing) return null;

  db.prepare(
    `UPDATE items
     SET name = ?, category = ?, unit = ?, min_stock = ?, location = ?, usage = ?, image_url = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`,
  ).run(
    input.name.trim(),
    input.category,
    input.unit.trim() || "个",
    input.minStock,
    input.location.trim(),
    (input.usage || "").trim(),
    (input.imageUrl || "").trim(),
    id,
  );

  return getItemById(id);
}

export function softDeleteItem(id: number): boolean {
  const db = getDb();
  const res = db
    .prepare(
      `UPDATE items SET is_active = 0, updated_at = datetime('now', 'localtime')
       WHERE id = ? AND is_active = 1`,
    )
    .run(id);
  return Number(res.changes) > 0;
}

export function changeStock(params: {
  itemId: number;
  type: RecordType;
  quantity: number;
  operator: string;
  cost?: number | null;
  note?: string;
}):
  | { ok: true; item: Item; record: StockRecord; triggeredLowStock: boolean }
  | { ok: false; error: string; status: number } {
  return runInTransaction((db) => {
    const row = db
      .prepare("SELECT * FROM items WHERE id = ? AND is_active = 1")
      .get(params.itemId) as ItemRow | undefined;

    if (!row) {
      return { ok: false, error: "物品不存在或已停用", status: 404 };
    }

    const stockBefore = row.stock;
    let stockAfter = stockBefore;
    let delta = 0;

    if (params.type === "OUT") {
      if (params.quantity <= 0) {
        return { ok: false, error: "出库数量必须大于 0", status: 400 };
      }
      if (stockBefore < params.quantity) {
        return {
          ok: false,
          error: `库存不足，当前仅剩 ${stockBefore} ${row.unit}`,
          status: 409,
        };
      }
      delta = -params.quantity;
      stockAfter = stockBefore - params.quantity;
    } else if (params.type === "IN") {
      if (params.quantity <= 0) {
        return { ok: false, error: "补货数量必须大于 0", status: 400 };
      }
      delta = params.quantity;
      stockAfter = stockBefore + params.quantity;
    } else {
      // ADJUST: quantity represents the target actual stock count
      if (params.quantity < 0) {
        return { ok: false, error: "盘点库存不能为负数", status: 400 };
      }
      stockAfter = params.quantity;
      delta = stockAfter - stockBefore;
      if (delta === 0) {
        return { ok: false, error: "盘点数量与当前库存一致，无需校准", status: 400 };
      }
    }

    db.prepare(
      `UPDATE items SET stock = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`,
    ).run(stockAfter, row.id);

    const recordRes = db
      .prepare(
        `INSERT INTO records (item_id, type, delta, stock_before, stock_after, operator, cost, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        params.type,
        delta,
        stockBefore,
        stockAfter,
        params.operator.trim(),
        params.type === "IN" ? (params.cost ?? null) : null,
        (params.note ?? "").trim(),
      );

    const updatedItemRow = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(row.id) as unknown as ItemRow;
    const recordRow = db
      .prepare(
        `SELECT r.*, i.name AS item_name, i.unit AS item_unit, i.category AS item_category
         FROM records r
         JOIN items i ON i.id = r.item_id
         WHERE r.id = ?`,
      )
      .get(Number(recordRes.lastInsertRowid)) as unknown as RecordRow;

    const item = mapItem(updatedItemRow);
    const triggeredLowStock =
      item.minStock > 0 &&
      stockAfter <= item.minStock &&
      (stockBefore > item.minStock || stockAfter === 0);

    return {
      ok: true,
      item,
      record: mapRecord(recordRow),
      triggeredLowStock,
    };
  });
}

export interface RecordQueryFilters {
  type?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  limit?: number;
}

const DATE_YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function buildRecordWhereClause(
  filters?: RecordQueryFilters,
  extraConditions: string[] = [],
): { whereClause: string; params: SqlParam[] } {
  const conditions: string[] = [...extraConditions];
  const params: SqlParam[] = [];

  if (filters?.type && filters.type !== "ALL") {
    conditions.push("r.type = ?");
    params.push(filters.type);
  }
  if (filters?.category && filters.category !== "全部") {
    conditions.push("i.category = ?");
    params.push(filters.category);
  }
  if (filters?.startDate && DATE_YMD_RE.test(filters.startDate)) {
    conditions.push("date(r.created_at) >= ?");
    params.push(filters.startDate);
  }
  if (filters?.endDate && DATE_YMD_RE.test(filters.endDate)) {
    conditions.push("date(r.created_at) <= ?");
    params.push(filters.endDate);
  }
  if (filters?.search?.trim()) {
    conditions.push(
      "(i.name LIKE ? OR i.category LIKE ? OR i.location LIKE ? OR r.operator LIKE ? OR r.note LIKE ?)",
    );
    const keyword = `%${filters.search.trim()}%`;
    params.push(keyword, keyword, keyword, keyword, keyword);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return { whereClause, params };
}

export function listRecords(filters?: RecordQueryFilters): StockRecord[] {
  const db = getDb();
  const { whereClause, params } = buildRecordWhereClause(filters);
  const limit = Math.min(Math.max(filters?.limit ?? 300, 1), 10000);
  params.push(limit);

  const rows = db
    .prepare(
      `SELECT r.*, i.name AS item_name, i.unit AS item_unit, i.category AS item_category
       FROM records r
       JOIN items i ON i.id = r.item_id
       ${whereClause}
       ORDER BY r.id DESC
       LIMIT ?`,
    )
    .all(...params) as unknown as RecordRow[];

  return rows.map(mapRecord);
}

export function getRecordSummary(filters?: RecordQueryFilters): RecordSummary {
  const db = getDb();
  const { whereClause, params } = buildRecordWhereClause(filters, [
    "r.revoked = 0",
  ]);

  const totalRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN 1 ELSE 0 END), 0) AS in_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN r.delta ELSE 0 END), 0) AS in_total_qty,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN COALESCE(r.cost, 0) ELSE 0 END), 0) AS in_total_cost,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN 1 ELSE 0 END), 0) AS out_count,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN ABS(r.delta) ELSE 0 END), 0) AS out_total_qty,
        COALESCE(SUM(CASE WHEN r.type = 'ADJUST' THEN 1 ELSE 0 END), 0) AS adjust_count
       FROM records r
       JOIN items i ON i.id = r.item_id
       ${whereClause}`,
    )
    .get(...params) as {
    total_count: number;
    in_count: number;
    in_total_qty: number;
    in_total_cost: number;
    out_count: number;
    out_total_qty: number;
    adjust_count: number;
  };

  const categoryRows = db
    .prepare(
      `SELECT
        i.category AS category,
        COUNT(*) AS total_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN 1 ELSE 0 END), 0) AS in_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN r.delta ELSE 0 END), 0) AS in_qty,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN 1 ELSE 0 END), 0) AS out_count,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN ABS(r.delta) ELSE 0 END), 0) AS out_qty,
        COALESCE(SUM(CASE WHEN r.type = 'ADJUST' THEN 1 ELSE 0 END), 0) AS adjust_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN COALESCE(r.cost, 0) ELSE 0 END), 0) AS in_cost
       FROM records r
       JOIN items i ON i.id = r.item_id
       ${whereClause}
       GROUP BY i.category
       ORDER BY (in_qty + out_qty) DESC, total_count DESC`,
    )
    .all(...params) as Array<{
    category: string;
    total_count: number;
    in_count: number;
    in_qty: number;
    out_count: number;
    out_qty: number;
    adjust_count: number;
    in_cost: number;
  }>;

  const itemRows = db
    .prepare(
      `SELECT
        i.id AS item_id,
        i.name AS item_name,
        i.category AS item_category,
        i.unit AS item_unit,
        COUNT(*) AS total_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN 1 ELSE 0 END), 0) AS in_count,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN r.delta ELSE 0 END), 0) AS in_qty,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN 1 ELSE 0 END), 0) AS out_count,
        COALESCE(SUM(CASE WHEN r.type = 'OUT' THEN ABS(r.delta) ELSE 0 END), 0) AS out_qty,
        COALESCE(SUM(CASE WHEN r.type = 'ADJUST' THEN r.delta ELSE 0 END), 0) AS adjust_delta,
        COALESCE(SUM(CASE WHEN r.type = 'IN' THEN COALESCE(r.cost, 0) ELSE 0 END), 0) AS in_cost
       FROM records r
       JOIN items i ON i.id = r.item_id
       ${whereClause}
       GROUP BY i.id
       ORDER BY (out_qty + in_qty) DESC, total_count DESC`,
    )
    .all(...params) as Array<{
    item_id: number;
    item_name: string;
    item_category: string;
    item_unit: string;
    total_count: number;
    in_count: number;
    in_qty: number;
    out_count: number;
    out_qty: number;
    adjust_delta: number;
    in_cost: number;
  }>;

  const normalizeCat = (raw: string): Category =>
    (CATEGORIES as readonly string[]).includes(raw) ? (raw as Category) : "其他";

  const byCategory: CategoryRecordSummary[] = categoryRows.map((row) => ({
    category: normalizeCat(row.category),
    inCount: row.in_count,
    inQty: row.in_qty,
    outCount: row.out_count,
    outQty: row.out_qty,
    adjustCount: row.adjust_count,
    inCost: Number(row.in_cost || 0),
    totalCount: row.total_count,
  }));

  const byItem: ItemRecordSummary[] = itemRows.map((row) => ({
    itemId: row.item_id,
    itemName: row.item_name,
    itemCategory: normalizeCat(row.item_category),
    itemUnit: row.item_unit,
    inCount: row.in_count,
    inQty: row.in_qty,
    outCount: row.out_count,
    outQty: row.out_qty,
    adjustDelta: row.adjust_delta,
    inCost: Number(row.in_cost || 0),
    totalCount: row.total_count,
  }));

  return {
    totalCount: totalRow.total_count,
    inCount: totalRow.in_count,
    inTotalQty: totalRow.in_total_qty,
    inTotalCost: Number(totalRow.in_total_cost || 0),
    outCount: totalRow.out_count,
    outTotalQty: totalRow.out_total_qty,
    adjustCount: totalRow.adjust_count,
    byCategory,
    byItem,
  };
}

export function revokeRecord(
  recordId: number,
): { ok: true; item: Item } | { ok: false; error: string; status: number } {
  return runInTransaction((db) => {
    const rec = db
      .prepare("SELECT * FROM records WHERE id = ?")
      .get(recordId) as
      | { id: number; item_id: number; delta: number; revoked: number }
      | undefined;
    if (!rec) {
      return { ok: false, error: "流水记录不存在", status: 404 };
    }
    if (rec.revoked === 1) {
      return { ok: false, error: "该记录已被撤销", status: 409 };
    }

    const itemRow = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(rec.item_id) as ItemRow | undefined;
    if (!itemRow) {
      return { ok: false, error: "关联物品不存在", status: 404 };
    }

    const newStock = itemRow.stock - rec.delta;
    if (newStock < 0) {
      return {
        ok: false,
        error: "撤销后库存将为负数，请直接通过盘点校准调整库存",
        status: 409,
      };
    }

    db.prepare(
      `UPDATE items SET stock = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`,
    ).run(newStock, itemRow.id);
    db.prepare("UPDATE records SET revoked = 1 WHERE id = ?").run(recordId);

    const updated = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(itemRow.id) as unknown as ItemRow;
    return { ok: true, item: mapItem(updated) };
  });
}

export function getDashboardStats(): DashboardStats {
  const db = getDb();
  const itemAgg = db
    .prepare(
      `SELECT
        COUNT(*) AS total_items,
        COALESCE(SUM(stock), 0) AS total_units,
        COALESCE(SUM(CASE WHEN min_stock > 0 AND stock <= min_stock THEN 1 ELSE 0 END), 0) AS low_stock_count,
        COALESCE(SUM(CASE WHEN min_stock > 0 AND stock = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_count
       FROM items
       WHERE is_active = 1`,
    )
    .get() as {
    total_items: number;
    total_units: number;
    low_stock_count: number;
    out_of_stock_count: number;
  };

  const todayOut = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM records
       WHERE type = 'OUT'
         AND revoked = 0
         AND date(created_at) = date('now', 'localtime')`,
    )
    .get() as { count: number };

  const monthCost = db
    .prepare(
      `SELECT COALESCE(SUM(cost), 0) AS total_cost
       FROM records
       WHERE type = 'IN'
         AND revoked = 0
         AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')`,
    )
    .get() as { total_cost: number };

  return {
    totalItems: itemAgg.total_items,
    totalUnits: itemAgg.total_units,
    lowStockCount: itemAgg.low_stock_count,
    outOfStockCount: itemAgg.out_of_stock_count,
    todayOutCount: todayOut.count,
    monthPurchaseCost: Number(monthCost.total_cost || 0),
  };
}
