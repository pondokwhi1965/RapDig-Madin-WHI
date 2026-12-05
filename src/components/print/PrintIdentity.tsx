import React from 'react';
import { DEFAULT_IDENTITY_FIELDS_CONFIG } from '../../constants';
import { resolveTextStyle, toCssTextStyle } from '../../constants/reportTypography';
import type {
  ClassRoom,
  Institution,
  LayoutSettings,
  QrSigner,
  Student,
} from '../../types';
import { QrSignerBlock } from './QrSignerBlock';
import { ReportFooterBlock } from './ReportFooterBlock';

interface PrintIdentityProps {
  student: Student;
  classRoom: ClassRoom | null;
  institution: Institution | null;
  layoutSettings: LayoutSettings | null;
  qrSigners: QrSigner[];
  kopDataUrl: string | null;
  logoDataUrl: string | null;
  footerDataUrl: string | null;
}

function resolveStudentFieldValue(student: Student, key: string): string {
  switch (key) {
    case 'full_name':
      return student.full_name;
    case 'nis':
      return student.nis;
    case 'birth_info': {
      const place = student.birth_place ?? '';
      const date = student.birth_date ?? '';
      if (place && date) return `${place}, ${date}`;
      return place || date || '—';
    }
    case 'child_order':
      return student.child_order !== null ? String(student.child_order) : '—';
    case 'siblings_count':
      return student.siblings_count !== null ? String(student.siblings_count) : '—';
    case 'gender':
      return student.gender === 'L' ? 'Laki-laki' : 'Perempuan';
    case 'address_full': {
      const parts = [
        student.address_street,
        student.address_rt || student.address_rw
          ? `RT ${student.address_rt ?? '-'}/RW ${student.address_rw ?? '-'}`
          : null,
        student.address_village ? `Desa/Kel. ${student.address_village}` : null,
        student.address_district ? `Kec. ${student.address_district}` : null,
        student.address_city,
        student.address_province,
        student.address_postal_code,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(', ') : '—';
    }
    case 'entry_date':
      return student.entry_date || '—';
    case 'father_name':
      return student.father_name || '—';
    case 'mother_name':
      return student.mother_name || '—';
    case 'e_id':
      return student.e_id || '—';
    case 'nik':
      return student.nik || '—';
    case 'kk_number':
      return student.kk_number || '—';
    case 'nisn':
      return student.nisn || '—';
    case 'previous_school':
      return student.previous_school || '—';
    case 'asrama':
      return student.asrama || '—';
    case 'formal_education_level':
      return student.formal_education_level || '—';
    case 'formal_class':
      return student.formal_class || '—';
    case 'email':
      return student.email || '—';
    case 'guardian_name':
      return student.guardian_name || '—';
    case 'guardian_wa':
      return student.guardian_wa || '—';
    default:
      return '—';
  }
}

export const PrintIdentity: React.FC<PrintIdentityProps> = ({
  student,
  classRoom: _classRoom,
  institution,
  layoutSettings,
  qrSigners,
  kopDataUrl,
  logoDataUrl,
  footerDataUrl,
}) => {
  const fields = [...(layoutSettings?.identity_fields_config ?? DEFAULT_IDENTITY_FIELDS_CONFIG)]
    .filter((f) => f.visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const identitySigners = qrSigners
    .filter((q) => q.is_active && q.show_on_identity_page)
    .sort((a, b) => a.sort_order - b.sort_order);

  const showFooter = layoutSettings?.footer_placement.identity ?? true;
  const typo = layoutSettings?.report_typography;
  const cssOf = (key: Parameters<typeof resolveTextStyle>[1]) =>
    toCssTextStyle(resolveTextStyle(typo, key));

  return (
    <div className="print-page-sheet border border-emerald-200 rounded-xl p-8 sm:p-10 min-h-[960px] flex flex-col justify-between bg-white">
      <div className="space-y-6">
        {/* Kop Lembaga */}
        {kopDataUrl ? (
          <div className={layoutSettings?.show_kop_border ? 'border-b-2 border-whi-dark pb-3' : 'pb-1'}>
            <img src={kopDataUrl} alt="Kop Lembaga" className="w-full max-h-28 object-contain" />
          </div>
        ) : (
          <div
            className={`flex items-center gap-4 ${
              (layoutSettings?.show_kop_border ?? true) ? 'border-b-2 border-whi-dark pb-3' : 'pb-1'
            }`}
          >
            {logoDataUrl && (
              <img src={logoDataUrl} alt="Logo" className="w-16 h-16 object-contain shrink-0" />
            )}
            <div className="text-center flex-1 min-w-0 space-y-0.5">
              <p
                className="text-whi-primary uppercase tracking-wide leading-tight"
                style={cssOf('kop_foundation')}
              >
                {institution?.foundation_name ?? 'YAYASAN WAHYU HIDAYATUL ISLAM'}
              </p>
              <p
                className="text-slate-900 uppercase tracking-tight leading-tight"
                style={cssOf('kop_school')}
              >
                {institution?.school_name ??
                  'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM'}
              </p>
              <p className="text-slate-600 leading-snug" style={cssOf('kop_address')}>
                {institution?.address}
              </p>
            </div>
          </div>
        )}

        <div className="text-center">
          <h2
            className="tracking-wide text-whi-dark uppercase underline underline-offset-4"
            style={cssOf('identity_title')}
          >
            IDENTITAS PESERTA DIDIK
          </h2>
        </div>

        {/* Tabel Biodata Dinamis */}
        <div className="border border-slate-300 rounded-lg overflow-hidden">
          <table className="w-full" style={cssOf('identity_body')}>
            <tbody className="divide-y divide-slate-200">
              {fields.map((field, idx) => (
                <tr key={field.key} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                  <td className="py-2.5 px-3 w-8 text-slate-500 font-medium">{idx + 1}.</td>
                  <td className="py-2.5 px-3 w-56 font-semibold text-slate-700">{field.label}</td>
                  <td className="py-2.5 px-2 w-4 text-slate-500">:</td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {resolveStudentFieldValue(student, field.key)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Blok QR Code & Footer */}
      <div className="pt-8 space-y-6 break-inside-avoid">
        {identitySigners.length > 0 && (
          <div
            className={
              identitySigners.length === 1
                ? 'flex justify-end pr-4 pt-2'
                : identitySigners.length === 2
                  ? 'grid grid-cols-2 gap-6 items-start pt-2'
                  : identitySigners.length === 3
                    ? 'grid grid-cols-3 gap-4 items-start pt-2'
                    : identitySigners.length === 4
                      ? 'grid grid-cols-4 gap-3 items-start pt-2'
                      : 'grid grid-cols-5 gap-2 items-start pt-2'
            }
          >
            {identitySigners.slice(0, 5).map((signer) => (
              <QrSignerBlock
                key={signer.id}
                signer={signer}
                size={82}
                typography={layoutSettings?.report_typography}
              />
            ))}
          </div>
        )}

        {showFooter && (
          <ReportFooterBlock
            footerDataUrl={footerDataUrl}
            footerText={institution?.footer_signature_text}
            footerStyle={layoutSettings?.footer_text_style}
            className="border-t border-slate-200 pt-3 space-y-1.5"
          />
        )}
      </div>
    </div>
  );
};
