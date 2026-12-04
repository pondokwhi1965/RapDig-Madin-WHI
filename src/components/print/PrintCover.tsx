import React from 'react';
import { BookOpenCheck } from 'lucide-react';
import type { Institution, LayoutSettings, Student } from '../../types';

interface PrintCoverProps {
  student: Student;
  institution: Institution | null;
  layoutSettings: LayoutSettings | null;
  logoDataUrl: string | null;
  footerDataUrl: string | null;
}

export const PrintCover: React.FC<PrintCoverProps> = ({
  student,
  institution,
  layoutSettings,
  logoDataUrl,
  footerDataUrl,
}) => {
  const showFooter = layoutSettings?.footer_placement.cover ?? true;

  return (
    <div className="print-page-sheet border border-emerald-200 rounded-xl p-8 sm:p-12 min-h-[960px] flex flex-col justify-between bg-white relative">
      {/* Bingkai Ornamen Hijau MyWHI */}
      <div className="border-4 border-double border-whi-dark rounded-2xl p-8 sm:p-10 flex-1 flex flex-col justify-between items-center text-center">
        <div className="space-y-4 w-full">
          <div className="pt-4">
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Logo Lembaga"
                className="w-28 h-28 object-contain mx-auto"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-whi-soft border-2 border-whi-primary flex items-center justify-center mx-auto">
                <BookOpenCheck className="w-14 h-14 text-whi-dark" />
              </div>
            )}
          </div>

          <div className="pt-4 space-y-1.5">
            <h1 className="text-3xl font-extrabold tracking-[0.25em] text-whi-dark">RAPOR</h1>
            <p className="text-sm sm:text-base font-bold tracking-wider text-whi-primary uppercase">
              LAPORAN HASIL BELAJAR PESERTA DIDIK
            </p>
          </div>

          <div className="pt-6 space-y-1.5 max-w-xl mx-auto">
            {(() => {
              const rawName = (
                institution?.school_name ??
                'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM'
              ).trim();
              const madinMatch = rawName.match(/^(MADRASAH DINIYAH)\s+(.+)$/i);
              const line1 = madinMatch ? madinMatch[1] : rawName;
              const line2 = madinMatch ? madinMatch[2] : null;
              const rawAddr = (
                institution?.address ??
                'Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373'
              ).trim();
              const addrSplitIdx = rawAddr.toLowerCase().indexOf('kab. lumajang');
              const addrLine1 =
                addrSplitIdx > 0 ? rawAddr.slice(0, addrSplitIdx).trim() : rawAddr;
              const addrLine2 =
                addrSplitIdx > 0 ? rawAddr.slice(addrSplitIdx).trim() : null;

              return (
                <>
                  <p className="text-xl sm:text-2xl font-extrabold text-slate-900 uppercase tracking-wide">
                    {line1}
                  </p>
                  {line2 && (
                    <p className="text-sm sm:text-base font-bold text-slate-800 uppercase">
                      {line2}
                    </p>
                  )}
                  <div className="pt-1 text-xs text-slate-600 leading-relaxed">
                    <p>{addrLine1}</p>
                    {addrLine2 && <p>{addrLine2}</p>}
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Kotak Identitas Cover */}
        <div className="w-full max-w-md my-10 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Nama Peserta Didik / Santri
            </p>
            <div className="border-2 border-whi-dark rounded-xl py-3 px-4 bg-whi-soft/40">
              <p className="text-lg font-extrabold text-slate-900 uppercase tracking-wide">
                {student.full_name}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Nomor Induk Santri (NIS)
            </p>
            <div className="border-2 border-whi-dark rounded-xl py-2.5 px-4 bg-whi-soft/40">
              <p className="text-base font-mono font-bold text-whi-dark tracking-widest">
                {student.nis}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Cover */}
        <div className="w-full space-y-2 pb-2">
          {showFooter && footerDataUrl && (
            <img
              src={footerDataUrl}
              alt="Footer Cover"
              className="max-h-14 mx-auto object-contain mb-2"
            />
          )}
          <p className="text-xs font-extrabold text-whi-dark uppercase tracking-wide">
            {institution?.foundation_name ?? 'YAYASAN WAHYU HIDAYATUL ISLAM'}
          </p>
          <p className="text-[11px] font-semibold text-slate-600 uppercase">
            {institution?.foundation_sk ??
              'SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015'}
          </p>
        </div>
      </div>
    </div>
  );
};
