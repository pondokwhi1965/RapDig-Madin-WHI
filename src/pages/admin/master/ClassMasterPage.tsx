import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Edit3, Eye, Plus, Trash2, UsersRound, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type { ClassGenderCategory, ClassRoom } from '../../../types';

const GENDER_BADGE_MAP: Record<ClassGenderCategory, { label: string; className: string }> = {
  PUTRA: {
    label: 'PUTRA SAJA',
    className: 'bg-blue-50 border border-blue-200 text-blue-700',
  },
  PUTRI: {
    label: 'PUTRI SAJA',
    className: 'bg-pink-50 border border-pink-200 text-pink-700',
  },
  CAMPUR: {
    label: 'PUTRA & PUTRI',
    className: 'bg-teal-50 border border-teal-200 text-teal-700',
  },
};

export const ClassMasterPage: React.FC = () => {
  const { role } = useAuth();
  const { classes, students, subjects, refresh } = useAppData();
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const sortedClasses = useMemo(
    () => [...classes].sort((a, b) => a.sort_order - b.sort_order),
    [classes]
  );

  const [selectedClass, setSelectedClass] = useState<ClassRoom | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ClassRoom | null>(null);

  const [name, setName] = useState('');
  const [levelGroup, setLevelGroup] = useState('TSANAWIYAH');
  const [gradeNumber, setGradeNumber] = useState(1);
  const [genderCategory, setGenderCategory] = useState<ClassGenderCategory>('CAMPUR');
  const [isFinalGrade, setIsFinalGrade] = useState(false);
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openNew = () => {
    setEditing(null);
    setName('');
    setLevelGroup('TSANAWIYAH');
    setGradeNumber(1);
    setGenderCategory('CAMPUR');
    setIsFinalGrade(false);
    setSortOrder(sortedClasses.length + 1);
    setIsActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (c: ClassRoom) => {
    setEditing(c);
    setName(c.name);
    setLevelGroup(c.level_group);
    setGradeNumber(c.grade_number);
    setGenderCategory(c.gender_category ?? 'CAMPUR');
    setIsFinalGrade(c.is_final_grade);
    setSortOrder(c.sort_order);
    setIsActive(c.is_active);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      await dataRepository.update('classes', editing.id, {
        name: name.trim(),
        level_group: levelGroup,
        grade_number: gradeNumber,
        gender_category: genderCategory,
        is_final_grade: isFinalGrade,
        sort_order: sortOrder,
        is_active: isActive,
      });
      await dataRepository.logActivity('UPDATE_CLASS', `Mengubah kelas "${name.trim()}".`);
    } else {
      await dataRepository.create('classes', {
        name: name.trim(),
        level_group: levelGroup,
        grade_number: gradeNumber,
        gender_category: genderCategory,
        is_final_grade: isFinalGrade,
        sort_order: sortOrder,
        is_active: isActive,
      });
      await dataRepository.logActivity('CREATE_CLASS', `Menambah kelas "${name.trim()}".`);
    }
    setShowForm(false);
    await refresh();
  };

  const handleMoveOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedClasses.length) return;
    const current = sortedClasses[index];
    const swapWith = sortedClasses[targetIdx];
    await dataRepository.update('classes', current.id, { sort_order: swapWith.sort_order });
    await dataRepository.update('classes', swapWith.id, { sort_order: current.sort_order });
    await refresh();
  };

  const handleDelete = async (c: ClassRoom) => {
    setError(null);
    if (!window.confirm(`Hapus kelas "${c.name}"?`)) return;
    try {
      await dataRepository.delete('classes', c.id);
      await dataRepository.logActivity('DELETE_CLASS', `Menghapus kelas "${c.name}".`);
      if (selectedClass?.id === c.id) setSelectedClass(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kelas.');
    }
  };

  const previewStudents = selectedClass
    ? students.filter((s) => s.class_id === selectedClass.id && s.active_status === 'AKTIF')
    : [];
  const previewSubjects = selectedClass
    ? subjects.filter((s) => s.class_id === selectedClass.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UsersRound className="w-6 h-6 text-whi-primary" />
            <span>Data Kelas & Rombongan Belajar</span>
          </h1>
          <p className="text-sm text-slate-500">
            {isSuperAdmin
              ? 'Kelola kelas/rombel Madin dan pratinjau anggota santri serta mapel.'
              : 'Daftar kelas binaan Anda (hanya baca).'}
          </p>
        </div>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#00632a] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kelas</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {showForm && isSuperAdmin && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-800">{editing ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kelas *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Contoh: 1 Tsanawiyah Putri"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenjang *</label>
              <select
                value={levelGroup}
                onChange={(e) => setLevelGroup(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="TSANAWIYAH">TSANAWIYAH</option>
                <option value="ALIYAH">ALIYAH</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat (1–3) *</label>
              <input
                type="number"
                min={1}
                max={3}
                value={gradeNumber}
                onChange={(e) => setGradeNumber(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gender / Kategori *</label>
              <select
                value={genderCategory}
                onChange={(e) => setGenderCategory(e.target.value as ClassGenderCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PUTRA">PUTRA SAJA</option>
                <option value="PUTRI">PUTRI SAJA</option>
                <option value="CAMPUR">PUTRA &amp; PUTRI</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan Tampil</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isFinalGrade}
                  onChange={(e) => setIsFinalGrade(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Kelas Akhir (Kelulusan Smt 2)</span>
              </label>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Kelas Aktif</span>
              </label>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-emerald-100/90 overflow-hidden shadow-xs">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Urutan</th>
                <th className="py-3 px-4">Nama Kelas</th>
                <th className="py-3 px-4">Gender / Kategori</th>
                <th className="py-3 px-3 text-center">Santri</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedClasses.map((c, idx) => {
                const count = students.filter(
                  (s) => s.class_id === c.id && s.active_status === 'AKTIF'
                ).length;
                const badge = GENDER_BADGE_MAP[c.gender_category ?? 'CAMPUR'];
                return (
                  <tr
                    key={c.id}
                    className={`hover:bg-whi-soft/40 ${
                      selectedClass?.id === c.id ? 'bg-whi-soft/70' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-xs">
                          {c.sort_order}
                        </span>
                        {isSuperAdmin && (
                          <div className="flex flex-col leading-none">
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(idx, -1)}
                              disabled={idx === 0}
                              className="text-slate-400 hover:text-whi-primary disabled:opacity-30"
                              title="Geser ke atas"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(idx, 1)}
                              disabled={idx === sortedClasses.length - 1}
                              className="text-slate-400 hover:text-whi-primary disabled:opacity-30"
                              title="Geser ke bawah"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {c.name}
                      {c.is_final_grade && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          Kelas Akhir
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-medium">{count}</td>
                    <td className="py-3 px-4 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => setSelectedClass(c)}
                        className="p-1.5 rounded-lg text-whi-primary hover:bg-whi-soft"
                        title="Lihat detail anggota & mapel"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-100/90 p-5 shadow-xs">
          <h2 className="font-bold text-slate-800 mb-3">
            {selectedClass ? `Pratinjau: ${selectedClass.name}` : 'Pratinjau Kelas'}
          </h2>
          {!selectedClass ? (
            <p className="text-xs text-slate-500">
              Klik ikon mata pada salah satu kelas untuk melihat daftar santri aktif dan mata pelajaran.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <p className="font-semibold text-whi-dark mb-1.5">
                  Santri Aktif ({previewStudents.length})
                </p>
                {previewStudents.length === 0 ? (
                  <p className="text-slate-400 italic">Belum ada santri aktif di kelas ini.</p>
                ) : (
                  <ul className="space-y-1 max-h-48 overflow-y-auto">
                    {previewStudents.map((s) => (
                      <li key={s.id} className="flex justify-between py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-800">{s.full_name}</span>
                        <span className="font-mono text-slate-500">{s.nis}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <p className="font-semibold text-whi-dark mb-1.5">
                  Mapel & Kitab ({previewSubjects.length})
                </p>
                {previewSubjects.length === 0 ? (
                  <p className="text-slate-400 italic">Belum ada mata pelajaran terpetakan.</p>
                ) : (
                  <ul className="space-y-1">
                    {previewSubjects.map((m) => (
                      <li key={m.id} className="py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-800">{m.subject_name}</span>
                        {m.kitab_name && (
                          <span className="text-slate-500"> — Kitab {m.kitab_name}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
