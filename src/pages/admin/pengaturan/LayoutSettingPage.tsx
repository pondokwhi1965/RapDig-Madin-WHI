import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Italic,
  ListChecks,
  Palette,
  Plus,
  QrCode,
  RotateCcw,
  Trash2,
  Type,
  UserSquare2,
  X,
} from 'lucide-react';
import {
  DEFAULT_IDENTITY_FIELDS_CONFIG,
  DEFAULT_TARGET_ASPECTS_CONFIG,
} from '../../../constants';
import {
  DEFAULT_REPORT_TYPOGRAPHY,
  mergeReportTypography,
  TYPOGRAPHY_GROUPS,
} from '../../../constants/reportTypography';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { ImageUploadDropzone } from '../../../components/shared/ImageUploadDropzone';
import { QrSignerBlock } from '../../../components/print/QrSignerBlock';
import { DEFAULT_FOOTER_TEXT_STYLE } from '../../../components/print/ReportFooterBlock';
import type {
  FooterPlacement,
  FooterTextAlign,
  FooterTextStyle,
  IdentityFieldConfig,
  PaperSize,
  QrSigner,
  ReportDesignTheme,
  ReportFontFamily,
  ReportTypographyConfig,
  TargetAspectConfig,
} from '../../../types';

type LayoutTab = 'visual' | 'qr' | 'identity' | 'targets' | 'typography';

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const LayoutSettingPage: React.FC = () => {
  const {
    institution,
    layoutSettings,
    qrSigners,
    logoDataUrl,
    kopDataUrl,
    footerDataUrl,
    refresh,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<LayoutTab>('visual');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Tab 1: Visual & Paper state
  const [footerText, setFooterText] = useState('');
  const [footerStyle, setFooterStyle] = useState<FooterTextStyle>(DEFAULT_FOOTER_TEXT_STYLE);
  const [footerPlacement, setFooterPlacement] = useState<FooterPlacement>({
    cover: true,
    identity: true,
    transcript: true,
    portal: true,
  });
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [printMarginMm, setPrintMarginMm] = useState<number>(12);
  const [reportTheme, setReportTheme] = useState<ReportDesignTheme>('GREEN');
  const [reportFont, setReportFont] = useState<ReportFontFamily>('MODERN');
  const [showKopBorder, setShowKopBorder] = useState<boolean>(false);
  const [showClassLedger, setShowClassLedger] = useState<boolean>(true);

  // Tab 2: QR Signer form
  const [showQrForm, setShowQrForm] = useState(false);
  const [editingSigner, setEditingSigner] = useState<QrSigner | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signerPosition, setSignerPosition] = useState('');
  const [signerIdentityNo, setSignerIdentityNo] = useState('');
  const [signerSlug, setSignerSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [showOnIdentity, setShowOnIdentity] = useState(false);
  const [showOnTranscript, setShowOnTranscript] = useState(true);
  const [useElectronicSig, setUseElectronicSig] = useState(true);
  const [signerSortOrder, setSignerSortOrder] = useState(1);
  const [signerActive, setSignerActive] = useState(true);

  // Tab 3: Identity fields config
  const [identityFields, setIdentityFields] = useState<IdentityFieldConfig[]>(
    DEFAULT_IDENTITY_FIELDS_CONFIG
  );

  // Tab 4: Target aspects config
  const [targetAspects, setTargetAspects] = useState<TargetAspectConfig[]>(
    DEFAULT_TARGET_ASPECTS_CONFIG
  );

  // Tab 5: Report Typography config
  const [reportTypography, setReportTypography] = useState<ReportTypographyConfig>(
    DEFAULT_REPORT_TYPOGRAPHY
  );

  useEffect(() => {
    if (institution) {
      setFooterText(institution.footer_signature_text ?? '');
    }
  }, [institution]);

  useEffect(() => {
    if (layoutSettings) {
      setFooterPlacement(layoutSettings.footer_placement);
      setFooterStyle({
        bold: layoutSettings.footer_text_style?.bold ?? false,
        italic: layoutSettings.footer_text_style?.italic ?? false,
        font_size_px: layoutSettings.footer_text_style?.font_size_px ?? 11,
        align: layoutSettings.footer_text_style?.align ?? 'center',
      });
      setPaperSize(layoutSettings.paper_size);
      setPrintMarginMm(layoutSettings.print_margin_mm ?? 12);
      setReportTheme(layoutSettings.report_theme ?? 'GREEN');
      setReportFont(layoutSettings.report_font ?? 'MODERN');
      setShowKopBorder(layoutSettings.show_kop_border ?? false);
      setShowClassLedger(layoutSettings.show_class_ledger_in_portal);
      setIdentityFields(
        [...layoutSettings.identity_fields_config].sort(
          (a, b) => a.sort_order - b.sort_order
        )
      );
      setTargetAspects(
        [...layoutSettings.target_aspects_config].sort(
          (a, b) => a.sort_order - b.sort_order
        )
      );
      setReportTypography(mergeReportTypography(layoutSettings.report_typography));
    }
  }, [layoutSettings]);

  const handleImageUpload = async (
    field: 'kop_image_ref' | 'logo_image_ref' | 'footer_image_ref',
    assetKey: string,
    label: string,
    dataUrl: string
  ) => {
    if (!layoutSettings) return;
    setError(null);
    await dataRepository.saveImageAsset(assetKey, dataUrl);
    await dataRepository.update('layout_settings', layoutSettings.id, {
      [field]: assetKey,
    });
    await dataRepository.logActivity('UPDATE_LAYOUT', `Mengunggah aset gambar ${label}.`);
    setSuccessMsg(`Gambar ${label} berhasil disimpan.`);
    await refresh();
  };

  const handleImageRemove = async (
    field: 'kop_image_ref' | 'logo_image_ref' | 'footer_image_ref',
    assetKey: string,
    label: string
  ) => {
    if (!layoutSettings) return;
    await dataRepository.deleteImageAsset(assetKey);
    await dataRepository.update('layout_settings', layoutSettings.id, {
      [field]: null,
    });
    await dataRepository.logActivity('UPDATE_LAYOUT', `Menghapus aset gambar ${label}.`);
    setSuccessMsg(`Gambar ${label} telah dihapus.`);
    await refresh();
  };

  const handleSaveVisualSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!layoutSettings) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await dataRepository.update('layout_settings', layoutSettings.id, {
        footer_placement: footerPlacement,
        footer_text_style: {
          ...footerStyle,
          font_size_px: Math.max(8, Math.min(24, Number(footerStyle.font_size_px) || 11)),
        },
        paper_size: paperSize,
        print_margin_mm: Math.max(5, Math.min(35, Number(printMarginMm) || 12)),
        report_theme: reportTheme,
        report_font: reportFont,
        show_kop_border: showKopBorder,
        show_class_ledger_in_portal: showClassLedger,
      });
      if (institution) {
        await dataRepository.update('institutions', institution.id, {
          footer_signature_text: footerText.trim(),
        });
      }
      await dataRepository.logActivity(
        'UPDATE_LAYOUT',
        `Menyimpan pengaturan kertas (${paperSize}, margin ${printMarginMm}mm) & footer.`
      );
      setSuccessMsg('Pengaturan tampilan kertas & footer berhasil disimpan.');
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  // QR Signer CRUD
  const openNewSigner = () => {
    setEditingSigner(null);
    setSignerName('');
    setSignerPosition('');
    setSignerIdentityNo('');
    setSignerSlug('');
    setSlugManuallyEdited(false);
    setShowOnIdentity(false);
    setShowOnTranscript(true);
    setUseElectronicSig(true);
    setSignerSortOrder(qrSigners.length + 1);
    setSignerActive(true);
    setError(null);
    setShowQrForm(true);
  };

  const openEditSigner = (q: QrSigner) => {
    setEditingSigner(q);
    setSignerName(q.full_name);
    setSignerPosition(q.position_title);
    setSignerIdentityNo(q.identity_number ?? '');
    setSignerSlug(q.custom_slug);
    setSlugManuallyEdited(true);
    setShowOnIdentity(q.show_on_identity_page);
    setShowOnTranscript(q.show_on_transcript_page);
    setUseElectronicSig(q.use_electronic_signature !== false);
    setSignerSortOrder(q.sort_order);
    setSignerActive(q.is_active);
    setError(null);
    setShowQrForm(true);
  };

  const handleSaveSigner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanName = signerName.trim().replace(/\s+/g, ' ');
    const cleanPos = signerPosition
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n');
    const cleanSlug = sanitizeSlug(signerSlug);

    if (!cleanName || !cleanPos || !cleanSlug) {
      setError('Nama Lengkap, Jabatan, dan Slug Tautan Validasi wajib diisi.');
      return;
    }

    if (signerActive && showOnTranscript) {
      const otherTranscriptCount = qrSigners.filter(
        (q) => q.id !== editingSigner?.id && q.is_active && q.show_on_transcript_page
      ).length;
      if (otherTranscriptCount >= 5) {
        setError('Maksimal 5 penandatangan aktif untuk Lembar Nilai / Transkrip.');
        return;
      }
    }

    if (signerActive && showOnIdentity) {
      const otherIdentityCount = qrSigners.filter(
        (q) => q.id !== editingSigner?.id && q.is_active && q.show_on_identity_page
      ).length;
      if (otherIdentityCount >= 5) {
        setError('Maksimal 5 penandatangan aktif untuk Halaman Identitas.');
        return;
      }
    }

    try {
      if (editingSigner) {
        await dataRepository.update('qr_signers', editingSigner.id, {
          full_name: cleanName,
          position_title: cleanPos,
          identity_number: signerIdentityNo.trim() || null,
          custom_slug: cleanSlug,
          show_on_identity_page: showOnIdentity,
          show_on_transcript_page: showOnTranscript,
          use_electronic_signature: useElectronicSig,
          sort_order: signerSortOrder,
          is_active: signerActive,
        });
        await dataRepository.logActivity(
          'UPDATE_QR_SIGNER',
          `Memperbarui penandatangan QR "${cleanName}" (/ttd/${cleanSlug}).`
        );
        setSuccessMsg(`Penandatangan "/ttd/${cleanSlug}" berhasil diperbarui.`);
      } else {
        await dataRepository.create('qr_signers', {
          full_name: cleanName,
          position_title: cleanPos,
          identity_number: signerIdentityNo.trim() || null,
          custom_slug: cleanSlug,
          show_on_identity_page: showOnIdentity,
          show_on_transcript_page: showOnTranscript,
          use_electronic_signature: useElectronicSig,
          sort_order: signerSortOrder,
          is_active: signerActive,
        });
        await dataRepository.logActivity(
          'CREATE_QR_SIGNER',
          `Menambahkan penandatangan QR "${cleanName}" (/ttd/${cleanSlug}).`
        );
        setSuccessMsg(`Penandatangan "/ttd/${cleanSlug}" berhasil ditambahkan.`);
      }
      setShowQrForm(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan penandatangan QR.');
    }
  };

  const handleQuickToggleSigner = async (
    q: QrSigner,
    field: 'show_on_transcript_page' | 'show_on_identity_page' | 'use_electronic_signature'
  ) => {
    setError(null);
    setSuccessMsg(null);
    const currentVal =
      field === 'use_electronic_signature'
        ? q.use_electronic_signature !== false
        : Boolean(q[field]);
    const nextVal = !currentVal;

    if (field === 'show_on_transcript_page' && nextVal && q.is_active) {
      const activeTranscriptCount = qrSigners.filter(
        (item) => item.id !== q.id && item.is_active && item.show_on_transcript_page
      ).length;
      if (activeTranscriptCount >= 3) {
        setError('Maksimal 3 penandatangan aktif untuk Lembar Nilai / Transkrip.');
        return;
      }
    }

    await dataRepository.update('qr_signers', q.id, {
      [field]: nextVal,
    });
    await refresh();
  };

  const handleDeleteSigner = async (q: QrSigner) => {
    if (!window.confirm(`Hapus penandatangan QR "${q.full_name}" (/ttd/${q.custom_slug})?`)) {
      return;
    }
    await dataRepository.delete('qr_signers', q.id);
    await dataRepository.logActivity(
      'DELETE_QR_SIGNER',
      `Menghapus penandatangan QR "${q.full_name}" (/ttd/${q.custom_slug}).`
    );
    await refresh();
  };

  // Reorder helpers for Identity & Target configs
  const moveIdentityField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= identityFields.length) return;
    const copy = [...identityFields];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setIdentityFields(copy.map((item, i) => ({ ...item, sort_order: i + 1 })));
  };

  const moveTargetAspect = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= targetAspects.length) return;
    const copy = [...targetAspects];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setTargetAspects(copy.map((item, i) => ({ ...item, sort_order: i + 1 })));
  };

  const handleSaveIdentityConfig = async () => {
    if (!layoutSettings) return;
    setSaving(true);
    setSuccessMsg(null);
    try {
      await dataRepository.update('layout_settings', layoutSettings.id, {
        identity_fields_config: identityFields,
      });
      await dataRepository.logActivity(
        'UPDATE_LAYOUT',
        'Memperbarui susunan & visibilitas kolom Identitas Peserta Didik.'
      );
      setSuccessMsg('Konfigurasi kolom Identitas Peserta Didik berhasil disimpan.');
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTargetConfig = async () => {
    if (!layoutSettings) return;
    setSaving(true);
    setSuccessMsg(null);
    try {
      await dataRepository.update('layout_settings', layoutSettings.id, {
        target_aspects_config: targetAspects,
      });
      await dataRepository.logActivity(
        'UPDATE_LAYOUT',
        'Memperbarui susunan & label Aspek Nilai Target.'
      );
      setSuccessMsg('Susunan Aspek Nilai Target berhasil disimpan.');
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Palette className="w-6 h-6 text-whi-primary" />
          <span>Layout Setting, QR Signer & Kustomisasi Rapor</span>
        </h1>
        <p className="text-sm text-slate-500">
          Atur Kop/Logo/Footer, QR Code penandatangan digital, kolom Identitas Santri, dan susunan Aspek Nilai Target.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('visual')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'visual'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>1. Kop, Logo, Footer & Kertas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'qr'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <QrCode className="w-4 h-4" />
          <span>2. QR Penandatangan ({qrSigners.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('identity')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'identity'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <UserSquare2 className="w-4 h-4" />
          <span>3. Kolom Identitas Santri</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('targets')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'targets'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <ListChecks className="w-4 h-4" />
          <span>4. Susunan Aspek Target</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('typography')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'typography'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <Type className="w-4 h-4" />
          <span>5. Tipografi & Teks Rapor</span>
        </button>
      </div>

      {/* TAB 1: KOP, LOGO, FOOTER & KERTAS */}
      {activeTab === 'visual' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ImageUploadDropzone
              label="Kop / Header Rapor"
              helperText="Tampil di bagian atas Lembar Nilai Rapor & Identitas."
              previewUrl={kopDataUrl}
              onUpload={(url) => handleImageUpload('kop_image_ref', 'asset_kop', 'Kop Rapor', url)}
              onRemove={() => handleImageRemove('kop_image_ref', 'asset_kop', 'Kop Rapor')}
            />
            <ImageUploadDropzone
              label="Logo Lembaga"
              helperText="Tampil di Cover, Portal Publik, Login, Sidebar & Validasi QR."
              previewUrl={logoDataUrl}
              onUpload={(url) =>
                handleImageUpload('logo_image_ref', 'asset_logo', 'Logo Lembaga', url)
              }
              onRemove={() =>
                handleImageRemove('logo_image_ref', 'asset_logo', 'Logo Lembaga')
              }
            />
            <ImageUploadDropzone
              label="Banner Footer Rapor"
              helperText="Banner kaki halaman opsional di bawah dokumen cetak/portal."
              previewUrl={footerDataUrl}
              onUpload={(url) =>
                handleImageUpload('footer_image_ref', 'asset_footer', 'Footer Rapor', url)
              }
              onRemove={() =>
                handleImageRemove('footer_image_ref', 'asset_footer', 'Footer Rapor')
              }
            />
          </div>

          <form
            onSubmit={handleSaveVisualSettings}
            className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h2 className="font-bold text-slate-900 mb-2">Ukuran Kertas & Margin Cetak</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ukuran Kertas
                    </label>
                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="A4">A4 (210 × 297 mm)</option>
                      <option value="F4">F4 / Folio (215 × 330 mm)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Margin Cetak (mm)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={35}
                      value={printMarginMm}
                      onChange={(e) => setPrintMarginMm(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Desain / Tema Warna Rapor
                    </label>
                    <select
                      value={reportTheme}
                      onChange={(e) => setReportTheme(e.target.value as ReportDesignTheme)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="GREEN">Hijau Islami (Standar WHI)</option>
                      <option value="MONOCHROME">Hitam Putih (Formal / Monokrom)</option>
                      <option value="NAVY">Biru Klasik (Navy)</option>
                      <option value="GOLD">Emas Elegan (Coklat Klasik)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jenis Font Cetak Rapor
                    </label>
                    <select
                      value={reportFont}
                      onChange={(e) => setReportFont(e.target.value as ReportFontFamily)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="MODERN">Modern (Plus Jakarta Sans)</option>
                      <option value="TIMES">Times New Roman</option>
                      <option value="CAMBRIA">Cambria</option>
                      <option value="BOOK_ANTIQUE">Book Antiqua (Klasik)</option>
                      <option value="VERDANA">Verdana</option>
                      <option value="MONTSERRAT">Montserrat</option>
                      <option value="POPPINS">Poppins</option>
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 mt-4 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={showKopBorder}
                    onChange={(e) => setShowKopBorder(e.target.checked)}
                    className="accent-whi-primary"
                  />
                  <span>
                    Tambahkan Garis Pemisah di Bawah Kop (matikan jika gambar kop sudah memiliki garis agar tidak dobel)
                  </span>
                </label>
              </div>

              <div>
                <h2 className="font-bold text-slate-900 mb-2">Teks & Penempatan Footer</h2>
                <div className="mb-3 space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Teks Footer Rapor Digital *
                  </label>
                  <input
                    type="text"
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    required
                    placeholder="Dibuat oleh Rapdig (Rapor Digital)..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-white">
                      <button
                        type="button"
                        title="Tebal (Bold)"
                        onClick={() =>
                          setFooterStyle((prev) => ({ ...prev, bold: !prev.bold }))
                        }
                        className={`px-2.5 py-1.5 text-xs flex items-center gap-1 transition-colors ${
                          footerStyle.bold
                            ? 'bg-whi-primary text-white font-bold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                        <span>Bold</span>
                      </button>
                      <button
                        type="button"
                        title="Miring (Italic)"
                        onClick={() =>
                          setFooterStyle((prev) => ({ ...prev, italic: !prev.italic }))
                        }
                        className={`px-2.5 py-1.5 text-xs border-l border-slate-300 flex items-center gap-1 transition-colors ${
                          footerStyle.italic
                            ? 'bg-whi-primary text-white font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Italic className="w-3.5 h-3.5" />
                        <span>Italic</span>
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1">
                      <span className="text-[11px] font-medium text-slate-600">Ukuran</span>
                      <input
                        type="number"
                        min={8}
                        max={24}
                        value={footerStyle.font_size_px}
                        onChange={(e) =>
                          setFooterStyle((prev) => ({
                            ...prev,
                            font_size_px: Number(e.target.value) || 11,
                          }))
                        }
                        className="w-12 text-xs font-mono text-slate-800 border-0 focus:outline-none text-center"
                      />
                      <span className="text-[11px] text-slate-500">px</span>
                    </div>

                    <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-white">
                      {(
                        [
                          ['left', 'Rata Kiri', AlignLeft],
                          ['center', 'Tengah', AlignCenter],
                          ['right', 'Rata Kanan', AlignRight],
                        ] as Array<[FooterTextAlign, string, React.FC<{ className?: string }>]>
                      ).map(([alignKey, title, Icon], idx) => (
                        <button
                          key={alignKey}
                          type="button"
                          title={title}
                          onClick={() =>
                            setFooterStyle((prev) => ({ ...prev, align: alignKey }))
                          }
                          className={`px-2.5 py-1.5 text-xs flex items-center gap-1 transition-colors ${
                            idx > 0 ? 'border-l border-slate-300' : ''
                          } ${
                            footerStyle.align === alignKey
                              ? 'bg-whi-primary text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2">
                    <p
                      className={`text-slate-500 ${
                        footerStyle.align === 'left'
                          ? 'text-left'
                          : footerStyle.align === 'right'
                            ? 'text-right'
                            : 'text-center'
                      }`}
                      style={{
                        fontSize: `${footerStyle.font_size_px}px`,
                        fontWeight: footerStyle.bold ? 700 : 400,
                        fontStyle: footerStyle.italic ? 'italic' : 'normal',
                      }}
                    >
                      {footerText || 'Contoh tampilan footer rapor digital...'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  {(
                    [
                      ['cover', 'Cover Rapor'],
                      ['identity', 'Identitas Peserta Didik'],
                      ['transcript', 'Lembar Nilai Rapor'],
                      ['portal', 'Portal Cek Rapor'],
                    ] as Array<[keyof FooterPlacement, string]>
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="inline-flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={footerPlacement[key]}
                        onChange={(e) =>
                          setFooterPlacement((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="accent-whi-primary"
                      />
                      <span className="text-xs font-medium text-slate-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showClassLedger}
                  onChange={(e) => setShowClassLedger(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Tampilkan tombol "Lihat Leger Satu Kelas" di Portal Wali Santri</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Visual'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: QR PENANDATANGAN DIGITAL */}
      {activeTab === 'qr' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-xl border border-emerald-100 p-4">
            <div className="text-xs sm:text-sm text-slate-600">
              Kelola penandatangan rapor (<strong>1, 2, atau 3 orang</strong> di Transkrip &amp; penandatangan Identitas), serta atur apakah memakai <strong>TTD Elektronik (QR Code)</strong> atau tanda tangan manual.
            </div>
            <button
              type="button"
              onClick={openNewSigner}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Penandatangan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-emerald-100 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-whi-dark uppercase">
                  Penandatangan Transkrip Nilai (1–5 Orang)
                </p>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-whi-primary text-[11px] font-semibold">
                  {qrSigners.filter((q) => q.is_active && q.show_on_transcript_page).slice(0, 5).length} / 5 Aktif
                </span>
              </div>
              {qrSigners.filter((q) => q.is_active && q.show_on_transcript_page).length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada penandatangan dipilih untuk Transkrip.</p>
              ) : (
                <div className="space-y-1.5">
                  {qrSigners
                    .filter((q) => q.is_active && q.show_on_transcript_page)
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .slice(0, 5)
                    .map((q, i) => (
                      <div key={q.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-2.5 py-1.5">
                        <span className="font-medium text-slate-800 truncate">
                          {i + 1}. {q.position_title} — <strong>{q.full_name}</strong>
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0 ml-2">
                          {q.use_electronic_signature !== false ? 'TTD Elektronik (QR)' : 'TTD Manual'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-emerald-100 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-whi-dark uppercase">
                  Penandatangan Halaman Identitas
                </p>
                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-semibold">
                  {qrSigners.filter((q) => q.is_active && q.show_on_identity_page).slice(0, 5).length} / 5 Aktif
                </span>
              </div>
              {qrSigners.filter((q) => q.is_active && q.show_on_identity_page).length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada penandatangan dipilih untuk Halaman Identitas.</p>
              ) : (
                <div className="space-y-1.5">
                  {qrSigners
                    .filter((q) => q.is_active && q.show_on_identity_page)
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .slice(0, 5)
                    .map((q, i) => (
                      <div key={q.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-2.5 py-1.5">
                        <span className="font-medium text-slate-800 truncate">
                          {i + 1}. {q.position_title} — <strong>{q.full_name}</strong>
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0 ml-2">
                          {q.use_electronic_signature !== false ? 'TTD Elektronik (QR)' : 'TTD Manual'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>

          {showQrForm && (
            <form
              onSubmit={handleSaveSigner}
              className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900">
                  {editingSigner ? 'Edit Penandatangan QR' : 'Tambah Penandatangan QR Baru'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowQrForm(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Penandatangan *
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    required
                    placeholder="KH. Ahmad Zainuddin"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jabatan * <span className="font-normal text-slate-400">(Tekan Enter untuk 2 baris)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={signerPosition}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSignerPosition(val);
                      if (!slugManuallyEdited) {
                        setSignerSlug(sanitizeSlug(val));
                      }
                    }}
                    required
                    placeholder={'Kepala Madrasah Diniyah\nPP. Wahyu Hidayatul Islam'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Identitas / NIY (Opsional)
                  </label>
                  <input
                    type="text"
                    value={signerIdentityNo}
                    onChange={(e) => setSignerIdentityNo(e.target.value)}
                    placeholder="NIY. 19850101..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Slug / Link Validasi Kustom *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSignerSlug(sanitizeSlug(signerPosition));
                        setSlugManuallyEdited(false);
                      }}
                      className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                    >
                      Isi dari Jabatan
                    </button>
                  </div>
                  <div className="flex items-center">
                    <span className="px-2.5 py-2 bg-slate-100 border border-r-0 border-slate-300 rounded-l-lg text-xs text-slate-600 font-mono">
                      /ttd/
                    </span>
                    <input
                      type="text"
                      value={signerSlug}
                      onChange={(e) => {
                        setSlugManuallyEdited(true);
                        setSignerSlug(sanitizeSlug(e.target.value));
                      }}
                      required
                      placeholder="kepala-madrasah-diniyah"
                      className="flex-1 rounded-r-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan Tampil</label>
                  <input
                    type="number"
                    min={1}
                    value={signerSortOrder}
                    onChange={(e) => setSignerSortOrder(Number(e.target.value))}
                    className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-4 text-xs font-medium text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={showOnTranscript}
                      onChange={(e) => setShowOnTranscript(e.target.checked)}
                      className="accent-whi-primary"
                    />
                    <span>TTD di Transkrip Nilai</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={showOnIdentity}
                      onChange={(e) => setShowOnIdentity(e.target.checked)}
                      className="accent-whi-primary"
                    />
                    <span>TTD di Halaman Identitas</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={useElectronicSig}
                      onChange={(e) => setUseElectronicSig(e.target.checked)}
                      className="accent-whi-primary"
                    />
                    <span>Pakai TTD Elektronik (QR Code)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={signerActive}
                      onChange={(e) => setSignerActive(e.target.checked)}
                      className="accent-whi-primary"
                    />
                    <span>Aktif</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary text-white text-sm font-semibold"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Penandatangan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrForm(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm"
                >
                  <X className="w-4 h-4" />
                  <span>Batal</span>
                </button>
              </div>
            </form>
          )}

          {qrSigners.length === 0 ? (
            <div className="bg-white rounded-xl border border-emerald-100 p-8 text-center text-sm text-slate-500">
              Belum ada penandatangan QR terdaftar. Klik <strong>Tambah Penandatangan</strong> untuk membuat QR Code pengesahan digital.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {qrSigners.map((q) => (
                <div
                  key={q.id}
                  className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between ${
                    q.is_active ? 'border-emerald-200' : 'border-slate-200 opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-mono text-whi-primary font-semibold">
                        /ttd/{q.custom_slug}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          q.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {q.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <QrSignerBlock signer={q} size={96} />
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleQuickToggleSigner(q, 'show_on_transcript_page')}
                        className={`px-2 py-0.5 rounded font-medium border transition-colors ${
                          q.show_on_transcript_page
                            ? 'bg-whi-soft text-whi-dark border-emerald-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {q.show_on_transcript_page ? '✓ TTD Transkrip' : '+ TTD Transkrip'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickToggleSigner(q, 'show_on_identity_page')}
                        className={`px-2 py-0.5 rounded font-medium border transition-colors ${
                          q.show_on_identity_page
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {q.show_on_identity_page ? '✓ TTD Identitas' : '+ TTD Identitas'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickToggleSigner(q, 'use_electronic_signature')}
                        className={`px-2 py-0.5 rounded font-medium border transition-colors ${
                          q.use_electronic_signature !== false
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {q.use_electronic_signature !== false ? 'QR Elektronik' : 'TTD Manual'}
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                    <a
                      href={`/ttd/${q.custom_slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-whi-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Uji Link QR</span>
                    </a>
                    <div className="space-x-1">
                      <button
                        type="button"
                        onClick={() => openEditSigner(q)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSigner(q)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: KOLOM HALAMAN IDENTITAS PESERTA DIDIK */}
      {activeTab === 'identity' && (
        <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">
                Kustomisasi Kolom Halaman Identitas Peserta Didik
              </h2>
              <p className="text-xs text-slate-500">
                Pilih, ubah label, dan urutkan field Master Data Santri yang tampil pada halaman cetak Identitas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIdentityFields(DEFAULT_IDENTITY_FIELDS_CONFIG)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-24">Urut</th>
                  <th className="py-2.5 px-3 w-24">Tampilkan</th>
                  <th className="py-2.5 px-3 w-44">Kunci Field</th>
                  <th className="py-2.5 px-3">Label di Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {identityFields.map((field, idx) => (
                  <tr key={field.key} className={field.visible ? '' : 'opacity-60'}>
                    <td className="py-2 px-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveIdentityField(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveIdentityField(idx, 1)}
                          disabled={idx === identityFields.length - 1}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={field.visible}
                        onChange={(e) =>
                          setIdentityFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, visible: e.target.checked } : item
                            )
                          )
                        }
                        className="w-4 h-4 accent-whi-primary"
                      />
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-500">{field.key}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) =>
                          setIdentityFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveIdentityConfig}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Kolom Identitas'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: SUSUNAN ASPEK NILAI TARGET */}
      {activeTab === 'targets' && (
        <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">Pengaturan Susunan Aspek Nilai Target</h2>
              <p className="text-xs text-slate-500">
                Urutan dan label di sini otomatis menyeragamkan tampilan Form Input Kelas dan Lembar Cetak Rapor.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTargetAspects(DEFAULT_TARGET_ASPECTS_CONFIG)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-24">Urut</th>
                  <th className="py-2.5 px-3 w-24">Tampilkan</th>
                  <th className="py-2.5 px-3 w-36">Kode Aspek</th>
                  <th className="py-2.5 px-3">Label Aspek Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {targetAspects.map((aspect, idx) => (
                  <tr key={aspect.key} className={aspect.visible ? '' : 'opacity-60'}>
                    <td className="py-2 px-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTargetAspect(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTargetAspect(idx, 1)}
                          disabled={idx === targetAspects.length - 1}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={aspect.visible}
                        onChange={(e) =>
                          setTargetAspects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, visible: e.target.checked } : item
                            )
                          )
                        }
                        className="w-4 h-4 accent-whi-primary"
                      />
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-500">{aspect.key}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={aspect.label}
                        onChange={(e) =>
                          setTargetAspects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveTargetConfig}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Susunan Aspek Target'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: TIPOGRAFI & UKURAN TEKS RAPOR */}
      {activeTab === 'typography' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-white rounded-xl border border-emerald-100 p-4">
            <div>
              <h2 className="font-bold text-slate-900">Pengaturan Ukuran, Tebal & Miring Teks Rapor</h2>
              <p className="text-xs text-slate-500">
                Sesuaikan ukuran font (px), ketebalan (Bold), dan gaya miring (Italic) untuk setiap bagian Cover, Kop, Identitas, maupun Transkrip Nilai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReportTypography(DEFAULT_REPORT_TYPOGRAPHY)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset ke Default</span>
            </button>
          </div>

          {TYPOGRAPHY_GROUPS.map((group) => (
            <div
              key={group.title}
              className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-sm font-bold text-whi-dark">{group.title}</h3>
                <p className="text-xs text-slate-500">{group.description}</p>
              </div>
              <div className="divide-y divide-slate-100">
                {group.fields.map((field) => {
                  const current = reportTypography[field.key];
                  const minPx = field.minPx ?? 8;
                  const maxPx = field.maxPx ?? 64;
                  return (
                    <div
                      key={field.key}
                      className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">{field.label}</p>
                        <p
                          className="text-slate-600 truncate mt-0.5"
                          style={{
                            fontSize: `${Math.min(current.font_size_px, 24)}px`,
                            fontWeight: current.bold ? 700 : 400,
                            fontStyle: current.italic ? 'italic' : 'normal',
                          }}
                        >
                          {field.sample}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1">
                          <span className="text-[11px] font-medium text-slate-500">Ukuran</span>
                          <input
                            type="number"
                            min={minPx}
                            max={maxPx}
                            value={current.font_size_px}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              setReportTypography((prev) => ({
                                ...prev,
                                [field.key]: {
                                  ...prev[field.key],
                                  font_size_px: Number.isFinite(raw) ? raw : minPx,
                                },
                              }));
                            }}
                            className="w-12 text-xs font-mono text-slate-900 border-0 focus:outline-none text-center"
                          />
                          <span className="text-[11px] text-slate-500">px</span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setReportTypography((prev) => ({
                              ...prev,
                              [field.key]: {
                                ...prev[field.key],
                                bold: !prev[field.key].bold,
                              },
                            }))
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                            current.bold
                              ? 'bg-whi-primary text-white border-whi-primary font-bold'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Bold className="w-3.5 h-3.5" />
                          <span>Bold</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setReportTypography((prev) => ({
                              ...prev,
                              [field.key]: {
                                ...prev[field.key],
                                italic: !prev[field.key].italic,
                              },
                            }))
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                            current.italic
                              ? 'bg-whi-primary text-white border-whi-primary font-semibold'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Italic className="w-3.5 h-3.5" />
                          <span>Italic</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (!layoutSettings) return;
                setSaving(true);
                setError(null);
                setSuccessMsg(null);
                try {
                  const clamped: ReportTypographyConfig = { ...reportTypography };
                  for (const k of Object.keys(clamped) as Array<keyof ReportTypographyConfig>) {
                    const v = clamped[k];
                    clamped[k] = {
                      font_size_px: Math.max(8, Math.min(72, Number(v.font_size_px) || 12)),
                      bold: Boolean(v.bold),
                      italic: Boolean(v.italic),
                    };
                  }
                  await dataRepository.update('layout_settings', layoutSettings.id, {
                    report_typography: clamped,
                  });
                  await dataRepository.logActivity(
                    'UPDATE_LAYOUT',
                    'Menyimpan pengaturan tipografi (ukuran, tebal, miring) teks rapor.'
                  );
                  setSuccessMsg('Pengaturan tipografi & ukuran teks rapor berhasil disimpan.');
                  await refresh();
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Tipografi Rapor'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
