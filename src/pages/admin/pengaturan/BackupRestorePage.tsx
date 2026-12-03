import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  DatabaseBackup,
  Download,
  FileJson,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type { BackupCategory } from '../../../types';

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
    title: '3. Pengaturan Sistem, QR Signer & Layout Setting',
    description:
      'Mencadangkan akun admin, pengaturan ujian & predikat, master status rapor, penandatangan QR, layout setting, dan log aktivitas.',
    entitiesLabel:
      'users, exam_settings, report_status_masters, qr_signers, layout_settings, activity_logs',
  },
];

interface BackupJsonEnvelope {
  app: 'RAPDIG_MYWHI';
  schema_version: number;
  exported_at: string;
  category: BackupCategory | 'ALL';
  data?: Record<string, unknown[]>;
  categories?: Partial<Record<BackupCategory, Record<string, unknown[]>>>;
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
  const { refresh } = useAppData();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    envelope: BackupJsonEnvelope;
    summaryCounts: Array<{ name: string; count: number }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleExportCategory = async (category: BackupCategory) => {
    setError(null);
    const data = await dataRepository.exportCategory(category);
    const envelope: BackupJsonEnvelope = {
      app: 'RAPDIG_MYWHI',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      category,
      data,
    };
    triggerJsonDownload(`rapdig_backup_${category.toLowerCase()}_${dateStamp}.json`, envelope);
    await dataRepository.logActivity(
      'BACKUP_EXPORT',
      `Mengunduh cadangan JSON kategori ${category}.`
    );
    setSuccessMsg(`Cadangan kategori ${category} berhasil diunduh.`);
    await refresh();
  };

  const handleExportAll = async () => {
    setError(null);
    const [master, grades, system] = await Promise.all([
      dataRepository.exportCategory('MASTER_DATA'),
      dataRepository.exportCategory('GRADES_AND_TARGETS'),
      dataRepository.exportCategory('SYSTEM_SETTINGS'),
    ]);
    const envelope: BackupJsonEnvelope = {
      app: 'RAPDIG_MYWHI',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      category: 'ALL',
      categories: {
        MASTER_DATA: master,
        GRADES_AND_TARGETS: grades,
        SYSTEM_SETTINGS: system,
      },
    };
    triggerJsonDownload(`rapdig_backup_lengkap_${dateStamp}.json`, envelope);
    await dataRepository.logActivity(
      'BACKUP_EXPORT',
      'Mengunduh cadangan JSON lengkap (seluruh kategori).'
    );
    setSuccessMsg('Cadangan JSON lengkap berhasil diunduh.');
    await refresh();
  };

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupJsonEnvelope;
      if (parsed.app !== 'RAPDIG_MYWHI' || !parsed.category) {
        setError('Format file JSON tidak valid atau bukan cadangan resmi Rapdig MyWHI.');
        return;
      }

      const summaryCounts: Array<{ name: string; count: number }> = [];
      if (parsed.category === 'ALL' && parsed.categories) {
        for (const catData of Object.values(parsed.categories)) {
          if (!catData) continue;
          for (const [ent, arr] of Object.entries(catData)) {
            if (Array.isArray(arr)) {
              summaryCounts.push({ name: ent, count: arr.length });
            }
          }
        }
      } else if (parsed.data) {
        for (const [ent, arr] of Object.entries(parsed.data)) {
          if (Array.isArray(arr)) {
            summaryCounts.push({ name: ent, count: arr.length });
          }
        }
      }

      if (summaryCounts.length === 0) {
        setError('File cadangan tidak memiliki data entitas yang dapat dipulihkan.');
        return;
      }

      setPendingRestore({ fileName: file.name, envelope: parsed, summaryCounts });
    } catch {
      setError('Gagal membaca file JSON. Pastikan file tidak rusak.');
    }
    e.target.value = '';
  };

  const handleCommitRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    setError(null);
    try {
      const { envelope } = pendingRestore;
      if (envelope.category === 'ALL' && envelope.categories) {
        const cats: BackupCategory[] = ['MASTER_DATA', 'GRADES_AND_TARGETS', 'SYSTEM_SETTINGS'];
        for (const cat of cats) {
          const payload = envelope.categories[cat];
          if (payload) {
            await dataRepository.importCategory(cat, payload);
          }
        }
      } else if (envelope.category !== 'ALL' && envelope.data) {
        await dataRepository.importCategory(envelope.category, envelope.data);
      }

      await dataRepository.logActivity(
        'BACKUP_RESTORE',
        `Memulihkan data dari cadangan JSON (${pendingRestore.fileName}, kategori ${envelope.category}).`
      );
      setSuccessMsg(
        `Pemulihan data dari "${pendingRestore.fileName}" (${envelope.category}) berhasil diterapkan.`
      );
      setPendingRestore(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan data.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <DatabaseBackup className="w-6 h-6 text-whi-primary" />
            <span>Backup & Restore Data (JSON)</span>
          </h1>
          <p className="text-sm text-slate-500">
            Unduh cadangan JSON per kategori atau seluruh data sekaligus, serta pulihkan kapan saja.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold"
        >
          <Download className="w-4 h-4" />
          <span>Unduh Backup Lengkap (.json)</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      {/* Ekspor per Kategori */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CATEGORY_CARDS.map((card) => (
          <div
            key={card.category}
            className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-whi-dark">
                <FileJson className="w-5 h-5 text-whi-primary shrink-0" />
                <h2 className="font-bold text-sm">{card.title}</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{card.description}</p>
              <p className="text-[11px] font-mono text-slate-400 break-words">
                {card.entitiesLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleExportCategory(card.category)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor JSON Kategori Ini</span>
            </button>
          </div>
        ))}
      </div>

      {/* Restore JSON */}
      <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-whi-primary" />
            <span>Restore / Pulihkan Data dari File JSON</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Unggah file cadangan `.json` (baik cadangan 1 kategori maupun cadangan lengkap). Sistem akan menampilkan pratinjau sebelum menimpa data lokal.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleSelectRestoreFile}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-dashed border-emerald-300 bg-whi-soft/40 hover:bg-whi-soft text-whi-dark text-sm font-semibold"
        >
          <Upload className="w-4 h-4" />
          <span>Pilih File Backup (.json)</span>
        </button>

        {pendingRestore && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-amber-950">
                    Konfirmasi Pemulihan: {pendingRestore.fileName}
                  </p>
                  <p className="text-xs text-amber-800">
                    Kategori: <strong>{pendingRestore.envelope.category}</strong> • Diekspor pada:{' '}
                    {new Date(pendingRestore.envelope.exported_at).toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="text-amber-700 hover:text-amber-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {pendingRestore.summaryCounts.map((item) => (
                <div
                  key={item.name}
                  className="bg-white rounded-lg border border-amber-200 px-3 py-2 text-xs"
                >
                  <p className="font-mono text-slate-500 truncate">{item.name}</p>
                  <p className="font-bold text-slate-900">{item.count} baris</p>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={restoring}
                onClick={handleCommitRestore}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
              >
                {restoring ? 'Memulihkan...' : 'Ya, Pulihkan Data Sekarang'}
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 rounded-lg border border-amber-300 text-amber-900 text-xs sm:text-sm"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
