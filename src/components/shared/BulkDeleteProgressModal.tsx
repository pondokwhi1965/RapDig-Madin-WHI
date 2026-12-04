import React from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Trash2 } from 'lucide-react';

interface BulkDeleteProgressModalProps {
  open: boolean;
  title: string;
  current: number;
  total: number;
  currentLabel?: string;
  cancelling: boolean;
  onCancel: () => void;
}

/**
 * Displays real-time progress for bulk deletion with a Cancel button.
 */
export const BulkDeleteProgressModal: React.FC<BulkDeleteProgressModalProps> = ({
  open,
  title,
  current,
  total,
  currentLabel,
  cancelling,
  onCancel,
}) => {
  if (!open) return null;
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-rose-200 shadow-2xl overflow-hidden animate-scale-in">
        <div className="bg-rose-50 border-b border-rose-200 px-5 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-rose-700">
              {current} dari {total} data ({pct}%)
            </p>
          </div>
          <Loader2 className="w-5 h-5 text-rose-600 animate-spin shrink-0" />
        </div>

        <div className="p-5 space-y-3">
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-rose-600 transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          {currentLabel && (
            <p className="text-xs text-slate-600 truncate">
              Memproses: <strong className="text-slate-900">{currentLabel}</strong>
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            disabled={cancelling}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold disabled:opacity-50"
          >
            {cancelling ? 'Membatalkan...' : 'Cancel Penghapusan'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
