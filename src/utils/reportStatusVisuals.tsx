import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  Lock,
  Mic,
  PenLine,
  Receipt,
  XCircle,
} from 'lucide-react';

export interface StatusVisualStyle {
  badgeClass: string;
  cardBorderClass: string;
  iconBoxClass: string;
  actionBoxClass: string;
  renderIcon: (className?: string) => React.ReactNode;
}

/**
 * Mengembalikan gaya visual & ikon yang berbeda untuk setiap kode status progres terbit rapor.
 * Status `TIDAK_IKUT_UJIAN` memakai tanda X berwarna merah (`XCircle`).
 */
export function getReportStatusVisual(code: string, isPublished = false): StatusVisualStyle {
  const upper = code.toUpperCase();

  if (isPublished || upper === 'TERBIT') {
    return {
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      cardBorderClass: 'border-emerald-300',
      iconBoxClass: 'bg-emerald-100 text-emerald-700',
      actionBoxClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <CheckCircle2 className={cls} />,
    };
  }

  if (upper.includes('TIDAK_IKUT') || upper.includes('TIDAK_UJIAN')) {
    return {
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
      cardBorderClass: 'border-rose-300',
      iconBoxClass: 'bg-rose-100 text-rose-600',
      actionBoxClass: 'bg-rose-50 border-rose-200 text-rose-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <XCircle className={cls} />,
    };
  }

  if (upper.includes('MUSYAFAHAH')) {
    return {
      badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      cardBorderClass: 'border-indigo-300',
      iconBoxClass: 'bg-indigo-100 text-indigo-700',
      actionBoxClass: 'bg-indigo-50 border-indigo-200 text-indigo-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <Mic className={cls} />,
    };
  }

  if (upper.includes('KATABAH') || upper.includes('KITABA')) {
    return {
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
      cardBorderClass: 'border-sky-300',
      iconBoxClass: 'bg-sky-100 text-sky-700',
      actionBoxClass: 'bg-sky-50 border-sky-200 text-sky-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <PenLine className={cls} />,
    };
  }

  if (upper.includes('BLANKO')) {
    return {
      badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
      cardBorderClass: 'border-orange-300',
      iconBoxClass: 'bg-orange-100 text-orange-700',
      actionBoxClass: 'bg-orange-50 border-orange-200 text-orange-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <FileWarning className={cls} />,
    };
  }

  if (upper.includes('ADMINISTRASI') || upper.includes('ADMIN')) {
    return {
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      cardBorderClass: 'border-amber-300',
      iconBoxClass: 'bg-amber-100 text-amber-700',
      actionBoxClass: 'bg-amber-50 border-amber-200 text-amber-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <Receipt className={cls} />,
    };
  }

  if (upper.includes('TAHAP') || upper.includes('PROSES')) {
    return {
      badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-200',
      cardBorderClass: 'border-cyan-300',
      iconBoxClass: 'bg-cyan-100 text-cyan-700',
      actionBoxClass: 'bg-cyan-50 border-cyan-200 text-cyan-900',
      renderIcon: (cls = 'w-3.5 h-3.5') => <Clock className={cls} />,
    };
  }

  return {
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    cardBorderClass: 'border-violet-300',
    iconBoxClass: 'bg-violet-100 text-violet-700',
    actionBoxClass: 'bg-violet-50 border-violet-200 text-violet-900',
    renderIcon: (cls = 'w-3.5 h-3.5') => <AlertCircle className={cls} />,
  };
}

export function renderLockedFallbackIcon(cls = 'w-7 h-7'): React.ReactNode {
  return <Lock className={cls} />;
}
