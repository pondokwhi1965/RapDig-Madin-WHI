import React, { useState } from 'react';
import { CalendarRange, Check, CheckCircle2, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type { AcademicPeriod, Semester } from '../../../types';

export const AcademicPeriodPage: React.FC = () => {
  const { periods, refresh } = useAppData();

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AcademicPeriod | null>(null);
  const [academicYear, setAcademicYear] = useState('2025/2026');
  const [semester, setSemester] = useState<Semester>('1');
  const [examTitleLabel, setExamTitleLabel] = useState('PENILAIAN AKHIR SEMESTER GANJIL');
  const [error, setError] = useState<string | null>(null);

  const openNew = () => {
    setEditing(null);
    setAcademicYear('2025/2026');
    setSemester('2');
    setExamTitleLabel('PENILAIAN AKHIR SEMESTER GENAP');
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

  const handleSetActive = async (target: AcademicPeriod) => {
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
  };

  const handleDelete = async (p: AcademicPeriod) => {
    if (p.is_active) {
      setError('Periode yang sedang aktif tidak dapat dihapus.');
      return;
    }
    if (!window.confirm(`Hapus periode TP ${p.academic_year} Semester ${p.semester}?`)) return;
    await dataRepository.delete('academic_periods', p.id);
    await dataRepository.logActivity('DELETE_PERIOD', `Menghapus TP ${p.academic_year} Smt ${p.semester}.`);
    await refresh();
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
              <th className="py-3 px-4">Tahun Pelajaran</th>
              <th className="py-3 px-4">Semester</th>
              <th className="py-3 px-4">Label Judul Rapor</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {periods.map((p) => (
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
    </div>
  );
};
