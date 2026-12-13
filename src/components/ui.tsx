"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  XCircle,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

const MODAL_SIZES = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
} as const;

let openModalCount = 0;

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  size?: keyof typeof MODAL_SIZES;
  children: ReactNode;
  footer?: ReactNode;
  /** 提交中时禁止关闭 */
  closeDisabled?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = "md",
  children,
  footer,
  closeDisabled = false,
}: ModalProps) {
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  }, [onClose, closeDisabled]);

  useEffect(() => {
    if (!open) return;
    openModalCount += 1;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !closeDisabledRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = "";
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !closeDisabled) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`flex max-h-[92vh] w-full animate-pop-in flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl ${MODAL_SIZES[size]}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon}
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="-mr-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
            aria-label="关闭（Esc）"
            title="关闭（Esc）"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export const btnSecondary =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

export const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15";

/* ------------------------------------------------------------------ */
/* Confirm dialog（替代 window.confirm）                               */
/* ------------------------------------------------------------------ */

export interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    if (!options) return;
    setBusy(true);
    try {
      await options.onConfirm();
    } finally {
      setBusy(false);
      onClose();
    }
  };

  const danger = options?.danger ?? false;

  return (
    <Modal
      open={!!options}
      onClose={onClose}
      size="sm"
      closeDisabled={busy}
      title={options?.title ?? ""}
      icon={
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            danger ? "bg-rose-50 text-rose-600" : "bg-blue-50 text-blue-600"
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={btnSecondary}
          >
            取消
          </button>
          <button
            type="button"
            autoFocus
            onClick={handleConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-60 ${
              danger
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {options?.confirmLabel ?? "确定"}
          </button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-slate-600">
        {options?.message}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts（底部浮动提示，支持“撤销”操作）                             */
/* ------------------------------------------------------------------ */

export type ToastVariant = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: { label: string; onClick: () => void };
}

interface PushOptions {
  variant?: ToastVariant;
  action?: { label: string; onClick: () => void };
  duration?: number;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message: string, opts: PushOptions = {}) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, variant: opts.variant ?? "success", action: opts.action },
      ]);
      const duration = opts.duration ?? (opts.action ? 6000 : 3500);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((t) => clearTimeout(t));
      map.clear();
    };
  }, []);

  return { toasts, push, dismiss };
}

const TOAST_STYLE: Record<ToastVariant, { icon: ReactNode; ring: string }> = {
  success: {
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />,
    ring: "ring-emerald-500/20",
  },
  error: {
    icon: <XCircle className="h-4 w-4 shrink-0 text-rose-400" />,
    ring: "ring-rose-500/30",
  },
  info: {
    icon: <Info className="h-4 w-4 shrink-0 text-sky-400" />,
    ring: "ring-sky-500/20",
  },
};

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex w-full max-w-md animate-toast-in items-center gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl ring-1 ${TOAST_STYLE[t.variant].ring}`}
          role={t.variant === "error" ? "alert" : "status"}
        >
          {TOAST_STYLE[t.variant].icon}
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onClick();
                onDismiss(t.id);
              }}
              className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-white/20"
            >
              {t.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="shrink-0 rounded-md p-0.5 text-slate-400 transition hover:text-white"
            aria-label="关闭提示"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
