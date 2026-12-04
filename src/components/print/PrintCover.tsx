import React from 'react';
import { BookOpenCheck } from 'lucide-react';
import { resolveTextStyle, toCssTextStyle } from '../../constants/reportTypography';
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
  const typo = layoutSettings?.report_typography;
  const cssOf = (key: Parameters<typeof resolveTextStyle>[1]) =>
    toCssTextStyle(resolveTextStyle(typo, key));

  return (
    <div className="print-page-sheet border border-emerald-200 rounded-xl p-10 sm:p-14 min-h-[1040px] flex flex-col justify-center items-center text-center bg-white relative">
      <div className="w-full max-w-xl mx-auto flex flex-col items-center justify-center space-y-8">
        <div className="space-y-4 w-full flex flex-col items-center">
          <div>
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Logo Lembaga"
                className="w-40 h-40 object-contain mx-auto"
              />
            ) : (
              <div className="w-36 h-36 rounded-2xl bg-whi-soft border-2 border-whi-primary flex items-center justify-center mx-auto">
                <BookOpenCheck className="w-20 h-20 text-whi-dark" />
              </div>
            )}
          </div>

          <div className="pt-3 space-y-2">
            <h1
              className="tracking-[0.25em] text-whi-dark leading-tight"
              style={cssOf('cover_title')}
            >
              RAPOR
            </h1>
            <p
              className="tracking-wider text-whi-primary uppercase"
              style={cssOf('cover_subtitle')}
            >
              LAPORAN HASIL BELAJAR PESERTA DIDIK
            </p>
          </div>

          <div className="pt-4 space-y-1.5 max-w-xl mx-auto">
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
                  <p
                    className="text-slate-900 uppercase tracking-wide"
                    style={cssOf('cover_institution_main')}
                  >
                    {line1}
                  </p>
                  {line2 && (
                    <p
                      className="text-slate-800 uppercase"
                      style={cssOf('cover_institution_sub')}
                    >
                      {line2}
                    </p>
                  )}
                  <div className="pt-1 text-slate-600 leading-relaxed" style={cssOf('cover_address')}>
                    <p>{addrLine1}</p>
                    {addrLine2 && <p>{addrLine2}</p>}
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Kotak Identitas Cover */}
        <div className="w-full max-w-md space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Nama Peserta Didik / Santri
            </p>
            <div className="border-2 border-whi-dark rounded-xl py-3 px-4 bg-whi-soft/40">
              <p
                className="text-slate-900 uppercase tracking-wide"
                style={cssOf('cover_student_name')}
              >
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
        <div className="w-full space-y-1.5 pt-4">
          {showFooter && footerDataUrl && (
            <img
              src={footerDataUrl}
              alt="Footer Cover"
              className="max-h-14 mx-auto object-contain mb-2"
            />
          )}
          <p
            className="text-whi-dark uppercase tracking-wide"
            style={cssOf('cover_foundation_name')}
          >
            {institution?.foundation_name ?? 'YAYASAN WAHYU HIDAYATUL ISLAM'}
          </p>
          <p
            className="text-slate-600 uppercase"
            style={cssOf('cover_foundation_sk')}
          >
            {institution?.foundation_sk ??
              'SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015'}
          </p>
        </div>
      </div>
    </div>
  );
};
