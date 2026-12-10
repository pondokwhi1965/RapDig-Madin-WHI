import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  DatabaseBackup,
  Download,
  FileJson,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { activeDatabaseMode, dataRepository } from '../../../repositories';
import {
  getDbSwitchConfig,
  saveDbSwitchConfig,
  testMysqlConnection,
  type DatabaseBackendMode,
} from '../../../repositories/MysqlRepository';
import { EcoModal } from '../../../components/shared/EcoModal';
import { ecoConfirm } from '../../../components/shared/EcoDialog';
import type { BackupCategory, RestorePoint } from '../../../types';

type DbTab = 'backup' | 'restore' | 'format' | 'database';

interface CategoryCardMeta {
  category: BackupCategory;
  title: string;
  description: string;
  entitiesLabel: string;
}

const CATEGORY_CARDS: CategoryCardMeta[] = [
  {
    category: 'MASTER_DATA',
    title: '1. Master Data',
    description:
      'Mencadangkan profil lembaga, tahun pelajaran & semester, kelas/rombel, wali kelas, data santri, dan mapel/kitab.',
    entitiesLabel:
      'institutions, academic_periods, classes, homeroom_teachers, students, subjects',
  },
  {
    category: 'GRADES_AND_TARGETS',
    title: '2. Data Nilai & Aspek Target',
    description:
      'Mencadangkan seluruh nilai komponen ujian, nilai akhir mapel, Aspek Nilai Target, catatan wali kelas, keputusan semester 2, dan status tayang.',
    entitiesLabel: 'subject_grades, student_report_records',
  },
  {
    category: 'SYSTEM_SETTINGS',
    title: '3. Pengaturan Sistem, QR Signer & Aplikasi',
    description:
      'Mencadangkan akun admin, pengaturan ujian, status rapor, QR signer, layout, aplikasi, pengajuan persetujuan, kunci nilai, dan log aktivitas.',
    entitiesLabel:
      'users, exam_settings, report_status_masters, qr_signers, layout_settings, app_settings, approval_requests, grade_locks, activity_logs',
  },
];

const IMAGE_ASSET_KEYS = [
  'asset_logo',
  'asset_kop',
  'asset_footer',
  'asset_portal_bg',
  'asset_secretariat_logo',
] as const;

interface BackupJsonEnvelope {
  app?: 'RAPDIG_MYWHI';
  schema_version?: number;
  exported_at?: string;
  category?: BackupCategory | 'ALL';
  data?: Record<string, unknown[]>;
  categories?: Partial<Record<BackupCategory, Record<string, unknown[]>>>;
  assets?: Record<string, string>;
}

function triggerJsonDownload(filename: string, obj: unknown): void {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const BackupRestorePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { restorePoints, refresh } = useAppData();

  const [activeTab, setActiveTab] = useState<DbTab>('backup');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Restore Point state
  const [rpLabel, setRpLabel] = useState('');
  const [restoreCategoryTarget, setRestoreCategoryTarget] = useState<BackupCategory | 'AUTO'>('AUTO');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Format Confirmation Modal
  const [formatConfirmMode, setFormatConfirmMode] = useState<'GRADES_ONLY' | 'ALL_EXCEPT_SUPERADMIN' | null>(
    null
  );
  const initialDbCfg = getDbSwitchConfig();
  const [dbMode, setDbMode] = useState<DatabaseBackendMode>(initialDbCfg.mode);
  const [mysqlApiUrl, setMysqlApiUrl] = useState(initialDbCfg.mysqlApiUrl);
  const [mysqlDatabase, setMysqlDatabase] = useState(initialDbCfg.mysqlDatabase);
  const [mysqlApiKey, setMysqlApiKey] = useState(initialDbCfg.mysqlApiKey);
  const [testingMysql, setTestingMysql] = useState(false);

  const handleExportCategory = async (category: BackupCategory) => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const data = await dataRepository.exportCategory(category);
      let assets: Record<string, string> | undefined;
      if (category === 'SYSTEM_SETTINGS') {
        const collected: Record<string, string> = {};
        await Promise.all(
          IMAGE_ASSET_KEYS.map(async (key) => {
            const val = await dataRepository.getImageAsset(key);
            if (val) collected[key] = val;
          })
        );
        if (Object.keys(collected).length > 0) {
          assets = collected;
        }
      }
      const envelope: BackupJsonEnvelope = {
        app: 'RAPDIG_MYWHI',
        schema_version: 7,
        exported_at: new Date().toISOString(),
        category,
        data,
        ...(assets ? { assets } : {}),
      };
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerJsonDownload(`rapdig_backup_${category.toLowerCase()}_${dateStr}.json`, envelope);
      await dataRepository.logActivity('BACKUP_EXPORT', `Mengekspor cadangan JSON kategori ${category}.`);
      setFeedback(`File backup JSON untuk kategori ${category} berhasil diunduh.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat cadangan JSON.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAll = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const [master, grades, sys, ...assetPairs] = await Promise.all([
        dataRepository.exportCategory('MASTER_DATA'),
        dataRepository.exportCategory('GRADES_AND_TARGETS'),
        dataRepository.exportCategory('SYSTEM_SETTINGS'),
        ...IMAGE_ASSET_KEYS.map(async (key) => [key, await dataRepository.getImageAsset(key)] as const),
      ]);
      const assets: Record<string, string> = {};
      for (const [k, v] of assetPairs) {
        if (v) assets[k] = v;
      }
      const envelope: BackupJsonEnvelope = {
        app: 'RAPDIG_MYWHI',
        schema_version: 7,
        exported_at: new Date().toISOString(),
        category: 'ALL',
        categories: {
          MASTER_DATA: master,
          GRADES_AND_TARGETS: grades,
          SYSTEM_SETTINGS: sys,
        },
        assets,
      };
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerJsonDownload(`rapdig_backup_lengkap_${dateStr}.json`, envelope);
      await dataRepository.logActivity('BACKUP_EXPORT_ALL', 'Mengekspor cadangan lengkap seluruh database.');
      setFeedback('File backup JSON lengkap berhasil diunduh.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat cadangan lengkap.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRestorePoint = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const snapshotJson = await dataRepository.exportAllSnapshot();
      const label =
        rpLabel.trim() || `Restore Point ${new Date().toLocaleString('id-ID')}`;
      await dataRepository.create('restore_points', {
        label,
        created_by_name: user?.full_name ?? 'Super Admin',
        snapshot_json: snapshotJson,
      });
      await dataRepository.logActivity('CREATE_RESTORE_POINT', `Membuat Restore Point "${label}".`);
      setRpLabel('');
      setFeedback(`Restore Point "${label}" berhasil disimpan.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat Restore Point.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFromPoint = async (rp: RestorePoint) => {
    if (
      !(await ecoConfirm({
        title: 'Pulihkan Database',
        message: `Pulihkan seluruh database ke kondisi Restore Point "${rp.label}"?`,
        confirmLabel: 'Ya, Pulihkan',
        variant: 'warning',
      }))
    )
      return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await dataRepository.importAllSnapshot(rp.snapshot_json);
      await dataRepository.logActivity('RESTORE_POINT', `Memulihkan database dari Restore Point "${rp.label}".`);
      setFeedback(`Database berhasil dipulihkan ke "${rp.label}".`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan Restore Point.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRestorePoint = async (rp: RestorePoint) => {
    if (
      !(await ecoConfirm({
        title: 'Hapus Restore Point',
        message: `Hapus Restore Point "${rp.label}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    await dataRepository.delete('restore_points', rp.id);
    await refresh();
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupJsonEnvelope;

      if (parsed.category === 'ALL' && parsed.categories) {
        if (parsed.categories.MASTER_DATA) {
          await dataRepository.importCategory('MASTER_DATA', parsed.categories.MASTER_DATA);
        }
        if (parsed.categories.GRADES_AND_TARGETS) {
          await dataRepository.importCategory('GRADES_AND_TARGETS', parsed.categories.GRADES_AND_TARGETS);
        }
        if (parsed.categories.SYSTEM_SETTINGS) {
          await dataRepository.importCategory('SYSTEM_SETTINGS', parsed.categories.SYSTEM_SETTINGS);
        }
        if (parsed.assets && typeof parsed.assets === 'object') {
          await Promise.all(
            Object.entries(parsed.assets).map(([key, val]) =>
              typeof val === 'string' && val ? dataRepository.saveImageAsset(key, val) : Promise.resolve('')
            )
          );
        }
        await dataRepository.logActivity('BACKUP_RESTORE_ALL', `Memulihkan seluruh data dari file ${file.name}.`);
        setFeedback(`Seluruh kategori dari "${file.name}" berhasil dipulihkan.`);
      } else if (parsed.data && typeof parsed.data === 'object') {
        const targetCategory: BackupCategory =
          restoreCategoryTarget !== 'AUTO'
            ? restoreCategoryTarget
            : parsed.category && parsed.category !== 'ALL'
              ? parsed.category
              : 'MASTER_DATA';

        if (!['MASTER_DATA', 'GRADES_AND_TARGETS', 'SYSTEM_SETTINGS'].includes(targetCategory)) {
          throw new Error('Kategori restore tidak dikenali.');
        }

        if (
          Object.keys(parsed.data).includes('students') &&
          Object.keys(parsed.data).includes('subject_grades')
        ) {
          await dataRepository.importAllSnapshot(text);
        } else {
          await dataRepository.importCategory(targetCategory, parsed.data);
        }
        if (parsed.assets && typeof parsed.assets === 'object') {
          await Promise.all(
            Object.entries(parsed.assets).map(([key, val]) =>
              typeof val === 'string' && val ? dataRepository.saveImageAsset(key, val) : Promise.resolve('')
            )
          );
        }
        await dataRepository.logActivity(
          'BACKUP_RESTORE',
          `Memulihkan kategori ${targetCategory} dari file ${file.name}.`
        );
        setFeedback(`Data dari "${file.name}" berhasil dipulihkan.`);
      } else {
        throw new Error('Struktur file JSON tidak sesuai format Rapdig.');
      }

      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file restore JSON.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleConfirmFormat = async () => {
    if (!formatConfirmMode) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      if (formatConfirmMode === 'GRADES_ONLY') {
        await dataRepository.formatGradesOnly();
        await dataRepository.logActivity(
          'FORMAT_GRADES_ONLY',
          'Menghapus seluruh riwayat penilaian, target, kunci nilai, dan catatan rapor (Master Data dipertahankan).'
        );
        setFormatConfirmMode(null);
        setFeedback('Seluruh riwayat penilaian berhasil dihapus. Data master tetap aman.');
        await refresh();
      } else {
        await dataRepository.resetAllExceptSuperAdmin();
        setFormatConfirmMode(null);
        await logout();
        window.location.href = '/login';
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melakukan format database.');
      setFormatConfirmMode(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <DatabaseBackup className="w-6 h-6 text-whi-primary" />
          <span>Backup, Restore &amp; Format Database</span>
        </h1>
        <p className="text-sm text-slate-500">
          Kelola cadangan JSON per modul, Restore Point lokal, serta format ulang database dengan aman.
        </p>
      </div>

      {/* 4 Tab Menu */}
      <div className="grid grid-cols-2 lg:inline-flex gap-2 bg-white p-1.5 rounded-2xl border border-emerald-100 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('backup')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'backup'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-whi-soft'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>1. Backup</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('restore')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'restore'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-whi-soft'
          }`}
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>2. Restore</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('format')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'format'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-rose-700 hover:bg-rose-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>3. Format</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('database')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'database'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-whi-soft'
          }`}
        >
          <Database className="w-4 h-4 shrink-0" />
          <span>4. Database (MySQL)</span>
        </button>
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

      {/* TAB 1: BACKUP */}
      {activeTab === 'backup' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                Backup Lengkap Seluruh Database &amp; Pengaturan
              </h2>
              <p className="text-xs text-slate-600">
                Mencakup Master Data, Nilai &amp; Target, seluruh Pengaturan Aplikasi, Layout/Tipografi, CutOff, QR Signer, serta semua Gambar (Logo, Kop, Footer, Background).
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleExportAll}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold shadow-xs shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Semua Data (.JSON)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CATEGORY_CARDS.map((card) => (
              <div
                key={card.category}
                className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-whi-dark font-bold text-sm">
                    <FileJson className="w-4 h-4 text-whi-primary" />
                    <span>{card.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.description}</p>
                  <p className="text-[11px] font-mono text-slate-400 break-words">
                    {card.entitiesLabel}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleExportCategory(card.category)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-whi-soft hover:bg-emerald-100 text-whi-dark text-xs font-semibold border border-emerald-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor JSON</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: RESTORE */}
      {activeTab === 'restore' && (
        <div className="space-y-5">
          {/* Restore Points */}
          <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-4 h-4 text-whi-primary" />
                  <span>Restore Point Lokal</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Buat titik pemulihan sebelum melakukan perubahan besar atau input nilai massal.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={rpLabel}
                  onChange={(e) => setRpLabel(e.target.value)}
                  placeholder="Nama Restore Point (opsional)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm flex-1 sm:w-56"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateRestorePoint}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Restore Point</span>
                </button>
              </div>
            </div>

            {restorePoints.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4 text-center border border-dashed border-slate-200 rounded-xl">
                Belum ada Restore Point tersimpan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {restorePoints.map((rp) => (
                  <div
                    key={rp.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rp.label}</p>
                      <p className="text-[11px] text-slate-500">
                        Dibuat oleh {rp.created_by_name} •{' '}
                        {new Date(rp.created_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRestoreFromPoint(rp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Pulihkan</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteRestorePoint(rp)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Hapus Restore Point"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unggah File JSON */}
          <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-whi-primary" />
              <h2 className="font-bold text-slate-900">Pulihkan dari File Cadangan (.JSON)</h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-600">Target Kategori:</label>
                <select
                  value={restoreCategoryTarget}
                  onChange={(e) =>
                    setRestoreCategoryTarget(e.target.value as BackupCategory | 'AUTO')
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="AUTO">Otomatis sesuai isi file JSON</option>
                  <option value="MASTER_DATA">1. Master Data</option>
                  <option value="GRADES_AND_TARGETS">2. Data Nilai &amp; Aspek Target</option>
                  <option value="SYSTEM_SETTINGS">3. Pengaturan Sistem &amp; Pengguna</option>
                </select>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-whi-dark hover:bg-whi-primary text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>Unggah File JSON &amp; Pulihkan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FORMAT */}
      {activeTab === 'format' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <h2 className="font-bold text-amber-900 text-base">
                1. Hapus Riwayat Penilaian Saja
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Menghapus seluruh data transaksi nilai ujian, aspek target, catatan wali kelas, keputusan kenaikan, dan status penguncian nilai. <strong>Data Master (santri, kelas, mapel, periode, pengguna) tetap dipertahankan.</strong>
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => setFormatConfirmMode('GRADES_ONLY')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Riwayat Penilaian</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <h2 className="font-bold text-rose-900 text-base">
                2. Hapus Semua Database (Reset Pabrik)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Menghapus seluruh data sistem secara menyeluruh (santri, kelas, mapel, nilai, pengaturan, log), <strong>kecuali akun default Super Admin</strong> (<code className="font-mono bg-rose-50 px-1 rounded">superadmin</code> / <code className="font-mono bg-rose-50 px-1 rounded">superadmin123</code>).
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => setFormatConfirmMode('ALL_EXCEPT_SUPERADMIN')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Format Semua Database</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: BERALIH DATABASE (FIRESTORE / LOKAL / MYSQL) */}
      {activeTab === 'database' && (
        <div className="bg-white rounded-xl border border-emerald-100 p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">Pengaturan Koneksi &amp; Pengalihan Database</h2>
              <p className="text-xs text-slate-500">
                Beralih antara Firebase Firestore (Default Cloud), MySQL Server (API Bridge), atau Penyimpanan Lokal Browser.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold uppercase">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Aktif:{' '}
                {activeDatabaseMode === 'mysql'
                  ? 'MySQL Server'
                  : activeDatabaseMode === 'cloud'
                    ? 'Firebase Firestore'
                    : 'Lokal Browser'}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                [
                  'cloud',
                  'Firebase Firestore (Default)',
                  'Database cloud real-time bawaan aplikasi.',
                ],
                [
                  'mysql',
                  'MySQL Server (API Bridge)',
                  'Menghubungkan aplikasi ke database MySQL via REST API endpoint.',
                ],
                [
                  'local',
                  'Lokal Browser (Offline)',
                  'Menyimpan data langsung di browser perangkat saat ini.',
                ],
              ] as Array<[DatabaseBackendMode, string, string]>
            ).map(([modeKey, title, desc]) => (
              <label
                key={modeKey}
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  dbMode === modeKey
                    ? 'bg-whi-soft border-whi-primary text-whi-dark'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <input
                    type="radio"
                    name="dbBackendMode"
                    checked={dbMode === modeKey}
                    onChange={() => setDbMode(modeKey)}
                    className="accent-whi-primary"
                  />
                  <span>{title}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 pl-6">{desc}</p>
              </label>
            ))}
          </div>

          {dbMode === 'mysql' && (
            <div className="rounded-xl border border-emerald-200 bg-[#f6fbf6] p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-whi-dark">
                Konfigurasi Endpoint MySQL
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL API Bridge MySQL *
                  </label>
                  <input
                    type="url"
                    value={mysqlApiUrl}
                    onChange={(e) => setMysqlApiUrl(e.target.value)}
                    placeholder="https://api.madin.sch.id/rapdig-mysql"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Database MySQL
                  </label>
                  <input
                    type="text"
                    value={mysqlDatabase}
                    onChange={(e) => setMysqlDatabase(e.target.value)}
                    placeholder="rapdig_whi"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    API Key / Secret Token (Opsional)
                  </label>
                  <input
                    type="password"
                    value={mysqlApiKey}
                    onChange={(e) => setMysqlApiKey(e.target.value)}
                    placeholder="Masukkan token otorisasi API MySQL..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={testingMysql}
                  onClick={async () => {
                    setError(null);
                    setFeedback(null);
                    setTestingMysql(true);
                    try {
                      const res = await testMysqlConnection({
                        mode: dbMode,
                        mysqlApiUrl,
                        mysqlApiKey,
                        mysqlDatabase,
                      });
                      if (res.ok) {
                        setFeedback(res.message);
                      } else {
                        setError(res.message);
                      }
                    } finally {
                      setTestingMysql(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-whi-dark text-xs font-semibold disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testingMysql ? 'animate-spin' : ''}`} />
                  <span>{testingMysql ? 'Menguji...' : 'Uji Koneksi MySQL'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
            <strong>Tips:</strong> Sebelum beralih ke MySQL atau kembali ke Firestore/Lokal, unduh{' '}
            <strong>Backup Semua Data (JSON)</strong> di tab Backup agar Anda dapat langsung me-restore seluruh data ke database yang baru.
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setError(null);
                if (dbMode === 'mysql' && !mysqlApiUrl.trim()) {
                  setError('URL API Bridge MySQL wajib diisi sebelum beralih ke MySQL.');
                  return;
                }
                saveDbSwitchConfig({
                  mode: dbMode,
                  mysqlApiUrl: mysqlApiUrl.trim(),
                  mysqlApiKey: mysqlApiKey.trim(),
                  mysqlDatabase: mysqlDatabase.trim() || 'rapdig_whi',
                });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold"
            >
              <Database className="w-4 h-4" />
              <span>Simpan &amp; Terapkan Database</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Format */}
      <EcoModal
        open={Boolean(formatConfirmMode)}
        onClose={() => setFormatConfirmMode(null)}
        title={
          formatConfirmMode === 'GRADES_ONLY'
            ? 'Konfirmasi Hapus Riwayat Penilaian'
            : 'Konfirmasi Format Seluruh Database'
        }
        subtitle="Tindakan ini bersifat permanen dan tidak dapat dibatalkan."
        icon={<AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs sm:text-sm text-rose-900 leading-relaxed">
            {formatConfirmMode === 'GRADES_ONLY' ? (
              <>
                Seluruh nilai ujian dan catatan rapor akan dihapus permanen. Data master santri, kelas, mapel, dan akun pengguna tetap aman.
              </>
            ) : (
              <>
                Seluruh database akan dikosongkan dan hanya menyisakan akun default{' '}
                <strong>Super Admin</strong> (<code className="font-mono">superadmin</code> /{' '}
                <code className="font-mono">superadmin123</code>). Anda akan diarahkan ke halaman login setelah format selesai.
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormatConfirmMode(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold"
            >
              Batalkan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmFormat}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
            >
              {busy ? 'Memproses...' : 'Ya, Lanjutkan Format'}
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
