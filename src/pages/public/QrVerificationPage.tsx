import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BookOpenCheck, CheckCircle2, ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader';
import { useAppData } from '../../context/AppDataContext';

export const QrVerificationPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { qrSigners, institution, logoDataUrl, loading } = useAppData();

  const normalizedSlug = (slug ?? '').trim().toLowerCase();
  const matchedSigner = qrSigners.find(
    (q) => q.custom_slug.toLowerCase() === normalizedSlug && q.is_active
  );

  return (
    <div className="min-h-screen flex flex-col bg-whi-bg">
      <PublicHeader />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
          <div className="bg-whi-dark text-white px-6 py-5 text-center">
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Logo Lembaga"
                className="w-14 h-14 rounded-xl object-contain bg-white p-1 mx-auto mb-2.5"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-whi-primary flex items-center justify-center mx-auto mb-2.5">
                <BookOpenCheck className="w-7 h-7 text-whi-light" />
              </div>
            )}
            <p className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
              Validasi Pengesahan Digital
            </p>
            <h1 className="text-base font-bold mt-0.5">
              Rapdig (Rapor Digital) — {institution?.school_name ?? 'MADRASAH DINIYAH PP. WAHYU HIDAYATUL ISLAM'}
            </h1>
          </div>

          <div className="p-6 text-center space-y-4">
            {loading ? (
              <p className="text-sm text-slate-500 py-6">Memeriksa keabsahan tautan QR...</p>
            ) : matchedSigner ? (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>TANDA TANGAN DIGITAL TERVERIFIKASI / SAH</span>
                </div>

                <div className="bg-whi-soft border border-emerald-200 rounded-xl p-5 space-y-2 text-left">
                  <div>
                    <p className="text-[11px] uppercase text-slate-500 font-semibold">
                      Nama Lengkap Penandatangan
                    </p>
                    <p className="text-base font-bold text-slate-900 uppercase">
                      {matchedSigner.full_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-slate-500 font-semibold">Jabatan</p>
                    <p className="text-sm font-semibold text-whi-dark uppercase">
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
                    <p className="text-xs font-mono text-whi-primary">
                      /ttd/{matchedSigner.custom_slug}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Tanda tangan digital ini tercatat resmi dan sah untuk pengesahan dokumen{' '}
                  <strong>Rapdig (Rapor Digital)</strong>{' '}
                  {institution?.school_name ?? 'Madrasah Diniyah PP. Wahyu Hidayatul Islam'}.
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Portal Rapdig</span>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-whi-primary" />
          <span>{institution?.foundation_name ?? 'YAYASAN WAHYU HIDAYATUL ISLAM'}</span>
        </span>
      </footer>
    </div>
  );
};
