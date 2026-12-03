import React from 'react';
import type { ValidationStatus } from '../../types';

export const ValidationBadge: React.FC<{ status: ValidationStatus }> = ({ status }) => {
  if (status === 'VALID') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        VALID
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
      RESIDU
    </span>
  );
};
