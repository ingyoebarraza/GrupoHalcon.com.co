import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

export const OFFICIAL_LOGO = './logo.jpg';

export function HalconLogo({
  className = 'w-[120px]',
  onError,
}: {
  className?: string;
  onError?: () => void;
}) {
  return (
    <div
      className={`relative aspect-[1868/822] shrink-0 overflow-hidden bg-white ${className}`}
    >
      <img
        src={OFFICIAL_LOGO}
        alt="Grupo Halcón Servicios Integrales S.A.S."
        referrerPolicy="no-referrer"
        onError={onError}
        className="pointer-events-none h-full w-full select-none object-contain"
      />
    </div>
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-2xl',
  footer,
  children,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative flex h-full w-full ${widthClass} flex-col bg-white border-l border-slate-200 shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="data-scroll flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface FieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  required,
  hint,
  className = '',
  children,
}: FieldProps) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#c1963c] focus:outline-none focus:ring-2 focus:ring-[#c1963c]/25 transition-colors';

export const selectCls =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#c1963c] focus:outline-none focus:ring-2 focus:ring-[#c1963c]/25 transition-colors';

export type SemanticTone = 'ok' | 'warn' | 'danger' | 'neutral';

export function StatusText({
  label,
  tone,
}: {
  label: string;
  tone: SemanticTone;
}) {
  const styles: Record<SemanticTone, { text: string; Icon: typeof CheckCircle2 }> = {
    ok: { text: 'text-emerald-700', Icon: CheckCircle2 },
    warn: { text: 'text-amber-700', Icon: Clock },
    danger: { text: 'text-red-700', Icon: XCircle },
    neutral: { text: 'text-slate-600', Icon: AlertTriangle },
  };
  const { text, Icon } = styles[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ConfirmDeleteButton({
  itemName,
  onConfirm,
}: {
  itemName: string;
  onConfirm: () => void;
}) {
  const [confirming, setConfirming] = React.useState(false);

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onConfirm();
            setConfirming(false);
          }}
          className="rounded px-2 py-1 text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap"
          aria-label={`Confirmar eliminar ${itemName}`}
        >
          Eliminar
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors whitespace-nowrap"
        >
          No
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label={`Eliminar ${itemName}`}
      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <h3 className="font-display text-xl font-bold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
