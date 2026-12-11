import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, Trash2 } from 'lucide-react';
import { EcoModal } from './EcoModal';

export type EcoDialogVariant = 'danger' | 'warning' | 'primary' | 'info';

export interface EcoConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
}

export interface EcoAlertOptions {
  title?: string;
  message: string;
  buttonLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
}

export type EcoUnsavedAction = 'save' | 'discard' | 'cancel';

export interface EcoUnsavedConfirmOptions {
  title?: string;
  message: string;
  saveLabel: string;
  discardLabel?: string;
  cancelLabel?: string;
}

type PendingDialog =
  | {
      kind: 'confirm';
      title: string;
      message: string;
      confirmLabel: string;
      cancelLabel: string;
      variant: 'danger' | 'warning' | 'primary';
      resolve: (value: boolean) => void;
    }
  | {
      kind: 'alert';
      title: string;
      message: string;
      buttonLabel: string;
      variant: 'danger' | 'warning' | 'info';
      resolve: () => void;
    }
  | {
      kind: 'unsaved';
      title: string;
      message: string;
      saveLabel: string;
      discardLabel: string;
      cancelLabel: string;
      variant: 'warning';
      resolve: (value: EcoUnsavedAction) => void;
    };

type DialogListener = (dialog: PendingDialog | null) => void;

const queue: PendingDialog[] = [];
let activeDialog: PendingDialog | null = null;
let listener: DialogListener | null = null;

function dispatchNext() {
  if (activeDialog || queue.length === 0) return;
  activeDialog = queue.shift() ?? null;
  listener?.(activeDialog);
}

function closeActive() {
  activeDialog = null;
  listener?.(null);
  dispatchNext();
}

export function ecoConfirm(input: string | EcoConfirmOptions): Promise<boolean> {
  const opts: EcoConfirmOptions = typeof input === 'string' ? { message: input } : input;
  return new Promise<boolean>((resolve) => {
    if (!listener) {
      resolve(false);
      return;
    }
    queue.push({
      kind: 'confirm',
      title: opts.title ?? 'Konfirmasi Tindakan',
      message: opts.message,
      confirmLabel: opts.confirmLabel ?? (opts.variant === 'danger' ? 'Ya, Hapus' : 'Ya, Lanjutkan'),
      cancelLabel: opts.cancelLabel ?? 'Batal',
      variant: opts.variant ?? 'danger',
      resolve,
    });
    dispatchNext();
  });
}

export function ecoAlert(input: string | EcoAlertOptions): Promise<void> {
  const opts: EcoAlertOptions = typeof input === 'string' ? { message: input } : input;
  return new Promise<void>((resolve) => {
    if (!listener) {
      resolve();
      return;
    }
    queue.push({
      kind: 'alert',
      title: opts.title ?? 'Peringatan',
      message: opts.message,
      buttonLabel: opts.buttonLabel ?? 'Mengerti',
      variant: opts.variant ?? 'warning',
      resolve,
    });
    dispatchNext();
  });
}

export function ecoUnsavedConfirm(opts: EcoUnsavedConfirmOptions): Promise<EcoUnsavedAction> {
  return new Promise<EcoUnsavedAction>((resolve) => {
    if (!listener) {
      resolve('discard');
      return;
    }
    queue.push({
      kind: 'unsaved',
      title: opts.title ?? 'Perubahan Belum Disimpan',
      message: opts.message,
      saveLabel: opts.saveLabel,
      discardLabel: opts.discardLabel ?? 'Pindah Tanpa Simpan',
      cancelLabel: opts.cancelLabel ?? 'Batal',
      variant: 'warning',
      resolve,
    });
    dispatchNext();
  });
}

export const EcoDialogHost: React.FC = () => {
  const [dialog, setDialog] = useState<PendingDialog | null>(activeDialog);

  useEffect(() => {
    listener = setDialog;
    dispatchNext();
    return () => {
      if (listener === setDialog) {
        listener = null;
      }
    };
  }, []);

  if (!dialog) return null;

  const handleClose = () => {
    if (dialog.kind === 'confirm') {
      dialog.resolve(false);
    } else if (dialog.kind === 'unsaved') {
      dialog.resolve('cancel');
    } else {
      dialog.resolve();
    }
    closeActive();
  };

  const handleConfirm = () => {
    if (dialog.kind === 'confirm') {
      dialog.resolve(true);
    } else if (dialog.kind === 'unsaved') {
      dialog.resolve('save');
    } else {
      dialog.resolve();
    }
    closeActive();
  };

  const handleDiscard = () => {
    if (dialog.kind === 'unsaved') {
      dialog.resolve('discard');
    }
    closeActive();
  };

  const icon =
    dialog.variant === 'danger' ? (
      <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
    ) : dialog.variant === 'warning' ? (
      <AlertTriangle className="w-5 h-5 text-amber-200 shrink-0" />
    ) : (
      <Info className="w-5 h-5 text-[#a6f94b] shrink-0" />
    );

  const confirmBtnClass =
    dialog.variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : dialog.variant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white'
        : 'bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white';

  return (
    <EcoModal
      open={Boolean(dialog)}
      onClose={handleClose}
      title={dialog.title}
      icon={icon}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div
          className={`rounded-xl p-4 border text-sm leading-relaxed ${
            dialog.variant === 'danger'
              ? 'bg-rose-50/80 border-rose-200 text-slate-800'
              : dialog.variant === 'warning'
                ? 'bg-amber-50/80 border-amber-200 text-slate-800'
                : 'bg-[#f6fbf6] border-[#d5e8d8] text-slate-800'
          }`}
        >
          {dialog.message}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {(dialog.kind === 'confirm' || dialog.kind === 'unsaved') && (
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors"
            >
              {dialog.cancelLabel}
            </button>
          )}
          {dialog.kind === 'unsaved' && (
            <button
              type="button"
              onClick={handleDiscard}
              className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs sm:text-sm font-semibold transition-colors"
            >
              {dialog.discardLabel}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            autoFocus
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-all ${
              dialog.kind === 'unsaved'
                ? 'bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white'
                : confirmBtnClass
            }`}
          >
            {dialog.kind === 'unsaved'
              ? dialog.saveLabel
              : dialog.kind === 'confirm'
                ? dialog.confirmLabel
                : dialog.buttonLabel}
          </button>
        </div>
      </div>
    </EcoModal>
  );
};
