"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  MapPin,
  Minus,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  Scale,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { formatBytes, processSquareImage } from "@/lib/image-client";
import { getStockStatus, stockLevelPercent, suggestRestockQty } from "@/lib/stock";
import { CATEGORIES, type Category, type Item, type StockRecord } from "@/lib/types";
import { ImageLightbox } from "./ImageLightbox";
import { ItemThumbnail } from "./ItemThumbnail";
import { Modal, btnSecondary, inputClass } from "./ui";

const UNIT_PRESETS = ["瓶", "罐", "包", "盒", "支", "箱", "袋", "本"];

const NOTE_PRESETS = {
  IN: ["京东采购", "线上采购", "超市采购", "日常补货"],
  OUT: ["茶水间补给", "部门领用", "会议接待", "日常消耗"],
  ADJUST: ["月底盘点", "日常核对", "损耗核销"],
} as const;

/* ------------------------------------------------------------------ */
/* ItemFormModal（新增 / 编辑物品，支持拖拽 & Ctrl+V 粘贴图片）         */
/* ------------------------------------------------------------------ */

interface ItemFormModalProps {
  open: boolean;
  editingItem: Item | null;
  existingLocations: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ItemFormModal({
  open,
  editingItem,
  existingLocations,
  onClose,
  onSaved,
}: ItemFormModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("饮料");
  const [unit, setUnit] = useState("瓶");
  const [stock, setStock] = useState("10");
  const [minStock, setMinStock] = useState("5");
  const [location, setLocation] = useState("");
  const [usage, setUsage] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadHint, setUploadHint] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cost, setCost] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setUploadHint("");
    setPreviewOpen(false);
    setDragging(false);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setUnit(editingItem.unit);
      setStock(String(editingItem.stock));
      setMinStock(String(editingItem.minStock));
      setLocation(editingItem.location);
      setUsage(editingItem.usage || "");
      setImageUrl(editingItem.imageUrl || "");
      setCost("");
    } else {
      setName("");
      setCategory("饮料");
      setUnit("瓶");
      setStock("10");
      setMinStock("5");
      setLocation("");
      setUsage("");
      setImageUrl("");
      setCost("");
      setTimeout(() => nameInputRef.current?.focus(), 60);
    }
  }, [open, editingItem]);

  const uploadFile = useCallback(async (file: File) => {
    setError("");
    setUploadHint("");
    setUploading(true);
    try {
      const processed = await processSquareImage(file, 800);
      const formData = new FormData();
      formData.append("file", processed.blob, processed.filename);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "图片上传失败");
        return;
      }

      setImageUrl(data.url);
      setUploadHint(
        `已自动裁切为 ${processed.dimension}×${processed.dimension} 正方形并优化：${formatBytes(processed.originalSize)} → ${formatBytes(processed.optimizedSize)}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "图片处理失败，请重试");
    } finally {
      setUploading(false);
    }
  }, []);

  // 弹窗打开时支持直接 Ctrl+V 粘贴剪贴板图片
  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void uploadFile(file);
          }
          break;
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [open, uploadFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void uploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const url = editingItem ? `/api/items/${editingItem.id}` : "/api/items";
      const method = editingItem ? "PATCH" : "POST";
      const payload = editingItem
        ? {
            name,
            category,
            unit,
            minStock: Number(minStock),
            location,
            usage,
            imageUrl,
          }
        : {
            name,
            category,
            unit,
            stock: Number(stock),
            minStock: Number(minStock),
            location,
            usage,
            imageUrl,
            cost: cost.trim() ? Number(cost) : null,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "保存失败");
        return;
      }
      onSaved(editingItem ? `已更新物品：${name.trim()}` : `已新增物品：${name.trim()}`);
    } catch {
      setError("网络异常，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  const formId = "item-form";

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        closeDisabled={submitting || uploading}
        title={editingItem ? "编辑物品资料" : "新增办公室物品"}
        subtitle={
          editingItem
            ? `修改「${editingItem.name}」的基础信息（库存请通过入库/出库/校准调整）`
            : "支持上传、拖拽或 Ctrl+V 粘贴商品图片，自动裁切优化"
        }
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting || uploading}
              className={btnSecondary}
            >
              取消
            </button>
            <button
              type="submit"
              form={formId}
              disabled={submitting || uploading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "保存中..." : "保存"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              物品图片（自动居中裁切为正方形并压缩优化）
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex items-center gap-3.5 rounded-2xl border-2 border-dashed p-3 transition ${
                dragging
                  ? "border-blue-500 bg-blue-50/70"
                  : "border-slate-200 bg-slate-50/70"
              }`}
            >
              <ItemThumbnail
                src={imageUrl}
                alt={name || "物品预览"}
                size="lg"
                onPreview={imageUrl ? () => setPreviewOpen(true) : undefined}
              />

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        处理并上传中...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5 text-blue-600" />
                        {imageUrl ? "更换图片" : "选择图片"}
                      </>
                    )}
                  </button>

                  {imageUrl && !uploading && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl("");
                        setUploadHint("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      移除
                    </button>
                  )}
                </div>

                {uploadHint ? (
                  <p className="text-[11px] font-medium text-emerald-700">
                    {uploadHint}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    支持拖拽图片到此处或直接 Ctrl+V 粘贴，点击缩略图可查看大图
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                物品名称 <span className="text-rose-500">*</span>
              </label>
              <input
                ref={nameInputRef}
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：无糖雪碧 330ml"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                分类
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  计量单位 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="瓶/箱/包/支"
                  className={inputClass}
                />
              </div>

              {!editingItem && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    初始库存
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  低库存预警线
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">常用单位：</span>
              {UNIT_PRESETS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`rounded-lg px-2 py-0.5 text-xs transition ${
                    unit === u
                      ? "bg-blue-100 font-medium text-blue-700"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                存放位置
              </label>
              <input
                type="text"
                list="godown-locations-list"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="如：茶水间冰箱上层"
                className={inputClass}
              />
              {existingLocations.length > 0 && (
                <datalist id="godown-locations-list">
                  {existingLocations.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              )}
            </div>

            {!editingItem && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  初始采购金额（元，选填）
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="例如：48.50"
                  className={inputClass}
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              适用设备 / 用途
            </label>
            <textarea
              rows={2}
              value={usage}
              onChange={(e) => setUsage(e.target.value)}
              placeholder="如：办公接待、会议茶歇、合同归档、打印设备耗材…"
              className={inputClass}
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}
        </form>
      </Modal>

      <ImageLightbox
        src={previewOpen && imageUrl ? imageUrl : null}
        alt={name || "物品图片"}
        onClose={() => setPreviewOpen(false)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* StockActionModal（入库 / 出库 / 校准：带步进器、实时预览与校验）     */
/* ------------------------------------------------------------------ */

interface StockActionModalProps {
  mode: "IN" | "OUT" | "ADJUST" | null;
  item: Item | null;
  onClose: () => void;
  onSuccess: (payload: { message: string; record?: StockRecord }) => void;
}

export function StockActionModal({
  mode,
  item,
  onClose,
  onSuccess,
}: StockActionModalProps) {
  const [quantity, setQuantity] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!mode || !item) return;
    setError("");
    setCost("");
    if (mode === "IN") {
      setQuantity(String(suggestRestockQty(item)));
      setNote("日常补货");
    } else if (mode === "OUT") {
      setQuantity("1");
      setNote("");
    } else {
      setQuantity(String(item.stock));
      setNote("盘点校准");
    }
    setTimeout(() => {
      qtyInputRef.current?.focus();
      qtyInputRef.current?.select();
    }, 60);
  }, [mode, item]);

  const parsedQty = quantity.trim() === "" ? Number.NaN : Math.floor(Number(quantity));
  const validNum = Number.isFinite(parsedQty);

  const stockAfter =
    !item || !mode || !validNum
      ? null
      : mode === "IN"
        ? item.stock + parsedQty
        : mode === "OUT"
          ? item.stock - parsedQty
          : parsedQty;

  const delta =
    !item || stockAfter === null ? 0 : stockAfter - item.stock;

  const validationHint = (() => {
    if (!item || !mode) return null;
    if (!validNum) return "请输入有效的整数数量";
    if (mode === "IN" && parsedQty <= 0) return "入库数量需大于 0";
    if (mode === "OUT" && parsedQty <= 0) return "出库数量需大于 0";
    if (mode === "OUT" && parsedQty > item.stock) {
      return `超出当前库存（最多可出库 ${item.stock} ${item.unit}）`;
    }
    if (mode === "ADJUST" && parsedQty < 0) return "库存不能为负数";
    if (mode === "ADJUST" && parsedQty === item.stock) return "与当前账面库存一致，无需校准";
    return null;
  })();

  const parsedCost = cost.trim() ? Number(cost) : null;
  const unitPrice =
    mode === "IN" &&
    parsedCost !== null &&
    Number.isFinite(parsedCost) &&
    parsedCost > 0 &&
    validNum &&
    parsedQty > 0
      ? parsedCost / parsedQty
      : null;

  const adjustStep = (step: number) => {
    if (!item || !mode) return;
    const base = validNum ? parsedQty : 0;
    const min = mode === "ADJUST" ? 0 : 1;
    const max = mode === "OUT" ? item.stock : 999999;
    const next = Math.min(max, Math.max(min, base + step));
    setQuantity(String(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mode || !item || validationHint || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/items/${item.id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mode,
          quantity: parsedQty,
          cost: mode === "IN" && cost.trim() ? Number(cost) : null,
          note: note.trim(),
        }),
      });
      const data = (await res.json()) as {
        record?: StockRecord;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "操作失败");
        return;
      }
      const message =
        mode === "IN"
          ? `已入库：${item.name} +${parsedQty} ${item.unit}`
          : mode === "OUT"
            ? `已出库：${item.name} -${parsedQty} ${item.unit}`
            : `已校准：${item.name} 库存调整为 ${parsedQty} ${item.unit}`;
      onSuccess({ message, record: data.record });
    } catch {
      setError("网络异常，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === "IN"
      ? "采购补货入库"
      : mode === "OUT"
        ? "登记出库消耗"
        : "快速盘点校准";

  const formId = "stock-action-form";
  const willBeLow =
    item &&
    item.minStock > 0 &&
    stockAfter !== null &&
    stockAfter >= 0 &&
    stockAfter <= item.minStock;

  return (
    <Modal
      open={!!mode && !!item}
      onClose={onClose}
      size="md"
      closeDisabled={submitting}
      title={title}
      subtitle={
        item
          ? `${item.name} · 当前账面 ${item.stock} ${item.unit}（预警线 ${item.minStock}）`
          : undefined
      }
      icon={
        item ? <ItemThumbnail src={item.imageUrl} alt={item.name} size="sm" /> : undefined
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={btnSecondary}
          >
            取消
          </button>
          <button
            type="submit"
            form={formId}
            disabled={submitting || !!validationHint}
            className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
              mode === "IN"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : mode === "OUT"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting
              ? "提交中..."
              : mode === "IN"
                ? "确认入库"
                : mode === "OUT"
                  ? "确认出库"
                  : "确认校准"}
          </button>
        </>
      }
    >
      {item && mode && (
        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {mode === "IN"
                ? `本次入库数量（${item.unit}）`
                : mode === "OUT"
                  ? `本次出库数量（${item.unit}，当前可用 ${item.stock}）`
                  : `实际清点库存（${item.unit}）`}
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustStep(-1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 active:scale-95"
                aria-label="减少 1"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                ref={qtyInputRef}
                type="number"
                min={mode === "ADJUST" ? 0 : 1}
                max={mode === "OUT" ? item.stock : undefined}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white text-center text-lg font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              <button
                type="button"
                onClick={() => adjustStep(1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 active:scale-95"
                aria-label="增加 1"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* 快捷数量按钮 */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {mode === "OUT" && (
                <>
                  {[1, 2, 3, 5, 10]
                    .filter((n) => n <= item.stock)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuantity(String(n))}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          parsedQty === n
                            ? "bg-blue-100 text-blue-700"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        -{n} {item.unit}
                      </button>
                    ))}
                  {item.stock > 1 && item.stock <= 50 && ![1, 2, 3, 5, 10].includes(item.stock) && (
                    <button
                      type="button"
                      onClick={() => setQuantity(String(item.stock))}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        parsedQty === item.stock
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      全部出库 ({item.stock})
                    </button>
                  )}
                </>
              )}

              {mode === "IN" && (
                <>
                  {[6, 12, 24, 30].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuantity(String(n))}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        parsedQty === n
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      +{n} {item.unit}
                    </button>
                  ))}
                  {item.minStock > 0 && item.stock <= item.minStock && (
                    <button
                      type="button"
                      onClick={() => setQuantity(String(suggestRestockQty(item)))}
                      className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
                    >
                      按建议 +{suggestRestockQty(item)}
                    </button>
                  )}
                </>
              )}

              {mode === "ADJUST" && (
                <>
                  <button
                    type="button"
                    onClick={() => setQuantity("0")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      parsedQty === 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    清零 (0)
                  </button>
                  {[-5, -2, 2, 5].map((offset) => {
                    const target = item.stock + offset;
                    if (target < 0) return null;
                    return (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setQuantity(String(target))}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
                      >
                        {offset > 0 ? `+${offset}` : offset}（→ {target}）
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          {/* 实时库存变化预览条 */}
          {stockAfter !== null && !validationHint ? (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                willBeLow
                  ? "border-amber-200 bg-amber-50/70 text-amber-900"
                  : "border-slate-200/80 bg-slate-50 text-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium">
                  <span className="tabular-nums text-slate-500">
                    {item.stock} {item.unit}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-sm font-bold tabular-nums text-slate-900">
                    {stockAfter} {item.unit}
                  </span>
                </div>
                <span
                  className={`font-semibold tabular-nums ${
                    delta > 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta} {item.unit}
                </span>
              </div>
              {willBeLow && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {stockAfter === 0
                    ? "操作后该物品将变为缺货状态，并进入待补货清单"
                    : `操作后低于预警线（${item.minStock} ${item.unit}），将进入待补货清单`}
                </p>
              )}
            </div>
          ) : validationHint ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              {validationHint}
            </p>
          ) : null}

          {mode === "IN" && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">
                  本次采购总金额（元，选填）
                </label>
                {unitPrice !== null && (
                  <span className="text-[11px] font-medium text-emerald-700">
                    约 ¥{unitPrice.toFixed(2)} / {item.unit}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="例如：68.00（用于统计本月采购开销）"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              {mode === "OUT" ? "去向 / 备注（选填）" : "备注（选填）"}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === "IN"
                  ? "例如：京东采购"
                  : mode === "OUT"
                    ? "例如：茶水间补给 / 部门领用 / 会议消耗"
                    : "例如：月底盘点"
              }
              className={inputClass}
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {NOTE_PRESETS[mode].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote(preset)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] transition ${
                    note === preset
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* PasswordModal（修改密码，支持显隐切换）                             */
/* ------------------------------------------------------------------ */

interface PasswordModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function PasswordModal({
  open,
  onClose,
  onSuccess,
}: PasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPwd(false);
      setError("");
    }
  }, [open]);

  const mismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("两次输入的新密码不一致");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "修改失败");
        return;
      }
      onSuccess("管理员密码已修改");
    } catch {
      setError("网络异常，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  const formId = "password-form";
  const inputType = showPwd ? "text" : "password";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      closeDisabled={submitting}
      title="修改管理员密码"
      subtitle="修改后下次登录生效"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={btnSecondary}
          >
            取消
          </button>
          <button
            type="submit"
            form={formId}
            disabled={submitting || mismatch}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "保存中..." : "确认修改"}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            当前密码
          </label>
          <input
            type={inputType}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            新密码（至少 6 位）
          </label>
          <input
            type={inputType}
            required
            minLength={6}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            确认新密码
          </label>
          <input
            type={inputType}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputClass}
          />
          {mismatch && (
            <p className="mt-1 text-[11px] font-medium text-rose-600">
              两次输入的新密码不一致
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowPwd((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800"
        >
          {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showPwd ? "隐藏密码" : "显示密码"}
        </button>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* ItemDetailModal（点击主页物料名称查看完整详情与快捷操作）              */
/* ------------------------------------------------------------------ */

interface ItemDetailModalProps {
  item: Item | null;
  onClose: () => void;
  onStockAction: (mode: "IN" | "OUT" | "ADJUST", item: Item) => void;
  onEdit: (item: Item) => void;
  onPreviewImage: (src: string, alt: string) => void;
}

export function ItemDetailModal({
  item,
  onClose,
  onStockAction,
  onEdit,
  onPreviewImage,
}: ItemDetailModalProps) {
  if (!item) return null;

  const status = getStockStatus(item);
  const pct = stockLevelPercent(item);
  const barColor =
    status === "out"
      ? "bg-rose-500"
      : status === "low"
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      size="lg"
      title={item.name}
      subtitle={`编号 #${item.id} · ${item.category}${item.location ? ` · ${item.location}` : ""}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onStockAction("IN", item);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              <PackagePlus className="h-3.5 w-3.5" />
              入库
            </button>
            <button
              type="button"
              disabled={item.stock === 0}
              onClick={() => {
                onClose();
                onStockAction("OUT", item);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PackageMinus className="h-3.5 w-3.5" />
              出库
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStockAction("ADJUST", item);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              <Scale className="h-3.5 w-3.5" />
              校准
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              编辑资料
            </button>
          </div>
          <button type="button" onClick={onClose} className={btnSecondary}>
            关闭
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <ItemThumbnail
            src={item.imageUrl}
            alt={item.name}
            size="lg"
            onPreview={
              item.imageUrl ? () => onPreviewImage(item.imageUrl, item.name) : undefined
            }
          />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {status === "out" ? (
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                  已缺货
                </span>
              ) : status === "low" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  需补货
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  正常
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">
                <Tag className="h-3 w-3 text-slate-400" />
                {item.category}
              </span>
              {item.location && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {item.location}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold tabular-nums text-slate-900">
                    {item.stock}
                  </span>
                  <span className="text-xs text-slate-500">{item.unit}</span>
                </div>
                <span className="text-xs text-slate-500">
                  最低库存预警：{item.minStock} {item.unit}
                  {item.minStock === 0 ? "（不预警）" : ""}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <FileText className="h-3.5 w-3.5 text-blue-600" />
            适用设备 / 用途
          </h4>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
            {item.usage ? (
              item.usage
            ) : (
              <span className="text-slate-400">暂未填写适用设备或用途，可点击下方「编辑资料」补充。</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            创建时间：{item.createdAt}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            最近更新：{item.updatedAt}
          </span>
        </div>
      </div>
    </Modal>
  );
}
