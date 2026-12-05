import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortDirection } from '../../hooks/useTableSort';

interface SortableHeaderProps {
  label: string;
  active: boolean;
  dir: SortDirection;
  onClick: () => void;
  className?: string;
}

/**
 * Clickable table column header button with sort direction indicator.
 */
export const SortableHeader: React.FC<SortableHeaderProps> = ({
  label,
  active,
  dir,
  onClick,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1 hover:text-whi-dark transition-colors uppercase cursor-pointer ${className}`}
  >
    <span>{label}</span>
    {active ? (
      dir === 'asc' ? (
        <ArrowUp className="w-3 h-3 text-whi-primary shrink-0" />
      ) : (
        <ArrowDown className="w-3 h-3 text-whi-primary shrink-0" />
      )
    ) : (
      <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />
    )}
  </button>
);
