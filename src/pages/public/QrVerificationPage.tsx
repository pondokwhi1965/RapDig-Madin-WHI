import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';

export const QrVerificationPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { qrSigners, institution, appSettings, logoDataUrl, secretariatLogoDataUrl, loading } =
    useAppData();

  const footerLogoLayout = appSettings?.footer_logo_layout ?? 'AUTO';
  const footerLogoSizePx = appSettings?.footer_logo_size_px ?? 28;
  const showFooterText = appSettings?.show_footer_text ?? false;
  const footerLayoutClass =
    footerLogoLayout === 'ROW'
      ? 'flex-row'
      : footerLogoLayout === 'STACK'
        ? 'flex-col'
        : 'flex-col sm:flex-row';

  const normalizedSlug = (slug ?? '').trim().toLowerCase();
  const matchedSigner = qrSigners.find(
    (q) => q.custom_slug.toLowerCase() === normalizedSlug && q.is_active
  );

  const rawSchoolName =
    institution?.school_name?.trim() ||
    'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM';
  const upperSchool = rawSchoolName.toUpperCase();
  const madinPrefix = 'MADRASAH DINIYAH ';
  const hasMadinPrefix = upperSchool.startsWith(madinPrefix);
  const schoolLine1 = hasMadinPrefix
    ? rawSchoolName.slice(0, madinPrefix.length).trim()
    : rawSchoolName;
  const schoolLine2 = hasMadinPrefix
    ? rawSchoolName.slice(madinPrefix.length).trim()
    : '';
  const logoSizePx = appSettings?.logo_size_px ?? 85;

  return (
    <div
      className="min-h-screen flex flex-col justify-between relative overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(rgba(27, 126, 60, 0.09) 1.25px, transparent 1.25px), linear-gradient(135deg, #f6fbf6 0%, #ebf5ec 52%, #dff0e2 100%)',
        backgroundSize: '22px 22px, 100% 100%',
      }}
    >
      {/* Dekorasi lembut panel admin */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#84d325]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#1b7e3c]/12 blur-3xl"
      />

      <main className="relative z-10 flex-1 flex items-center justify-center w-full px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md eco-modal rounded-3xl overflow-hidden animate-fade-up bg-white">
          <div className="bg-gradient-to-br from-[#09351a] via-[#0f5228] to-[#1a7a3b] text-white px-6 py-8 text-center relative">
            <img
              src={logoDataUrl || '/logo-lembaga.png'}
              alt="Logo Lembaga"
              style={{ width: `${logoSizePx}px`, height: `${logoSizePx}px` }}
              className="object-contain mx-auto mb-3 drop-shadow-md"
            />
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#c8ffcb]">
              Validasi Pengesahan Digital
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-white mt-1">
              {appSettings?.app_name || 'Rapor Digital'}
            </h1>
            {hasMadinPrefix ? (
              <div className="mt-2 space-y-0.5">
                <p className="text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  {schoolLine1}
                </p>
                <p className="text-xs text-[#c8ffcb] font-medium uppercase">
                  {schoolLine2}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#c8ffcb] mt-1.5 font-medium uppercase">
                {rawSchoolName}
              </p>
            )}
          </div>

          <div className="p-6 text-center space-y-4 bg-white">
            {loading ? (
              <p className="text-sm text-slate-500 py-6">Memeriksa keabsahan tautan QR...</p>
            ) : matchedSigner ? (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>TANDA TANGAN DIGITAL TERVERIFIKASI / SAH</span>
                </div>

                <div className="bg-[#f4fbf5] border border-emerald-200 rounded-2xl p-5 space-y-2.5 text-left">
                  <div>
                    <p className="text-[11px] uppercase text-slate-500 font-semibold">
                      Nama Lengkap Penandatangan
                    </p>
                    <p className="text-base font-bold text-slate-900">
                      {matchedSigner.full_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-slate-500 font-semibold">Jabatan</p>
                    <p className="text-sm font-semibold text-[#0f5228] whitespace-pre-line">
                      {matchedSigner.position_title}
                    </p>
                  </div>
                  {matchedSigner.identity_number && (
                    <div>
                      <p className="text-[11px] uppercase text-slate-500 font-semibold">
                        Nomor Identitas / NIY
                      </p>
                      <p className="text-sm font-mono text-slate-800">
                        {matchedSigner.identity_number}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] uppercase text-slate-500 font-semibold">
                      Tautan Validasi Resmi
                    </p>
                    <p className="text-xs font-mono text-[#0f5228]">
                      /ttd/{matchedSigner.custom_slug}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Tanda tangan digital ini tercatat resmi dan sah untuk pengesahan dokumen{' '}
                  <strong>{appSettings?.app_name || 'Rapor Digital'}</strong>{' '}
                  {rawSchoolName}.
                </p>
              </>
            ) : (
              <div className="py-4 space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Tautan Verifikasi Tanda Tangan Tidak Ditemukan / Tidak Aktif
                </h2>
                <p className="text-xs text-slate-500">
                  Slug <code className="bg-slate-100 px-1.5 py-0.5 rounded">/ttd/{slug}</code> tidak terdaftar atau telah dinonaktifkan oleh pengelola Madin.
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#09351a] via-[#0f5228] to-[#1a7a3b] hover:from-[#062411] hover:to-[#13602d] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Portal Rapdig</span>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[11px] text-slate-600 w-full flex justify-center">
        <div className={`flex ${footerLayoutClass} items-center justify-center gap-1.5 sm:gap-2 mx-auto`}>
          {showFooterText && <p className="font-medium italic">dibuat dan dikelola oleh</p>}
          <img
            src={secretariatLogoDataUrl || '/logo-sekretariat.png'}
            alt="Logo Sekretariat"
            style={{ height: `${footerLogoSizePx}px` }}
            className="w-auto object-contain mx-auto sm:mx-0"
          />
        </div>
      </footer>
    </div>
  );
};
