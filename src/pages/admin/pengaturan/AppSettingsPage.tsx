import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  Edit3,
  Globe,
  ImagePlus,
  Lock,
  MessageCircle,
  Palette,
  Plus,
  Settings,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { DEFAULT_PORTAL_UNPUBLISHED_STATUSES } from '../../../constants';
import type {
  BgTarget,
  FooterLogoLayout,
  FooterPlacementMode,
  GlobalPortalReleaseStatus,
  GlobalPortalUnpublishedReason,
  PortalUnpublishedStatusItem,
} from '../../../types';
import {
  formatCutOffCountdown,
  getCutOffRemainingMs,
  isCutOffLocked,
  toDateTimeLocalValue,
} from '../../../utils/cutoffHelper';
import { normalizeAndValidateWa } from '../../../utils/validators';

type SettingsTab = 'general' | 'portal' | 'appearance' | 'cutoff';

export const AppSettingsPage: React.FC = () => {
  const { appSettings, layoutSettings, logoDataUrl, bgDataUrl, secretariatLogoDataUrl, refreshEntities } =
    useAppData();

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [appName, setAppName] = useState('Rapor Digital');
  const [appSubtitle, setAppSubtitle] = useState('Madin PP. Wahyu Hidayatul Islam');
  const [secretariatWa, setSecretariatWa] = useState('085854772280');
  const [bgTarget, setBgTarget] = useState<BgTarget>('NONE');
  const [portalReleaseStatus, setPortalReleaseStatus] =
    useState<GlobalPortalReleaseStatus>('TAYANG');
  const [portalUnpublishedReason, setPortalUnpublishedReason] =
    useState<GlobalPortalUnpublishedReason>('BELUM_DIBUKA');
  const [portalUnpublishedStatuses, setPortalUnpublishedStatuses] = useState<
    PortalUnpublishedStatusItem[]
  >(DEFAULT_PORTAL_UNPUBLISHED_STATUSES);
  const [portalUnpublishedTitle, setPortalUnpublishedTitle] = useState<string>(
    DEFAULT_PORTAL_UNPUBLISHED_STATUSES[0].title
  );
  const [portalUnpublishedMessage, setPortalUnpublishedMessage] = useState<string>(
    DEFAULT_PORTAL_UNPUBLISHED_STATUSES[0].message
  );
  const [portalUnpublishedNote, setPortalUnpublishedNote] = useState<string>('');
  const [showUnpubForm, setShowUnpubForm] = useState(false);
  const [editingUnpubCode, setEditingUnpubCode] = useState<string | null>(null);
  const [unpubCodeDraft, setUnpubCodeDraft] = useState('');
  const [unpubShortDraft, setUnpubShortDraft] = useState('');
  const [unpubTitleDraft, setUnpubTitleDraft] = useState('');
  const [unpubMsgDraft, setUnpubMsgDraft] = useState('');
  const [enableManual, setEnableManual] = useState(true);
  const [enableQrScan, setEnableQrScan] = useState(true);
  const [portalSkipNis, setPortalSkipNis] = useState(false);
  const [logoSizePx, setLogoSizePx] = useState<number>(85);
  const [footerPlacement, setFooterPlacement] = useState<FooterPlacementMode>('BELOW_CARD');
  const [footerLogoLayout, setFooterLogoLayout] = useState<FooterLogoLayout>('AUTO');
  const [footerLogoSizePx, setFooterLogoSizePx] = useState<number>(28);
  const [showFooterText, setShowFooterText] = useState<boolean>(false);
  const [cutoffLocked, setCutoffLocked] = useState<boolean>(false);
  const [cutoffDeadlineLocal, setCutoffDeadlineLocal] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (appSettings) {
      setAppName(appSettings.app_name || 'Rapor Digital');
      setAppSubtitle(appSettings.app_subtitle || 'Madin PP. Wahyu Hidayatul Islam');
      setSecretariatWa(appSettings.secretariat_wa || '085854772280');
      setBgTarget(appSettings.bg_target || 'NONE');
      const list =
        appSettings.portal_unpublished_statuses && appSettings.portal_unpublished_statuses.length > 0
          ? appSettings.portal_unpublished_statuses
          : DEFAULT_PORTAL_UNPUBLISHED_STATUSES;
      const savedReason = appSettings.portal_unpublished_reason ?? list[0]?.code ?? 'BELUM_DIBUKA';
      const matched = list.find((item) => item.code === savedReason) ?? list[0];
      setPortalReleaseStatus(appSettings.portal_release_status ?? 'TAYANG');
      setPortalUnpublishedStatuses(list);
      setPortalUnpublishedReason(savedReason);
      setPortalUnpublishedTitle(appSettings.portal_unpublished_title?.trim() || matched?.title || '');
      setPortalUnpublishedMessage(appSettings.portal_unpublished_message?.trim() || matched?.message || '');
      setPortalUnpublishedNote(appSettings.portal_unpublished_note ?? '');
      setEnableManual(appSettings.enable_portal_manual ?? true);
      setEnableQrScan(appSettings.enable_portal_qr_scan ?? true);
      setPortalSkipNis(Boolean(appSettings.portal_skip_nis));
      setLogoSizePx(appSettings.logo_size_px ?? 85);
      setFooterPlacement(appSettings.footer_placement ?? 'BELOW_CARD');
      setFooterLogoLayout(appSettings.footer_logo_layout ?? 'AUTO');
      setFooterLogoSizePx(appSettings.footer_logo_size_px ?? 28);
      setShowFooterText(appSettings.show_footer_text ?? false);
      setCutoffLocked(Boolean(appSettings.cutoff_locked));
      setCutoffDeadlineLocal(toDateTimeLocalValue(appSettings.cutoff_deadline_at));
    }
  }, [appSettings]);

  useEffect(() => {
    if (!cutoffDeadlineLocal) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cutoffDeadlineLocal]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const waRes = normalizeAndValidateWa(secretariatWa);
    if (!waRes.valid) {
      setError(waRes.error || 'Format nomor WhatsApp tidak valid.');
      return;
    }

    if (portalReleaseStatus === 'TAYANG' && !enableManual && !enableQrScan) {
      setError('Minimal satu metode Cek Rapor (Input Manual atau Scan QR) harus diaktifkan.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        app_name: appName.trim() || 'Rapor Digital',
        app_subtitle: appSubtitle.trim() || 'Madin PP. Wahyu Hidayatul Islam',
        secretariat_wa: waRes.normalized ?? '6285854772280',
        bg_target: bgTarget,
        logo_size_px: Math.min(160, Math.max(40, Number(logoSizePx) || 85)),
        footer_placement: footerPlacement,
        footer_logo_layout: footerLogoLayout,
        footer_logo_size_px: Math.min(56, Math.max(20, Number(footerLogoSizePx) || 28)),
        show_footer_text: showFooterText,
        portal_release_status: portalReleaseStatus,
        portal_unpublished_reason: portalUnpublishedReason,
        portal_unpublished_statuses: portalUnpublishedStatuses,
        portal_unpublished_title: portalUnpublishedTitle.trim() || null,
        portal_unpublished_message: portalUnpublishedMessage.trim() || null,
        portal_unpublished_note: portalUnpublishedNote.trim() || null,
        enable_portal_manual: enableManual,
        enable_portal_qr_scan: enableQrScan,
        portal_skip_nis: portalSkipNis,
        cutoff_locked: cutoffLocked,
        cutoff_deadline_at: cutoffDeadlineLocal
          ? new Date(cutoffDeadlineLocal).toISOString()
          : null,
      };
      if (appSettings) {
        await dataRepository.update('app_settings', appSettings.id, payload);
      } else {
        await dataRepository.create('app_settings', {
          ...payload,
          bg_image_ref: null,
        });
      }
      await dataRepository.logActivity(
        'UPDATE_APP_SETTINGS',
        `Memperbarui pengaturan aplikasi (${payload.app_name}, target background: ${bgTarget}).`
      );
      setFeedback('Pengaturan aplikasi berhasil disimpan.');
      await refreshEntities(['app_settings']);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan aplikasi.');
    } finally {
      setSaving(false);
    }
  };

  const optimizeBgDataUrl = (rawDataUrl: string): Promise<string> =>
    new Promise((resolve) => {
      if (rawDataUrl.length <= 750_000) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1920;
          const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.88);
          resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFeedback(null);

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Format foto background harus PNG, JPG, atau WebP.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Ukuran foto background maksimal 10 MB.');
      e.target.value = '';
      return;
    }

    setSaving(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const rawDataUrl = String(reader.result ?? '');
        if (!rawDataUrl) return;
        const dataUrl = await optimizeBgDataUrl(rawDataUrl);
        const assetKey = 'app-custom-bg-photo';
        await dataRepository.saveImageAsset(assetKey, dataUrl);
        const nextTarget = bgTarget === 'NONE' ? 'BOTH' : bgTarget;
        if (appSettings) {
          await dataRepository.update('app_settings', appSettings.id, {
            bg_image_ref: assetKey,
            bg_target: nextTarget,
          });
        } else {
          await dataRepository.create('app_settings', {
            app_name: appName.trim() || 'Rapor Digital',
            app_subtitle: appSubtitle.trim() || 'Madin PP. Wahyu Hidayatul Islam',
            secretariat_wa: secretariatWa,
            bg_image_ref: assetKey,
            bg_target: nextTarget,
          });
        }
        setBgTarget(nextTarget);
        await dataRepository.logActivity('UPLOAD_APP_BG', 'Mengunggah foto background aplikasi.');
        setFeedback('Foto background berhasil disimpan ke database.');
        await refreshEntities(['app_settings']);
      } catch (err) {
        setError(
          err instanceof Error
            ? `Gagal menyimpan foto background: ${err.message}`
            : 'Gagal menyimpan foto background ke database.'
        );
      } finally {
        setSaving(false);
      }
    };
    reader.onerror = () => {
      setSaving(false);
      setError('Gagal membaca file gambar.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveBg = async () => {
    if (!appSettings?.bg_image_ref) return;
    await dataRepository.deleteImageAsset(appSettings.bg_image_ref);
    await dataRepository.update('app_settings', appSettings.id, {
      bg_image_ref: null,
      bg_target: 'NONE',
    });
    setBgTarget('NONE');
    await dataRepository.logActivity('REMOVE_APP_BG', 'Menghapus foto background aplikasi.');
    setFeedback('Foto background berhasil dihapus.');
    await refreshEntities(['app_settings']);
  };

  const handleUploadSecretariatLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFeedback(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl) return;
      const assetKey = 'app-secretariat-logo';
      await dataRepository.saveImageAsset(assetKey, dataUrl);
      if (appSettings) {
        await dataRepository.update('app_settings', appSettings.id, {
          secretariat_logo_ref: assetKey,
        });
      } else {
        await dataRepository.create('app_settings', {
          app_name: appName.trim() || 'Rapor Digital',
          app_subtitle: appSubtitle.trim() || 'Madin PP. Wahyu Hidayatul Islam',
          secretariat_wa: secretariatWa || '6285854772280',
          bg_image_ref: null,
          bg_target: 'NONE',
          secretariat_logo_ref: assetKey,
        });
      }
      await dataRepository.logActivity('UPLOAD_SECRETARIAT_LOGO', 'Mengunggah logo Sekretariat untuk footer portal.');
      setFeedback('Logo Sekretariat berhasil diunggah.');
      await refreshEntities(['app_settings']);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveSecretariatLogo = async () => {
    if (!appSettings?.secretariat_logo_ref) return;
    await dataRepository.deleteImageAsset(appSettings.secretariat_logo_ref);
    await dataRepository.update('app_settings', appSettings.id, {
      secretariat_logo_ref: null,
    });
    await dataRepository.logActivity('REMOVE_SECRETARIAT_LOGO', 'Mengembalikan logo Sekretariat ke bawaan.');
    setFeedback('Logo Sekretariat dikembalikan ke default.');
    await refreshEntities(['app_settings']);
  };

  const handleUploadInstitutionLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !layoutSettings) return;
    setError(null);
    setFeedback(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl) return;
      await dataRepository.saveImageAsset('asset_logo', dataUrl);
      await dataRepository.update('layout_settings', layoutSettings.id, {
        logo_image_ref: 'asset_logo',
      });
      await dataRepository.logActivity('UPLOAD_LOGO', 'Mengunggah Logo Pondok / Lembaga.');
      setFeedback('Logo Pondok / Lembaga berhasil diunggah dan tayang di Portal & Login.');
      await refreshEntities(['layout_settings']);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveInstitutionLogo = async () => {
    if (!layoutSettings?.logo_image_ref) return;
    await dataRepository.deleteImageAsset(layoutSettings.logo_image_ref);
    await dataRepository.update('layout_settings', layoutSettings.id, {
      logo_image_ref: null,
    });
    await dataRepository.logActivity('REMOVE_LOGO', 'Menghapus Logo Pondok / Lembaga.');
    setFeedback('Logo Pondok / Lembaga berhasil dihapus.');
    await refreshEntities(['layout_settings']);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-whi-primary" />
          <span>Pengaturan Aplikasi</span>
        </h1>
        <p className="text-sm text-slate-500">
          Atur nama aplikasi, nomor WhatsApp sekretariat (untuk tombol bantuan Portal Wali Santri), serta foto background halaman Login &amp; Portal.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2">
        {(
          [
            ['general', 'Umum & Identitas', Settings],
            ['portal', 'Status Tayang & Portal', Globe],
            ['appearance', 'Logo, Footer & Background', Palette],
            ['cutoff', 'Kunci Input Nilai (CutOff)', Lock],
          ] as Array<[SettingsTab, string, React.ElementType]>
        ).map(([tabKey, label, Icon]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setActiveTab(tabKey)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === tabKey
                ? 'bg-whi-primary text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-5">
        {activeTab === 'general' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Aplikasi
            </label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="Rapor Digital"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subjudul / Keterangan Lembaga
            </label>
            <input
              type="text"
              value={appSubtitle}
              onChange={(e) => setAppSubtitle(e.target.value)}
              placeholder="Madin PP. Wahyu Hidayatul Islam"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nomor WhatsApp Admin Sekretariat (Portal Bantuan &amp; Lupa NIS)
            </label>
            <div className="relative">
              <MessageCircle className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={secretariatWa}
                onChange={(e) => setSecretariatWa(e.target.value)}
                placeholder="Contoh: 085854772280 atau 6285854772280"
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Digunakan untuk tombol &ldquo;Tanya NIS ke Sekretariat&rdquo; dan &ldquo;Hubungi Admin Sekretariat&rdquo; di Portal Cek Rapor.
            </p>
          </div>
        </div>
        )}

        {/* Metode Cek Rapor di Portal */}
        {activeTab === 'portal' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Status Tayang Rapor Global (Portal Cek Rapor)
              </h2>
              <p className="text-xs text-slate-500">
                Atur apakah portal cek rapor wali santri sudah dibuka secara global atau masih ditunda.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                  portalReleaseStatus === 'TAYANG'
                    ? 'border-whi-primary bg-emerald-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="portalReleaseStatus"
                  checked={portalReleaseStatus === 'TAYANG'}
                  onChange={() => setPortalReleaseStatus('TAYANG')}
                  className="mt-0.5 accent-whi-primary"
                />
                <div>
                  <p className="text-xs sm:text-sm font-bold text-emerald-900">Tayang</p>
                  <p className="text-[11px] text-slate-600">
                    Portal cek rapor dibuka. Wali santri bisa cek rapor sesuai metode di bawah.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                  portalReleaseStatus === 'TIDAK_TAYANG'
                    ? 'border-amber-500 bg-amber-50/80'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="portalReleaseStatus"
                  checked={portalReleaseStatus === 'TIDAK_TAYANG'}
                  onChange={() => setPortalReleaseStatus('TIDAK_TAYANG')}
                  className="mt-0.5 accent-amber-600"
                />
                <div>
                  <p className="text-xs sm:text-sm font-bold text-amber-900">Tidak Tayang</p>
                  <p className="text-[11px] text-slate-600">
                    Portal langsung menampilkan status penundaan; pilihan kelas &amp; nama disembunyikan.
                  </p>
                </div>
              </label>
            </div>

            {portalReleaseStatus === 'TIDAK_TAYANG' && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Kelola Jenis Status Tidak Tayang
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Pilih status yang tampil di portal, atau tambah, edit custom, dan hapus jenis status.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUnpubCode(null);
                      setUnpubCodeDraft('');
                      setUnpubShortDraft('');
                      setUnpubTitleDraft('');
                      setUnpubMsgDraft('');
                      setShowUnpubForm(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Jenis Status</span>
                  </button>
                </div>

                {showUnpubForm && (
                  <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Nama Singkat Status *
                        </label>
                        <input
                          type="text"
                          value={unpubShortDraft}
                          onChange={(e) => {
                            setUnpubShortDraft(e.target.value);
                            if (!editingUnpubCode) {
                              setUnpubCodeDraft(
                                e.target.value
                                  .trim()
                                  .toUpperCase()
                                  .replace(/[^A-Z0-9]+/g, '_')
                                  .replace(/^_+|_+$/g, '')
                              );
                            }
                          }}
                          placeholder="Misal: Libur Semester / Perbaikan"
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Judul Utama di Portal *
                        </label>
                        <input
                          type="text"
                          value={unpubTitleDraft}
                          onChange={(e) => setUnpubTitleDraft(e.target.value)}
                          placeholder="Misal: Pengumuman Ditunda Sementara"
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Keterangan / Pesan ke Wali Santri *
                      </label>
                      <textarea
                        rows={2}
                        value={unpubMsgDraft}
                        onChange={(e) => setUnpubMsgDraft(e.target.value)}
                        placeholder="Tulis keterangan lengkap yang akan dilihat wali santri..."
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowUnpubForm(false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Batal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const short = unpubShortDraft.trim();
                          const title = unpubTitleDraft.trim();
                          const message = unpubMsgDraft.trim();
                          if (!short || !title || !message) {
                            setError('Nama singkat, judul, dan keterangan status wajib diisi.');
                            return;
                          }
                          setError(null);
                          if (editingUnpubCode) {
                            const nextList = portalUnpublishedStatuses.map((item) =>
                              item.code === editingUnpubCode
                                ? { ...item, shortLabel: short, title, message }
                                : item
                            );
                            setPortalUnpublishedStatuses(nextList);
                            if (portalUnpublishedReason === editingUnpubCode) {
                              setPortalUnpublishedTitle(title);
                              setPortalUnpublishedMessage(message);
                            }
                          } else {
                            const rawCode =
                              unpubCodeDraft ||
                              `CUSTOM_${Date.now()}`;
                            const uniqueCode = portalUnpublishedStatuses.some(
                              (i) => i.code === rawCode
                            )
                              ? `${rawCode}_${Date.now().toString().slice(-4)}`
                              : rawCode;
                            const nextItem: PortalUnpublishedStatusItem = {
                              code: uniqueCode,
                              shortLabel: short,
                              title,
                              message,
                            };
                            setPortalUnpublishedStatuses([...portalUnpublishedStatuses, nextItem]);
                            setPortalUnpublishedReason(uniqueCode);
                            setPortalUnpublishedTitle(title);
                            setPortalUnpublishedMessage(message);
                          }
                          setShowUnpubForm(false);
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-whi-primary text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{editingUnpubCode ? 'Perbarui Status' : 'Tambahkan Status'}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {portalUnpublishedStatuses.map((item) => {
                    const selected = portalUnpublishedReason === item.code;
                    return (
                      <div
                        key={item.code}
                        onClick={() => {
                          setPortalUnpublishedReason(item.code);
                          setPortalUnpublishedTitle(item.title);
                          setPortalUnpublishedMessage(item.message);
                        }}
                        className={`p-3 rounded-xl border cursor-pointer transition-colors space-y-1.5 ${
                          selected
                            ? 'bg-amber-50 border-amber-400 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-amber-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="portalUnpublishedReason"
                              checked={selected}
                              onChange={() => {
                                setPortalUnpublishedReason(item.code);
                                setPortalUnpublishedTitle(item.title);
                                setPortalUnpublishedMessage(item.message);
                              }}
                              className="accent-amber-600"
                            />
                            <span className="text-xs font-bold text-slate-900">
                              {item.shortLabel}
                            </span>
                          </label>
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUnpubCode(item.code);
                                setUnpubCodeDraft(item.code);
                                setUnpubShortDraft(item.shortLabel);
                                setUnpubTitleDraft(item.title);
                                setUnpubMsgDraft(item.message);
                                setShowUnpubForm(true);
                              }}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-600"
                              title="Edit status"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {portalUnpublishedStatuses.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextList = portalUnpublishedStatuses.filter(
                                    (x) => x.code !== item.code
                                  );
                                  setPortalUnpublishedStatuses(nextList);
                                  if (portalUnpublishedReason === item.code && nextList[0]) {
                                    setPortalUnpublishedReason(nextList[0].code);
                                    setPortalUnpublishedTitle(nextList[0].title);
                                    setPortalUnpublishedMessage(nextList[0].message);
                                  }
                                }}
                                className="p-1 rounded-md hover:bg-rose-50 text-rose-600"
                                title="Hapus status"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                        <p className="text-[11px] text-slate-600 line-clamp-2">{item.message}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Judul Status Aktif di Portal (Bisa Diedit Langsung)
                    </label>
                    <input
                      type="text"
                      value={portalUnpublishedTitle}
                      onChange={(e) => setPortalUnpublishedTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Keterangan Aktif di Portal (Bisa Diedit Langsung)
                    </label>
                    <textarea
                      rows={2}
                      value={portalUnpublishedMessage}
                      onChange={(e) => setPortalUnpublishedMessage(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Catatan Tambahan / Jadwal (Opsional)
                    </label>
                    <input
                      type="text"
                      value={portalUnpublishedNote}
                      onChange={(e) => setPortalUnpublishedNote(e.target.value)}
                      placeholder="Misal: Rapor insyaAllah dibuka pada hari Ahad pukul 08.00 WIB."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Metode Cek Rapor di Portal Wali Santri
            </h2>
            <p className="text-xs text-slate-500">
              Aktifkan atau nonaktifkan metode pencarian rapor yang tersedia di halaman Portal Wali Santri.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
              <input
                type="checkbox"
                checked={enableManual}
                onChange={(e) => setEnableManual(e.target.checked)}
                className="mt-0.5 accent-whi-primary"
              />
              <div>
                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                  1. Input Manual (Default)
                </p>
                <p className="text-[11px] text-slate-600">
                  Pilih kelas, pilih nama santri, dan ketik NIS 8 digit.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
              <input
                type="checkbox"
                checked={enableQrScan}
                onChange={(e) => setEnableQrScan(e.target.checked)}
                className="mt-0.5 accent-whi-primary"
              />
              <div>
                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                  2. Scan QR KTS (Kamera)
                </p>
                <p className="text-[11px] text-slate-600">
                  Wali santri memindai kode QR pada KTS menggunakan kamera perangkat.
                </p>
              </div>
            </label>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/60 cursor-pointer">
            <input
              type="checkbox"
              checked={portalSkipNis}
              onChange={(e) => setPortalSkipNis(e.target.checked)}
              className="mt-0.5 accent-whi-primary"
            />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900">
                Cek Rapor Tanpa Memasukkan NIS (Cukup Pilih Kelas &amp; Nama Santri)
              </p>
              <p className="text-[11px] text-slate-600">
                Jika diaktifkan, wali santri tidak perlu mengetik NIS 8 digit untuk membuka rapor—cukup memilih kelas dan nama santri saja.
              </p>
            </div>
          </label>
        </div>
        )}

        {/* Upload Logo Pondok / Lembaga */}
        {activeTab === 'appearance' && (
        <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Upload Logo Pondok / Lembaga</h2>
              <p className="text-xs text-slate-500">
                Ditampilkan di atas judul pada halaman Cek Portal Wali Santri, halaman Login, Header, dan Rapor.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-whi-soft hover:bg-emerald-100 text-whi-dark text-xs font-semibold border border-emerald-200 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>Pilih Logo Lembaga</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadInstitutionLogo}
                  className="hidden"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveInstitutionLogo}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center justify-center gap-3">
            <img
              src={logoDataUrl || '/logo-lembaga.png'}
              alt="Logo Pondok / Lembaga"
              style={{ width: `${logoSizePx}px`, height: `${logoSizePx}px` }}
              className="object-contain"
            />
            <div className="w-full max-w-xs space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Ukuran Logo di Portal &amp; Login</span>
                <span className="font-mono text-whi-primary">{logoSizePx} px</span>
              </div>
              <input
                type="range"
                min={40}
                max={160}
                step={4}
                value={logoSizePx}
                onChange={(e) => setLogoSizePx(Number(e.target.value))}
                className="w-full accent-whi-primary cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Upload Logo Sekretariat (Footer) */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Upload Logo Sekretariat (Footer)</h2>
              <p className="text-xs text-slate-500">
                Ditampilkan pada bagian footer Portal Cek Rapor dengan teks &ldquo;dibuat dan dikelola oleh :&rdquo;.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-whi-soft hover:bg-emerald-100 text-whi-dark text-xs font-semibold border border-emerald-200 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>Pilih Logo Sekretariat</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadSecretariatLogo}
                  className="hidden"
                />
              </label>
              {secretariatLogoDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveSecretariatLogo}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
            <div
              className={`flex items-center justify-center gap-2 ${
                footerLogoLayout === 'ROW'
                  ? 'flex-row'
                  : footerLogoLayout === 'STACK'
                    ? 'flex-col'
                    : 'flex-col sm:flex-row'
              }`}
            >
              {showFooterText && (
                <span className="text-xs text-slate-500 font-medium italic">
                  dibuat dan dikelola oleh
                </span>
              )}
              <img
                src={secretariatLogoDataUrl || '/logo-sekretariat.png'}
                alt="Logo Sekretariat"
                style={{ height: `${footerLogoSizePx}px` }}
                className="w-auto object-contain"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-center">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFooterText}
                  onChange={(e) => setShowFooterText(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Tampilkan Teks Footer (&ldquo;dibuat dan dikelola oleh&rdquo;)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Letak Footer
                </label>
                <select
                  value={footerPlacement}
                  onChange={(e) => setFooterPlacement(e.target.value as FooterPlacementMode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="BELOW_CARD">Tepat di Bawah Kotak</option>
                  <option value="BOTTOM_PAGE">Di Bagian Bawah Halaman</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Susunan Teks &amp; Logo
                </label>
                <select
                  value={footerLogoLayout}
                  onChange={(e) => setFooterLogoLayout(e.target.value as FooterLogoLayout)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="AUTO">Otomatis (HP Vertikal / PC Horizontal)</option>
                  <option value="ROW">Selalu Sejajar (Kiri - Kanan)</option>
                  <option value="STACK">Selalu Bertumpuk (Atas - Bawah)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Ukuran Logo</span>
                  <span className="font-mono text-whi-primary">{footerLogoSizePx} px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={56}
                  step={2}
                  value={footerLogoSizePx}
                  onChange={(e) => setFooterLogoSizePx(Number(e.target.value))}
                  className="w-full accent-whi-primary cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Upload Background Foto */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Upload Background Foto</h2>
              <p className="text-xs text-slate-500">
                Terapkan foto latar belakang kustom ke Halaman Login, Portal Wali Santri, atau Keduanya (PNG, JPG, WebP — maks. 10 MB).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-whi-soft hover:bg-emerald-100 text-whi-dark text-xs font-semibold border border-emerald-200 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>Pilih Foto Background</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBg}
                  className="hidden"
                />
              </label>
              {bgDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveBg}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>

          {bgDataUrl && (
            <div className="rounded-xl overflow-hidden border border-slate-200 max-h-48">
              <img
                src={bgDataUrl}
                alt="Preview Background"
                className="w-full h-48 object-cover"
              />
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Target Penerapan Background:</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  ['NONE', 'Nonaktif'],
                  ['LOGIN', 'Halaman Login'],
                  ['PORTAL', 'Portal Wali Santri'],
                  ['BOTH', 'Keduanya'],
                ] as Array<[BgTarget, string]>
              ).map(([val, label]) => (
                <label
                  key={val}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    bgTarget === val
                      ? 'bg-whi-soft border-whi-primary text-whi-dark'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="bgTarget"
                    checked={bgTarget === val}
                    onChange={() => setBgTarget(val)}
                    className="accent-whi-primary"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        </div>
        )}

        {activeTab === 'cutoff' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                {isCutOffLocked(
                  {
                    ...(appSettings ?? ({} as NonNullable<typeof appSettings>)),
                    cutoff_locked: cutoffLocked,
                    cutoff_deadline_at: cutoffDeadlineLocal
                      ? new Date(cutoffDeadlineLocal).toISOString()
                      : null,
                  },
                  nowMs
                ) ? (
                  <Lock className="w-4 h-4 text-rose-600" />
                ) : (
                  <Unlock className="w-4 h-4 text-whi-primary" />
                )}
                <span>Kunci Input Nilai Admin (CutOff)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Jika dikunci, nilai rapor tidak dapat diubah. Data identitas santri tetap bisa diperbarui.
              </p>
            </div>
            {(() => {
              const previewSettings = {
                ...(appSettings ?? ({} as NonNullable<typeof appSettings>)),
                cutoff_locked: cutoffLocked,
                cutoff_deadline_at: cutoffDeadlineLocal
                  ? new Date(cutoffDeadlineLocal).toISOString()
                  : null,
              };
              const lockedNow = isCutOffLocked(previewSettings, nowMs);
              const remMs = getCutOffRemainingMs(previewSettings, nowMs);
              if (lockedNow) {
                return (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold">
                    <Lock className="w-3.5 h-3.5" />
                    <span>TERKUNCI (CUTOFF AKTIF)</span>
                  </span>
                );
              }
              if (remMs !== null) {
                return (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Hitung Mundur: {formatCutOffCountdown(remMs)}</span>
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold">
                  <Unlock className="w-3.5 h-3.5" />
                  <span>TERBUKA</span>
                </span>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={cutoffLocked}
                onChange={(e) => setCutoffLocked(e.target.checked)}
                className="mt-0.5 accent-rose-600"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="block text-slate-900">Kunci Input Nilai Sekarang (Manual)</strong>
                Kunci langsung seluruh pengisian &amp; perubahan nilai oleh admin/wali kelas.
              </span>
            </label>

            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800">
                  Jadwal Hitung Mundur CutOff (Opsional)
                </label>
                {cutoffDeadlineLocal && (
                  <button
                    type="button"
                    onClick={() => setCutoffDeadlineLocal('')}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={cutoffDeadlineLocal}
                onChange={(e) => setCutoffDeadlineLocal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <p className="text-[11px] text-slate-500">
                Hitung mundur tampil di halaman input nilai dan otomatis mengunci saat waktu habis.
              </p>
            </div>
          </div>
        </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Untuk mengubah Logo, Kop, &amp; Informasi Lembaga resmi, buka{' '}
            <Link to="/admin/master/lembaga" className="text-whi-primary font-semibold hover:underline">
              Identitas Lembaga
            </Link>{' '}
            atau{' '}
            <Link to="/admin/pengaturan/layout" className="text-whi-primary font-semibold hover:underline">
              Layout &amp; QR Signer
            </Link>
            .
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Aplikasi'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
