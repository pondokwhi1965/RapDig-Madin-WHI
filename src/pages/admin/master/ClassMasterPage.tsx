import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { EcoModal } from '../../../components/shared/EcoModal';
import { ecoAlert, ecoConfirm } from '../../../components/shared/EcoDialog';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';
import { hasFilledSubjectGrade } from '../../../utils/gradeCalculator';
import type { ClassGenderCategory, ClassRoom } from '../../../types';
import {
  downloadStudentTemplate,
  downloadSubjectTemplate,
  exportStudentsToSpreadsheet,
  exportSubjectsToSpreadsheet,
  parseStudentImportFile,
  parseSubjectImportFile,
  type StudentImportPreviewRow,
  type SubjectImportPreviewRow,
} from '../../../utils/excelHelper';

const ID_MONTHS = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

function formatBirthInfo(place: string | null, dateStr: string | null): string {
  let formattedDate = dateStr ?? '';
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    const monthName = ID_MONTHS[Number(m) - 1] ?? m;
    formattedDate = `${Number(d)} ${monthName} ${y}`;
  }
  if (place && formattedDate) return `${place}, ${formattedDate}`;
  return place || formattedDate || '—';
}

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
  const { activePeriod, classes, students, subjects, subjectGrades, homeroomTeachers, refresh } = useAppData();
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const { sortKey, sortDir, toggleSort } = useTableSort<
    'sort_order' | 'name' | 'gender_category' | 'students_count' | 'subjects_count'
  >('sort_order', 'asc');

  const sortedClasses = useMemo(
    () =>
      sortRowsBy(classes, sortDir, (c) => {
        if (sortKey === 'name') return c.name;
        if (sortKey === 'gender_category') return c.gender_category ?? 'CAMPUR';
        if (sortKey === 'students_count') {
          return students.filter((s) => s.class_id === c.id && s.active_status === 'AKTIF').length;
        }
        if (sortKey === 'subjects_count') {
          return subjects.filter((s) => s.class_id === c.id).length;
        }
        return c.sort_order;
      }),
    [classes, students, subjects, sortKey, sortDir]
  );

  const [selectedClass, setSelectedClass] = useState<ClassRoom | null>(null);
  const [previewTab, setPreviewTab] = useState<'students' | 'subjects'>('students');
  const [previewSearch, setPreviewSearch] = useState('');
  const [showTabIoModal, setShowTabIoModal] = useState(false);
  const [studentImportPreview, setStudentImportPreview] = useState<StudentImportPreviewRow[] | null>(null);
  const [subjectImportPreview, setSubjectImportPreview] = useState<SubjectImportPreviewRow[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<string | null>(null);
  const studentIoRef = useRef<HTMLInputElement>(null);
  const subjectIoRef = useRef<HTMLInputElement>(null);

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
    if (students.some((s) => s.class_id === c.id)) {
      const msg = `Kelas "${c.name}" masih memiliki santri. Pindahkan atau hapus santri terlebih dahulu.`;
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Kelas', message: msg, variant: 'warning' });
      return;
    }
    const classSubjectIds = new Set(subjects.filter((s) => s.class_id === c.id).map((s) => s.id));
    if (subjectGrades.some((g) => classSubjectIds.has(g.subject_id) && hasFilledSubjectGrade(g))) {
      const msg =
        'Kelas masih memiliki mata pelajaran yang sudah terisi nilai. Kosongkan nilai mapel pada kelas ini terlebih dahulu sebelum menghapus kelas.';
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Kelas', message: msg, variant: 'warning' });
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Kelas',
        message: `Hapus kelas "${c.name}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    try {
      await dataRepository.delete('classes', c.id);
      await dataRepository.logActivity('DELETE_CLASS', `Menghapus kelas "${c.name}".`);
      if (selectedClass?.id === c.id) setSelectedClass(null);
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus kelas.';
      setError(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Kelas', message: msg, variant: 'warning' });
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5"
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

      <div className="eco-card rounded-2xl overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50/90 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">
                <SortableHeader label="Urutan" active={sortKey === 'sort_order'} dir={sortDir} onClick={() => toggleSort('sort_order')} />
              </th>
              <th className="py-3 px-4">
                <SortableHeader label="Nama Kelas" active={sortKey === 'name'} dir={sortDir} onClick={() => toggleSort('name')} />
              </th>
              <th className="py-3 px-4">
                <SortableHeader label="Gender / Kategori" active={sortKey === 'gender_category'} dir={sortDir} onClick={() => toggleSort('gender_category')} />
              </th>
              <th className="py-3 px-3 text-center">
                <SortableHeader label="Santri" active={sortKey === 'students_count'} dir={sortDir} onClick={() => toggleSort('students_count')} />
              </th>
              <th className="py-3 px-3 text-center">
                <SortableHeader label="Mapel" active={sortKey === 'subjects_count'} dir={sortDir} onClick={() => toggleSort('subjects_count')} />
              </th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedClasses.map((c, idx) => {
              const count = students.filter(
                (s) => s.class_id === c.id && s.active_status === 'AKTIF'
              ).length;
              const subjCount = subjects.filter((s) => s.class_id === c.id).length;
              const badge = GENDER_BADGE_MAP[c.gender_category ?? 'CAMPUR'];
              return (
                <tr
                  key={c.id}
                  className={`transition-colors hover:bg-[#f6fbf6] ${
                    selectedClass?.id === c.id ? 'bg-[#e8f4e8]/60' : ''
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#e8f4e8] border border-[#d5e8d8] text-[#0f4624] font-semibold text-xs">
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
                  <td className="py-3 px-3 text-center font-semibold text-[#1b7e3c]">{count}</td>
                  <td className="py-3 px-3 text-center font-medium text-slate-600">{subjCount}</td>
                  <td className="py-3 px-4 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClass(c);
                        setPreviewTab('students');
                        setPreviewSearch('');
                        setModalFeedback(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#1b7e3c] hover:bg-[#e8f4e8] text-xs font-semibold transition-colors"
                      title="Lihat rincian siswa & mapel"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="hidden sm:inline">Pratinjau</span>
                    </button>
                    {isSuperAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit Kelas"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus Kelas"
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

      {/* Pop-up Rincian Kelas (Data Siswa & Data Mapel) */}
      <EcoModal
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClass(null);
          setShowTabIoModal(false);
          setStudentImportPreview(null);
          setSubjectImportPreview(null);
          setModalFeedback(null);
        }}
        title="Rincian Kelas"
        subtitle={selectedClass ? `${selectedClass.name} • TP ${activePeriod?.academic_year ?? ''}` : undefined}
        icon={<UsersRound className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-5xl"
      >
        {selectedClass && (() => {
          const orderedStudents = [...previewStudents].sort((a, b) =>
            a.full_name.localeCompare(b.full_name)
          );
          const orderedSubjects = [...previewSubjects].sort((a, b) => a.sort_order - b.sort_order);
          const q = previewSearch.trim().toLowerCase();
          const filteredClassStudents = q
            ? orderedStudents.filter(
                (s) => s.full_name.toLowerCase().includes(q) || s.nis.includes(q)
              )
            : orderedStudents;
          const activeHomeroom = homeroomTeachers.find(
            (h) => h.class_id === selectedClass.id && h.period_id === activePeriod?.id && h.is_active
          );
          const badge = GENDER_BADGE_MAP[selectedClass.gender_category ?? 'CAMPUR'];

          return (
            <div className="space-y-4">
              {/* Ringkasan Header Rincian Kelas */}
              <div className="rounded-2xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#4d6a55]">NAMA KELAS</p>
                  <p className="font-extrabold text-sm text-[#0f2617] mt-0.5">{selectedClass.name}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#4d6a55]">KATEGORI GENDER</p>
                  <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#4d6a55]">WALI KELAS</p>
                  <p className="font-semibold text-xs text-[#0f2617] mt-1">
                    {activeHomeroom?.teacher_name || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#4d6a55]">JUMLAH SANTRI</p>
                  <p className="font-extrabold text-sm text-[#1b7e3c] mt-0.5">
                    {orderedStudents.length} Santri
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#4d6a55]">JUMLAH MAPEL</p>
                  <p className="font-extrabold text-sm text-[#0f4624] mt-0.5">
                    {orderedSubjects.length} Mapel
                  </p>
                </div>
              </div>

              {modalFeedback && (
                <div className="p-3 rounded-xl bg-[#e4f7d3] border border-[#d5e8d8] text-[#0f4624] text-xs font-semibold">
                  {modalFeedback}
                </div>
              )}

              {/* Tab Switcher + Tombol Import/Ekspor */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e8d8] pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab('students');
                      setShowTabIoModal(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      previewTab === 'students'
                        ? 'bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white shadow-xs'
                        : 'bg-white border border-[#d5e8d8] text-[#3f493f] hover:bg-[#e8f4e8]'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Data Siswa ({orderedStudents.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab('subjects');
                      setShowTabIoModal(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      previewTab === 'subjects'
                        ? 'bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white shadow-xs'
                        : 'bg-white border border-[#d5e8d8] text-[#3f493f] hover:bg-[#e8f4e8]'
                    }`}
                  >
                    <BookOpenCheck className="w-4 h-4" />
                    <span>Data Mapel &amp; Pengampu ({orderedSubjects.length})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {previewTab === 'students' && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={previewSearch}
                        onChange={(e) => setPreviewSearch(e.target.value)}
                        placeholder="Cari santri / NIS..."
                        className="pl-8 pr-2.5 py-1.5 rounded-xl border border-[#d5e8d8] text-xs w-44 focus:outline-none focus:border-[#1b7e3c]"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowTabIoModal((v) => !v);
                      setStudentImportPreview(null);
                      setSubjectImportPreview(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Import / Ekspor</span>
                  </button>
                </div>
              </div>

              {/* Panel Import / Ekspor untuk Tab Aktif */}
              {showTabIoModal && (
                <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3 animate-scale-in">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0f4624] uppercase tracking-wider">
                      {previewTab === 'students'
                        ? `Import / Ekspor Siswa — ${selectedClass.name}`
                        : `Import / Ekspor Mapel — ${selectedClass.name}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['xlsx', 'csv'] as const).map((fmt) => (
                        <button
                          key={`exp-${fmt}`}
                          type="button"
                          onClick={() => {
                            const slug = selectedClass.name.replace(/\s+/g, '_').toLowerCase();
                            if (previewTab === 'students') {
                              exportStudentsToSpreadsheet(orderedStudents, classes, `santri_${slug}`, fmt);
                            } else {
                              exportSubjectsToSpreadsheet(orderedSubjects, classes, `mapel_${slug}`, fmt);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold"
                        >
                          <FileDown className="w-3.5 h-3.5 text-[#1b7e3c]" />
                          <span>Ekspor .{fmt.toUpperCase()}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          previewTab === 'students'
                            ? downloadStudentTemplate(classes, 'xlsx')
                            : downloadSubjectTemplate(classes, 'xlsx')
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5 text-[#1b7e3c]" />
                        <span>Template .XLSX</span>
                      </button>

                      {isSuperAdmin && (
                        <>
                          <input
                            ref={previewTab === 'students' ? studentIoRef : subjectIoRef}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (previewTab === 'students') {
                                const rows = await parseStudentImportFile(file, classes);
                                setStudentImportPreview(
                                  rows.map((r) =>
                                    r.normalizedStudent && !r.normalizedStudent.class_id
                                      ? {
                                          ...r,
                                          className: selectedClass.name,
                                          normalizedStudent: {
                                            ...r.normalizedStudent,
                                            class_id: selectedClass.id,
                                          },
                                        }
                                      : r
                                  )
                                );
                              } else {
                                const rows = await parseSubjectImportFile(file, classes);
                                setSubjectImportPreview(rows);
                              }
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              (previewTab === 'students' ? studentIoRef : subjectIoRef).current?.click()
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold"
                          >
                            <FileUp className="w-3.5 h-3.5" />
                            <span>Impor File</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {previewTab === 'students' && studentImportPreview && (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-600">
                        Siap impor: <strong className="text-[#1b7e3c]">{studentImportPreview.filter((r) => r.validToImport).length}</strong> dari {studentImportPreview.length} baris.
                      </p>
                      <button
                        type="button"
                        disabled={importing || studentImportPreview.filter((r) => r.validToImport).length === 0}
                        onClick={async () => {
                          setImporting(true);
                          try {
                            const items = studentImportPreview
                              .filter((r) => r.validToImport && r.normalizedStudent)
                              .map((r) => r.normalizedStudent!);
                            const res = await dataRepository.batchUpsert(
                              'students',
                              items,
                              (ex, inc) => ex.nis === inc.nis
                            );
                            setModalFeedback(`Impor santri selesai: ${res.inserted} baru, ${res.updated} diperbarui.`);
                            setStudentImportPreview(null);
                            setShowTabIoModal(false);
                            await refresh();
                          } finally {
                            setImporting(false);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {importing ? 'Menyimpan...' : 'Simpan Data Siswa'}
                      </button>
                    </div>
                  )}

                  {previewTab === 'subjects' && subjectImportPreview && (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-600">
                        Siap impor: <strong className="text-[#1b7e3c]">{subjectImportPreview.filter((r) => r.validToImport).length}</strong> dari {subjectImportPreview.length} baris.
                      </p>
                      <button
                        type="button"
                        disabled={importing || subjectImportPreview.filter((r) => r.validToImport).length === 0}
                        onClick={async () => {
                          setImporting(true);
                          try {
                            const items = subjectImportPreview
                              .filter((r) => r.validToImport && r.payload)
                              .map((r) => r.payload!);
                            const res = await dataRepository.batchUpsert(
                              'subjects',
                              items,
                              (ex, inc) =>
                                ex.class_id === inc.class_id &&
                                ex.subject_name.toUpperCase() === (inc.subject_name ?? '').toUpperCase() &&
                                (ex.kitab_name ?? '').toUpperCase() === (inc.kitab_name ?? '').toUpperCase()
                            );
                            setModalFeedback(`Impor mapel selesai: ${res.inserted} baru, ${res.updated} diperbarui.`);
                            setSubjectImportPreview(null);
                            setShowTabIoModal(false);
                            await refresh();
                          } finally {
                            setImporting(false);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {importing ? 'Menyimpan...' : 'Simpan Data Mapel'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Konten Tab 1: Data Siswa */}
              {previewTab === 'students' && (
                <div className="overflow-x-auto border border-[#d5e8d8] rounded-xl max-h-[48vh]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#f0f5f0] border-b border-[#d5e8d8] text-[#3f493f] uppercase sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3 w-12">No</th>
                        <th className="py-2.5 px-3">NIS</th>
                        <th className="py-2.5 px-3">NIK</th>
                        <th className="py-2.5 px-3">Nama Santri</th>
                        <th className="py-2.5 px-3">Tempat, Tgl Lahir</th>
                        <th className="py-2.5 px-3">L/P</th>
                        <th className="py-2.5 px-3">Desa / Alamat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredClassStudents.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            Belum ada santri aktif di kelas ini.
                          </td>
                        </tr>
                      ) : (
                        filteredClassStudents.map((s, idx) => (
                          <tr key={s.id} className="hover:bg-[#f6fbf6]">
                            <td className="py-2.5 px-3 font-semibold text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{s.nis}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">{s.nik || '—'}</td>
                            <td className="py-2.5 px-3 font-bold text-[#0f2617]">{s.full_name}</td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {formatBirthInfo(s.birth_place, s.birth_date)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-bold ${
                                  s.gender === 'L'
                                    ? 'bg-blue-50 text-blue-600 border border-blue-200'
                                    : 'bg-pink-50 text-pink-600 border border-pink-200'
                                }`}
                              >
                                {s.gender}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {s.address_village || s.address_street || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Konten Tab 2: Data Mapel & Pengampu */}
              {previewTab === 'subjects' && (
                <div className="overflow-x-auto border border-[#d5e8d8] rounded-xl max-h-[48vh]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#f0f5f0] border-b border-[#d5e8d8] text-[#3f493f] uppercase sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3 w-12">No</th>
                        <th className="py-2.5 px-3">Mata Pelajaran</th>
                        <th className="py-2.5 px-3">Kitab</th>
                        <th className="py-2.5 px-3">Guru / Pengampu</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {orderedSubjects.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            Belum ada mata pelajaran terpetakan di kelas ini.
                          </td>
                        </tr>
                      ) : (
                        orderedSubjects.map((m, idx) => (
                          <tr key={m.id} className="hover:bg-[#f6fbf6]">
                            <td className="py-2.5 px-3 font-semibold text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-[#0f2617]">{m.subject_name}</td>
                            <td className="py-2.5 px-3 text-slate-700">{m.kitab_name || '—'}</td>
                            <td className="py-2.5 px-3 font-semibold text-[#1b7e3c]">
                              {m.teacher_name || '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  m.is_active
                                    ? 'bg-[#e4f7d3] text-[#1b7e3c]'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {m.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}
      </EcoModal>
    </div>
  );
};
