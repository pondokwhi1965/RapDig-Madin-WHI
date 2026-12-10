import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarRange, Check, CheckCircle2, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { useAuth } from '../../../context/AuthContext';
import { dataRepository } from '../../../repositories';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { ecoAlert, ecoConfirm } from '../../../components/shared/EcoDialog';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';
import { hasFilledSubjectGrade } from '../../../utils/gradeCalculator';
import type { AcademicPeriod, Semester } from '../../../types';

export const AcademicPeriodPage: React.FC = () => {
  const { periods, refresh } = useAppData();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AcademicPeriod | null>(null);
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [semester, setSemester] = useState<Semester>('1');
  const [examTitleLabel, setExamTitleLabel] = useState('UJIAN SEMESTER GANJIL');
  const [error, setError] = useState<string | null>(null);
  const [pendingSwitchPeriod, setPendingSwitchPeriod] = useState<AcademicPeriod | null>(null);
  const [switchCountdown, setSwitchCountdown] = useState(10);
  const [switching, setSwitching] = useState(false);
  const { sortKey, sortDir, toggleSort } = useTableSort<
    'academic_year' | 'semester' | 'exam_title_label' | 'is_active'
  >('academic_year', 'desc');

  const sortedPeriods = React.useMemo(
    () =>
      sortRowsBy(periods, sortDir, (p) => {
        if (sortKey === 'semester') return p.semester;
        if (sortKey === 'exam_title_label') return p.exam_title_label;
        if (sortKey === 'is_active') return p.is_active ? 1 : 0;
        return `${p.academic_year}-${p.semester}`;
      }),
    [periods, sortKey, sortDir]
  );

  const openNew = () => {
    setEditing(null);
    setAcademicYear('2026/2027');
    setSemester('2');
    setExamTitleLabel('UJIAN SEMESTER GENAP');
    setError(null);
    setShowForm(true);
  };

  const openEdit = (p: AcademicPeriod) => {
    setEditing(p);
    setAcademicYear(p.academic_year);
    setSemester(p.semester);
    setExamTitleLabel(p.exam_title_label);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!academicYear.trim() || !examTitleLabel.trim()) {
      setError('Tahun Pelajaran dan Judul Penilaian wajib diisi.');
      return;
    }

    if (editing) {
      await dataRepository.update('academic_periods', editing.id, {
        academic_year: academicYear.trim(),
        semester,
        exam_title_label: examTitleLabel.trim().toUpperCase(),
      });
      await dataRepository.logActivity('UPDATE_PERIOD', `Mengubah periode ${academicYear} Smt ${semester}.`);
    } else {
      await dataRepository.create('academic_periods', {
        academic_year: academicYear.trim(),
        semester,
        exam_title_label: examTitleLabel.trim().toUpperCase(),
        is_active: periods.length === 0,
      });
      await dataRepository.logActivity('CREATE_PERIOD', `Menambah periode ${academicYear} Smt ${semester}.`);
    }

    setShowForm(false);
    await refresh();
  };

  const executeSetActiveAndLogout = useCallback(
    async (target: AcademicPeriod) => {
      if (switching) return;
      setSwitching(true);
      try {
        for (const p of periods) {
          if (p.id === target.id && !p.is_active) {
            await dataRepository.update('academic_periods', p.id, { is_active: true });
          } else if (p.id !== target.id && p.is_active) {
            await dataRepository.update('academic_periods', p.id, { is_active: false });
          }
        }
        await dataRepository.logActivity(
          'ACTIVATE_PERIOD',
          `Mengaktifkan TP ${target.academic_year} Semester ${target.semester}.`
        );
        await refresh();
        setPendingSwitchPeriod(null);
        await logout();
        navigate('/admin/login', { replace: true });
      } finally {
        setSwitching(false);
      }
    },
    [periods, refresh, logout, navigate, switching]
  );

  useEffect(() => {
    if (!pendingSwitchPeriod || switching) return;
    if (switchCountdown <= 0) {
      void executeSetActiveAndLogout(pendingSwitchPeriod);
      return;
    }
    const timer = window.setTimeout(() => {
      setSwitchCountdown((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingSwitchPeriod, switchCountdown, switching, executeSetActiveAndLogout]);

  const handleSetActive = (target: AcademicPeriod) => {
    setPendingSwitchPeriod(target);
    setSwitchCountdown(10);
  };

  const handleDelete = async (p: AcademicPeriod) => {
    setError(null);
    if (p.is_active) {
      const msg = 'Periode yang sedang aktif tidak dapat dihapus.';
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Periode', message: msg, variant: 'warning' });
      return;
    }
    const [periodGrades, periodRecords] = await Promise.all([
      dataRepository.list('subject_grades', { period_id: p.id }),
      dataRepository.list('student_report_records', { period_id: p.id }),
    ]);
    if (periodGrades.some((g) => hasFilledSubjectGrade(g)) || periodRecords.length > 0) {
      const msg =
        'Periode ini masih memiliki data nilai atau catatan rapor. Kosongkan atau arsipkan terlebih dahulu sebelum menghapus periode.';
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Periode', message: msg, variant: 'warning' });
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Periode Akademik',
        message: `Hapus periode TP ${p.academic_year} Semester ${p.semester}?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    try {
      await dataRepository.delete('academic_periods', p.id);
      await dataRepository.logActivity('DELETE_PERIOD', `Menghapus TP ${p.academic_year} Smt ${p.semester}.`);
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus periode.';
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Periode', message: msg, variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarRange className="w-6 h-6 text-whi-primary" />
            <span>Tahun Pelajaran & Semester</span>
          </h1>
          <p className="text-sm text-slate-500">
            Mengaktifkan Semester 2 otomatis membuka fitur Keputusan Kenaikan Kelas & Kelulusan.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Periode</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-800">
            {editing ? 'Edit Tahun Pelajaran & Semester' : 'Tambah Periode Baru'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Pelajaran *
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025/2026"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester *</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value as Semester)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="1">Semester 1 (Ganjil)</option>
                <option value="2">Semester 2 (Genap)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Ujian pada Kop Rapor *
              </label>
              <input
                type="text"
                value={examTitleLabel}
                onChange={(e) => setExamTitleLabel(e.target.value.toUpperCase())}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary text-white text-sm font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>Simpan</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm"
            >
              <X className="w-4 h-4" />
              <span>Batal</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-emerald-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">
                <SortableHeader label="Tahun Pelajaran" active={sortKey === 'academic_year'} dir={sortDir} onClick={() => toggleSort('academic_year')} />
              </th>
              <th className="py-3 px-4">
                <SortableHeader label="Semester" active={sortKey === 'semester'} dir={sortDir} onClick={() => toggleSort('semester')} />
              </th>
              <th className="py-3 px-4">
                <SortableHeader label="Label Judul Rapor" active={sortKey === 'exam_title_label'} dir={sortDir} onClick={() => toggleSort('exam_title_label')} />
              </th>
              <th className="py-3 px-4">
                <SortableHeader label="Status" active={sortKey === 'is_active'} dir={sortDir} onClick={() => toggleSort('is_active')} />
              </th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedPeriods.map((p) => (
              <tr key={p.id} className={p.is_active ? 'bg-whi-soft/50' : 'hover:bg-slate-50'}>
                <td className="py-3 px-4 font-semibold text-slate-800">{p.academic_year}</td>
                <td className="py-3 px-4">Semester {p.semester}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{p.exam_title_label}</td>
                <td className="py-3 px-4">
                  {p.is_active ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5" /> AKTIF
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetActive(p)}
                      className="px-2.5 py-1 rounded-lg border border-emerald-300 text-whi-dark hover:bg-whi-soft text-xs font-medium"
                    >
                      Aktifkan
                    </button>
                  )}
                </td>
                <td className="py-3 px-4 text-right space-x-1">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {!p.is_active && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </div>

      {pendingSwitchPeriod &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="switch-period-title"
          >
            <div className="w-full max-w-md rounded-2xl bg-white border border-emerald-200 shadow-2xl overflow-hidden animate-scale-in">
              <div className="bg-amber-50 border-b border-amber-200 px-5 py-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="switch-period-title" className="text-sm font-bold text-slate-900">
                    Konfirmasi Pindah Tahun & Semester
                  </h3>
                  <p className="text-xs text-amber-800">
                    TP {pendingSwitchPeriod.academic_year} — Semester {pendingSwitchPeriod.semester}
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-3 text-sm text-slate-700">
                <p>
                  Mengaktifkan periode{' '}
                  <strong>
                    TP {pendingSwitchPeriod.academic_year} Semester {pendingSwitchPeriod.semester}
                  </strong>{' '}
                  akan memuat ulang data nilai, catatan, dan portal wali santri sesuai periode tersebut.
                </p>
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-medium">
                  Anda akan otomatis <strong>logout</strong> setelah konfirmasi. Proses akan berjalan
                  otomatis dalam <strong>{switchCountdown} detik</strong>.
                </p>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={switching}
                  onClick={() => setPendingSwitchPeriod(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={switching}
                  onClick={() => void executeSetActiveAndLogout(pendingSwitchPeriod)}
                  className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
                >
                  {switching ? 'Memproses...' : `Oke (${switchCountdown}d)`}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
