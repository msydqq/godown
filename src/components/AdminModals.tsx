"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2, Upload, X } from "lucide-react";
import { formatBytes, processSquareImage } from "@/lib/image-client";
import { CATEGORIES, type Category, type Item } from "@/lib/types";
import { ImageLightbox } from "./ImageLightbox";
import { ItemThumbnail } from "./ItemThumbnail";

interface ItemFormModalProps {
  open: boolean;
  editingItem: Item | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ItemFormModal({
  open,
  editingItem,
  onClose,
  onSaved,
}: ItemFormModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("饮料");
  const [unit, setUnit] = useState("瓶");
  const [stock, setStock] = useState("10");
  const [minStock, setMinStock] = useState("5");
  const [location, setLocation] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadHint, setUploadHint] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cost, setCost] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setUploadHint("");
    setPreviewOpen(false);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setUnit(editingItem.unit);
      setStock(String(editingItem.stock));
      setMinStock(String(editingItem.minStock));
      setLocation(editingItem.location);
      setImageUrl(editingItem.imageUrl || "");
      setCost("");
    } else {
      setName("");
      setCategory("饮料");
      setUnit("瓶");
      setStock("10");
      setMinStock("5");
      setLocation("");
      setImageUrl("");
      setCost("");
    }
  }, [open, editingItem]);

  if (!open) return null;

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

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
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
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
            imageUrl,
          }
        : {
            name,
            category,
            unit,
            stock: Number(stock),
            minStock: Number(minStock),
            location,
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
      onSaved(editingItem ? `已更新物品：${name}` : `已新增物品：${name}`);
    } catch {
      setError("网络异常，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {editingItem ? "编辑物品资料" : "新增办公室物品"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              物品图片（自动居中裁切为正方形并压缩优化）
            </label>
            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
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
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        处理并上传中...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5 text-blue-600" />
                        {imageUrl ? "更换图片" : "上传图片"}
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
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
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
                    支持 JPG / PNG / WebP，点击左侧缩略图可查看大图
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
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：无糖雪碧 330ml"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                分类
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                计量单位
              </label>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="瓶/箱/包/支"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                存放位置
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="如：茶水间冰箱上层"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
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
                  placeholder="例如：48.5"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>

      <ImageLightbox
        src={previewOpen && imageUrl ? imageUrl : null}
        alt={name || "物品图片"}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}

interface StockActionModalProps {
  mode: "IN" | "OUT" | "ADJUST" | null;
  item: Item | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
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

  useEffect(() => {
    if (!mode || !item) return;
    setError("");
    setCost("");
    if (mode === "IN") {
      const suggested = Math.max(item.minStock * 2 - item.stock, 12);
      setQuantity(String(suggested));
      setNote("采购补货");
    } else if (mode === "OUT") {
      setQuantity("1");
      setNote("");
    } else {
      setQuantity(String(item.stock));
      setNote("盘点校准");
    }
  }, [mode, item]);

  if (!mode || !item) return null;

  const parsedQty = Math.floor(Number(quantity));
  const diff =
    mode === "ADJUST" && Number.isFinite(parsedQty)
      ? parsedQty - item.stock
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const data = (await res.json()) as { error?: string };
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
      onSuccess(message);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ItemThumbnail src={item.imageUrl} alt={item.name} size="sm" />
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {item.name} · 当前账面库存 {item.stock} {item.unit}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              {mode === "IN"
                ? `本次入库数量（${item.unit}）`
                : mode === "OUT"
                  ? `本次出库数量（${item.unit}，最多 ${item.stock}）`
                  : `实际清点库存（${item.unit}）`}
            </label>
            <input
              type="number"
              min={mode === "ADJUST" ? 0 : 1}
              max={mode === "OUT" ? item.stock : undefined}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
            />

            {mode === "OUT" && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[1, 2, 3, 5, 10]
                  .filter((n) => n <= item.stock)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuantity(String(n))}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        parsedQty === n
                          ? "bg-blue-100 text-blue-700"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      -{n} {item.unit}
                    </button>
                  ))}
              </div>
            )}

            {mode === "ADJUST" && Number.isFinite(parsedQty) && (
              <p className="mt-1.5 text-xs text-slate-500">
                校准差额：
                <span
                  className={`font-semibold ${
                    diff > 0
                      ? "text-emerald-600"
                      : diff < 0
                        ? "text-rose-600"
                        : "text-slate-500"
                  }`}
                >
                  {diff > 0 ? `+${diff}` : diff} {item.unit}
                </span>
              </p>
            )}
          </div>

          {mode === "IN" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                本次采购总金额（元，选填，方便统计月度开销）
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="例如：68.00"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              {mode === "OUT" ? "去向 / 备注（选填）" : "备注"}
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
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                mode === "IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : mode === "OUT"
                    ? "bg-blue-600 hover:bg-blue-700"
                    : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {submitting
                ? "提交中..."
                : mode === "IN"
                  ? "确认入库"
                  : mode === "OUT"
                    ? "确认出库"
                    : "确认校准"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError("");
    }
  }, [open]);

  if (!open) return null;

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">修改管理员密码</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              当前密码
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              新密码（至少 6 位）
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              确认新密码
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "保存中..." : "确认修改"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
