import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { QrSigner } from '../../types';

interface QrSignerBlockProps {
  signer: QrSigner;
  size?: number;
}

export const QrSignerBlock: React.FC<QrSignerBlockProps> = ({ signer, size = 84 }) => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const verifyUrl = `${origin}/ttd/${signer.custom_slug}`;
  const useElectronic = signer.use_electronic_signature !== false;

  return (
    <div className="flex flex-col items-center text-center p-2 break-inside-avoid">
      <p className="text-[11px] font-semibold text-slate-700 uppercase leading-tight mb-2">
        {signer.position_title}
      </p>
      {useElectronic ? (
        <div className="p-1.5 bg-white border border-slate-200 rounded-lg inline-block">
          <QRCodeSVG value={verifyUrl} size={size} level="H" includeMargin={false} />
        </div>
      ) : (
        <div
          className="flex items-end justify-center text-[10px] text-slate-300 italic select-none"
          style={{ height: `${Math.max(56, Math.round(size * 0.78))}px`, minWidth: '120px' }}
        >
          <span>(Tanda Tangan)</span>
        </div>
      )}
      <p className="text-xs font-bold text-slate-900 uppercase mt-2 underline decoration-slate-400 underline-offset-2">
        {signer.full_name}
      </p>
      {signer.identity_number && (
        <p className="text-[10px] text-slate-600 mt-0.5">NIY. {signer.identity_number}</p>
      )}
    </div>
  );
};
