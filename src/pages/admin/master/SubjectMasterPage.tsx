import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  FileUp,
  Plus,
  Search,
  Trash2,
  UserPen,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { EcoModal } from '../../../components/shared/EcoModal';
import { ecoAlert, ecoConfirm } from '../../../components/shared/EcoDialog';
import { BulkDeleteProgressModal } from '../../../components/shared/BulkDeleteProgressModal';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';
import { DEFAULT_SUBJECTS } from '../../../constants/initialSubjects';
import { hasFilledSubjectGrade } from '../../../utils/gradeCalculator';
import type { Subject } from '../../../types';
import {
  downloadSubjectTemplate,
  exportSubjectsToSpreadsheet,
  parseSubjectImportFile,
  type SubjectImportPreviewRow,
} from '../../../utils/excelHelper';

export const SubjectMasterPage: React.FC = () => {
  const { role } = useAuth();
  const { classes, subjects, students, subjectGrades, refresh } = useAppData();
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const [filterClassId, setFilterClassId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [subjectName, setSubjectName] = useState('');
  const [kitabName, setKitabName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Bulk checklist state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTeacherName, setBulkTeacherName] = useState('');
  const [bulkCopyClassId, setBulkCopyClassId] = useState(classes[0]?.id ?? '');
  const [bulkBusy, setBulkBusy] = useState(false);
  const cancelBulkDeleteRef = useRef(false);
  const [deleteProgress, setDeleteProgress] = useState<{
    open: boolean;
    current: number;
    total: number;
    currentLabel: string;
    cancelling: boolean;
  }>({ open: false, current: 0, total: 0, currentLabel: '', cancelling: false });

  // Import/Export modal state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportExportModal, setShowImportExportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<SubjectImportPreviewRow[] | null>(null);
  const [importing, setImporting] = useState(false);

  const openNew = () => {
    setEditing(null);
    const defaultCls = filterClassId !== 'ALL' ? filterClassId : (classes[0]?.id ?? '');
    setClassId(defaultCls);
    setSubjectName('');
    setKitabName('');
    setTeacherName('');
    setSortOrder(subjects.filter((s) => s.class_id === defaultCls).length + 1);
    setIsActive(true);
    setShowForm(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setClassId(s.class_id);
    setSubjectName(s.subject_name);
    setKitabName(s.kitab_name ?? '');
    setTeacherName(s.teacher_name ?? '');
    setSortOrder(s.sort_order);
    setIsActive(s.is_active);
    setShowForm(true);
  };

  const normalizeSubjectKey = (
    cId: string,
    sName: string,
    kName?: string | null
  ): string =>
    `${cId}::${sName.trim().replace(/\s+/g, ' ').toUpperCase()}::${(kName ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .toUpperCase()}`;

  const seedSubjectIdsSet = useMemo(
    () => new Set(DEFAULT_SUBJECTS.map((d) => d.id)),
    []
  );

  const seedSubjects = useMemo(
    () => subjects.filter((s) => seedSubjectIdsSet.has(s.id)),
    [subjects, seedSubjectIdsSet]
  );

  const handleDeleteSeedSubjects = async () => {
    if (seedSubjects.length === 0) return;
    setFeedback(null);
    setErrorMsg(null);
    const deletableSeeds = seedSubjects.filter(
      (s) => !subjectGrades.some((g) => g.subject_id === s.id && hasFilledSubjectGrade(g))
    );
    if (deletableSeeds.length === 0) {
      const msg =
        'Semua mata pelajaran bawaan seed yang tersisa masih memiliki nilai yang terisi. Kosongkan nilainya terlebih dahulu hingga "-" sebelum menghapus.';
      setErrorMsg(msg);
      await ecoAlert({
        title: 'Tidak Dapat Menghapus Mapel Seed',
        message: msg,
        variant: 'warning',
      });
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Mapel Bawaan Seed',
        message: `Ditemukan ${seedSubjects.length} mata pelajaran bawaan seed (${deletableSeeds.length} siap dihapus, ${seedSubjects.length - deletableSeeds.length} masih memiliki nilai). Hapus mapel bawaan seed yang belum bernilai?`,
        confirmLabel: 'Ya, Hapus Mapel Seed',
      }))
    ) {
      return;
    }
    setBulkBusy(true);
    let removedCount = 0;
    let blockedCount = 0;
    try {
      for (const s of deletableSeeds) {
        try {
          await dataRepository.delete('subjects', s.id);
          removedCount += 1;
        } catch {
          blockedCount += 1;
        }
      }
      if (removedCount > 0) {
        await dataRepository.logActivity(
          'CLEANUP_SEED_SUBJECTS',
          `Menghapus ${removedCount} mata pelajaran bawaan seed.`
        );
        setFeedback(`${removedCount} mata pelajaran bawaan seed berhasil dihapus.`);
      }
      const totalBlocked = seedSubjects.length - deletableSeeds.length + blockedCount;
      if (totalBlocked > 0) {
        setErrorMsg(
          `${totalBlocked} mapel seed tidak dapat dihapus karena masih memiliki nilai yang terisi.`
        );
      }
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !subjectName.trim()) return;
    setFeedback(null);
    const normalizedTeacher = teacherName.trim() ? teacherName.trim().toUpperCase() : null;
    const candidateKey = normalizeSubjectKey(classId, subjectName, kitabName);
    const conflict = subjects.find(
      (s) =>
        s.id !== editing?.id &&
        normalizeSubjectKey(s.class_id, s.subject_name, s.kitab_name) === candidateKey
    );
    if (conflict) {
      setFeedback(
        `Mapel "${subjectName.trim()}"${kitabName.trim() ? ` (${kitabName.trim()})` : ''} sudah ada pada kelas tersebut.`
      );
      return;
    }

    if (editing) {
      await dataRepository.update('subjects', editing.id, {
        class_id: classId,
        subject_name: subjectName.trim(),
        kitab_name: kitabName.trim() || null,
        teacher_name: normalizedTeacher,
        sort_order: sortOrder,
        is_active: isActive,
      });
      await dataRepository.logActivity('UPDATE_SUBJECT', `Mengubah mapel ${subjectName.trim()}.`);
      setFeedback(`Mapel "${subjectName.trim()}" berhasil diperbarui.`);
    } else {
      await dataRepository.create('subjects', {
        class_id: classId,
        subject_name: subjectName.trim(),
        kitab_name: kitabName.trim() || null,
        teacher_name: normalizedTeacher,
        sort_order: sortOrder,
        is_active: isActive,
      });
      await dataRepository.logActivity('CREATE_SUBJECT', `Menambah mapel ${subjectName.trim()}.`);
      setFeedback(`Mapel "${subjectName.trim()}" berhasil ditambahkan.`);
    }
    setShowForm(false);
    await refresh();
  };

  const handleDelete = async (s: Subject) => {
    setFeedback(null);
    setErrorMsg(null);
    const filledGrades = subjectGrades.filter(
      (g) => g.subject_id === s.id && hasFilledSubjectGrade(g)
    );
    if (filledGrades.length > 0) {
      const studentMap = new Map(students.map((st) => [st.id, st.full_name]));
      const sampleNames = Array.from(
        new Set(filledGrades.map((g) => studentMap.get(g.student_id) ?? 'Santri (sudah dihapus/pindah)'))
      );
      const preview = sampleNames.slice(0, 3).join(', ');
      const extra =
        sampleNames.length > 3 ? ` dan ${sampleNames.length - 3} santri lainnya` : '';
      const msg = `Mata pelajaran ini masih memiliki nilai yang terisi untuk ${sampleNames.length} santri (${preview}${extra}). Hapus atau kosongkan nilainya terlebih dahulu hingga kosong ("-") sebelum menghapus mata pelajaran.`;
      setErrorMsg(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Mapel', message: msg, variant: 'warning' });
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Mata Pelajaran',
        message: `Hapus mapel "${s.subject_name}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    try {
      await dataRepository.delete('subjects', s.id);
      await dataRepository.logActivity('DELETE_SUBJECT', `Menghapus mapel ${s.subject_name}.`);
      setSelectedIds((prev) => prev.filter((id) => id !== s.id));
      setFeedback(`Mapel "${s.subject_name}" berhasil dihapus.`);
      await refresh();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Mata pelajaran tidak dapat dihapus karena masih memiliki nilai.';
      setErrorMsg(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Mapel', message: msg, variant: 'warning' });
    }
  };

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const { sortKey, sortDir, toggleSort } = useTableSort<
    'sort_order' | 'class_id' | 'subject_name' | 'kitab_name' | 'teacher_name' | 'is_active'
  >('sort_order', 'asc');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = subjects.filter((s) => {
      if (filterClassId !== 'ALL' && s.class_id !== filterClassId) return false;
      if (!q) return true;
      const clsName = classes.find((c) => c.id === s.class_id)?.name ?? '';
      return (
        s.subject_name.toLowerCase().includes(q) ||
        (s.kitab_name ?? '').toLowerCase().includes(q) ||
        (s.teacher_name ?? '').toLowerCase().includes(q) ||
        clsName.toLowerCase().includes(q)
      );
    });
    return sortRowsBy(base, sortDir, (s) => {
      if (sortKey === 'class_id') return classes.find((c) => c.id === s.class_id)?.name ?? s.class_id;
      if (sortKey === 'subject_name') return s.subject_name;
      if (sortKey === 'kitab_name') return s.kitab_name ?? '';
      if (sortKey === 'teacher_name') return s.teacher_name ?? '';
      if (sortKey === 'is_active') return s.is_active ? 1 : 0;
      return s.sort_order;
    });
  }, [subjects, filterClassId, searchQuery, classes, sortKey, sortDir]);

  const selectedInFilter = useMemo(
    () => filtered.filter((s) => selectedIds.includes(s.id)),
    [filtered, selectedIds]
  );

  const allSelected = filtered.length > 0 && selectedInFilter.length === filtered.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      const visibleSet = new Set(filtered.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((s) => s.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkUpdateTeacher = async () => {
    if (selectedInFilter.length === 0) return;
    setBulkBusy(true);
    try {
      const val = bulkTeacherName.trim() ? bulkTeacherName.trim().toUpperCase() : null;
      for (const s of selectedInFilter) {
        await dataRepository.update('subjects', s.id, { teacher_name: val });
      }
      await dataRepository.logActivity(
        'BULK_UPDATE_SUBJECT_TEACHER',
        `Mengubah pengampu ${selectedInFilter.length} mapel menjadi "${val ?? 'Kosong'}".`
      );
      setFeedback(`Pengampu ${selectedInFilter.length} mapel berhasil diperbarui.`);
      setBulkTeacherName('');
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkToggleActive = async (targetActive: boolean) => {
    if (selectedInFilter.length === 0) return;
    setBulkBusy(true);
    try {
      for (const s of selectedInFilter) {
        await dataRepository.update('subjects', s.id, { is_active: targetActive });
      }
      await dataRepository.logActivity(
        'BULK_STATUS_SUBJECT',
        `${targetActive ? 'Mengaktifkan' : 'Menonaktifkan'} ${selectedInFilter.length} mapel.`
      );
      setFeedback(
        `${selectedInFilter.length} mapel berhasil ${targetActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkCopyToClass = async () => {
    const targetCls = bulkCopyClassId || classes[0]?.id;
    if (selectedInFilter.length === 0 || !targetCls) return;
    setBulkBusy(true);
    try {
      let nextOrder = subjects.filter((s) => s.class_id === targetCls).length + 1;
      for (const s of selectedInFilter) {
        await dataRepository.create('subjects', {
          class_id: targetCls,
          subject_name: s.subject_name,
          kitab_name: s.kitab_name,
          teacher_name: s.teacher_name,
          sort_order: nextOrder++,
          is_active: s.is_active,
        });
      }
      const targetName = classMap.get(targetCls) ?? targetCls;
      await dataRepository.logActivity(
        'BULK_COPY_SUBJECT',
        `Menyalin ${selectedInFilter.length} mapel ke kelas "${targetName}".`
      );
      setFeedback(`${selectedInFilter.length} mapel berhasil disalin ke kelas ${targetName}.`);
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedInFilter.length === 0) return;
    setFeedback(null);
    setErrorMsg(null);
    const deletableInFilter = selectedInFilter.filter(
      (s) => !subjectGrades.some((g) => g.subject_id === s.id && hasFilledSubjectGrade(g))
    );
    if (deletableInFilter.length === 0) {
      const msg =
        'Semua mata pelajaran yang dipilih masih memiliki nilai yang terisi. Hapus atau kosongkan nilainya terlebih dahulu hingga kosong ("-") sebelum menghapus mata pelajaran.';
      setErrorMsg(msg);
      await ecoAlert({ title: 'Tidak Dapat Menghapus Mapel', message: msg, variant: 'warning' });
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Mapel Massal',
        message: `Hapus ${selectedInFilter.length} mata pelajaran terpilih? (Mapel yang masih memiliki nilai tidak akan dihapus.)`,
        confirmLabel: 'Ya, Hapus Terpilih',
      }))
    ) {
      return;
    }
    cancelBulkDeleteRef.current = false;
    setBulkBusy(true);
    setDeleteProgress({
      open: true,
      current: 0,
      total: selectedInFilter.length,
      currentLabel: selectedInFilter[0]?.subject_name ?? '',
      cancelling: false,
    });
    let deletedCount = 0;
    const blockedNames: string[] = [];
    try {
      for (let i = 0; i < selectedInFilter.length; i += 1) {
        if (cancelBulkDeleteRef.current) break;
        const s = selectedInFilter[i];
        const label = s.kitab_name ? `${s.subject_name} - ${s.kitab_name}` : s.subject_name;
        setDeleteProgress((prev) => ({
          ...prev,
          current: i,
          currentLabel: label,
        }));
        try {
          await dataRepository.delete('subjects', s.id);
          deletedCount += 1;
        } catch {
          blockedNames.push(label);
        }
        setDeleteProgress((prev) => ({ ...prev, current: i + 1 }));
      }
      if (deletedCount > 0) {
        await dataRepository.logActivity(
          'BULK_DELETE_SUBJECT',
          cancelBulkDeleteRef.current
            ? `Menghapus ${deletedCount} dari ${selectedInFilter.length} mapel sebelum dibatalkan.`
            : `Menghapus ${deletedCount} mapel secara massal.`
        );
      }
      if (deletedCount > 0 || cancelBulkDeleteRef.current) {
        setFeedback(
          cancelBulkDeleteRef.current
            ? `Penghapusan dibatalkan (${deletedCount} mapel sempat terhapus).`
            : `${deletedCount} mapel berhasil dihapus.`
        );
      }
      if (blockedNames.length > 0) {
        setErrorMsg(
          `${blockedNames.length} mapel tidak dapat dihapus karena masih memiliki nilai (${blockedNames.slice(0, 3).join(', ')}${blockedNames.length > 3 ? ', ...' : ''}). Kosongkan nilainya terlebih dahulu hingga "-".`
        );
      }
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
      setDeleteProgress({ open: false, current: 0, total: 0, currentLabel: '', cancelling: false });
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = await parseSubjectImportFile(file, classes);
    setImportPreview(preview);
    e.target.value = '';
  };

  const handleCommitImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.filter((r) => r.validToImport && r.payload);
    if (validRows.length === 0) return;

    setImporting(true);
    try {
      const items = validRows.map((r) => r.payload!);
      const res = await dataRepository.batchUpsert(
        'subjects',
        items,
        (existing, incoming) =>
          existing.class_id === incoming.class_id &&
          existing.subject_name.toUpperCase() === (incoming.subject_name ?? '').toUpperCase() &&
          (existing.kitab_name ?? '').toUpperCase() === (incoming.kitab_name ?? '').toUpperCase()
      );
      await dataRepository.logActivity(
        'IMPORT_SUBJECT',
        `Impor massal mapel: ${res.inserted} baru, ${res.updated} diperbarui.`
      );
      setFeedback(`Impor mapel selesai: ${res.inserted} baru ditambahkan, ${res.updated} diperbarui.`);
      setImportPreview(null);
      setShowImportExportModal(false);
      await refresh();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpenCheck className="w-6 h-6 text-whi-primary" />
            <span>Data Mata Pelajaran & Kitab</span>
          </h1>
          <p className="text-sm text-slate-500">
            Pemetaan mata pelajaran, nama kitab spesifik, nama pengampu manual, dan aksi massal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportExportModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs sm:text-sm font-semibold shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#1b7e3c]" />
            <span>Import / Ekspor</span>
          </button>

          {isSuperAdmin && seedSubjects.length > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleDeleteSeedSubjects()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs sm:text-sm font-semibold shadow-2xs disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Mapel Seed ({seedSubjects.length})</span>
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mapel / Kitab</span>
            </button>
          )}
        </div>
      </div>

      {/* Pop-up Modal Import / Ekspor Mapel */}
      <EcoModal
        open={showImportExportModal}
        onClose={() => {
          setShowImportExportModal(false);
          setImportPreview(null);
        }}
        title="Import & Ekspor Mapel, Kitab & Pengampu"
        subtitle="Unduh data/template atau unggah file Excel (.xlsx) & CSV"
        icon={<FileSpreadsheet className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-2xl"
      >
              <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                  1. Ekspor Data &amp; Unduh Template
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      exportSubjectsToSpreadsheet(
                        filtered,
                        classes,
                        filterClassId === 'ALL' ? 'data_mapel_semua' : 'data_mapel_kelas',
                        'xlsx'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
                  >
                    <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Ekspor Mapel (.XLSX) — {filtered.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportSubjectsToSpreadsheet(
                        filtered,
                        classes,
                        filterClassId === 'ALL' ? 'data_mapel_semua' : 'data_mapel_kelas',
                        'csv'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
                  >
                    <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Ekspor Mapel (.CSV) — {filtered.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSubjectTemplate(classes, 'xlsx')}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Unduh Template (.XLSX)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSubjectTemplate(classes, 'csv')}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Unduh Template (.CSV)</span>
                  </button>
                </div>
              </div>

          {isSuperAdmin && (
                <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                      2. Impor Massal Mapel (.XLSX / .CSV)
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleImportFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-xs font-semibold shadow-xs transition-all"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Pilih File Excel / CSV</span>
                    </button>
                  </div>

                  {!importPreview ? (
                    <p className="text-xs text-[#4d6a55]">
                      Format kolom: <strong>Kelas Diniyah, Mata Pelajaran, Kitab, Pengampu, Urutan, Status Aktif</strong>.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-600">
                        Total <strong>{importPreview.length}</strong> baris —{' '}
                        <span className="text-[#1b7e3c] font-bold">
                          {importPreview.filter((r) => r.validToImport).length} siap impor
                        </span>
                        ,{' '}
                        <span className="text-[#ba1a1a] font-bold">
                          {importPreview.filter((r) => !r.validToImport).length} bermasalah
                        </span>
                        .
                      </p>

                      <div className="max-h-56 overflow-y-auto border border-[#d5e8d8] rounded-xl bg-white">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-[#f0f5f0] border-b border-[#d5e8d8] text-[#3f493f] sticky top-0">
                            <tr>
                              <th className="py-2 px-3">Baris</th>
                              <th className="py-2 px-3">Kelas</th>
                              <th className="py-2 px-3">Mapel</th>
                              <th className="py-2 px-3">Kitab</th>
                              <th className="py-2 px-3">Pengampu</th>
                              <th className="py-2 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {importPreview.map((r) => (
                              <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                                <td className="py-2 px-3">{r.rowNumber}</td>
                                <td className="py-2 px-3">{r.className}</td>
                                <td className="py-2 px-3 font-semibold">{r.subjectName}</td>
                                <td className="py-2 px-3">{r.kitabName || '—'}</td>
                                <td className="py-2 px-3">{r.teacherName || '—'}</td>
                                <td className="py-2 px-3">
                                  {r.validToImport ? (
                                    <span className="text-[#1b7e3c] font-semibold">Siap</span>
                                  ) : (
                                    <span className="text-[#ba1a1a]">{r.errors.join(' ')}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setImportPreview(null)}
                          className="px-3.5 py-2 rounded-xl border border-[#d5e8d8] bg-white text-slate-700 text-xs font-semibold"
                        >
                          Reset File
                        </button>
                        <button
                          type="button"
                          disabled={importing || importPreview.filter((r) => r.validToImport).length === 0}
                          onClick={handleCommitImport}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
                        >
                          {importing
                            ? 'Mengimpor...'
                            : `Simpan ${importPreview.filter((r) => r.validToImport).length} Mapel Valid`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
      </EcoModal>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium animate-scale-in">
          {errorMsg}
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#e4f7d3] border border-[#d5e8d8] text-[#0f4624] text-sm font-medium animate-scale-in">
          {feedback}
        </div>
      )}

      {showForm && isSuperAdmin && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-emerald-200/80 p-5 shadow-sm space-y-4 animate-scale-in"
        >
          <h2 className="font-bold text-slate-800">
            {editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas *</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Mata Pelajaran *
              </label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                required
                placeholder="Contoh: Akhlak / I'lal / Fiqih"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kitab (Opsional / Spesifik)
              </label>
              <input
                type="text"
                value={kitabName}
                onChange={(e) => setKitabName(e.target.value)}
                placeholder="Contoh: Alala / Birul Walidain"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pengampu / Ustadz(ah) (Input Manual)
              </label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value.toUpperCase())}
                placeholder="Contoh: UST. MANSUR"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-whi-accent/40 focus:border-whi-primary"
              />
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
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Aktif di Rapor</span>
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

      <div className="bg-white rounded-2xl border border-emerald-100/90 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari mapel, kitab, pengampu, atau kelas..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-accent/40"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Filter Kelas:</label>
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-accent/40"
              >
                <option value="ALL">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Menampilkan {filtered.length} mata pelajaran
          </span>
        </div>

        {isSuperAdmin && selectedInFilter.length > 0 && (
          <div className="rounded-2xl bg-gradient-to-r from-[#e8f4e8] via-[#f0f5f0] to-[#e4f7d3] border border-[#d5e8d8] p-3.5 flex flex-wrap items-center gap-3 shadow-xs animate-scale-in">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-whi-primary text-white text-xs font-bold">
                {selectedInFilter.length} mapel terpilih
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs text-slate-600 hover:text-slate-900 underline"
              >
                Batal pilih
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={bulkTeacherName}
                  onChange={(e) => setBulkTeacherName(e.target.value.toUpperCase())}
                  placeholder="Pengampu massal..."
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs w-40 uppercase"
                />
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkUpdateTeacher}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-whi-dark text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <UserPen className="w-3.5 h-3.5" />
                  <span>Set Pengampu</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={bulkCopyClassId || classes[0]?.id || ''}
                  onChange={(e) => setBulkCopyClassId(e.target.value)}
                  className="rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-xs"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Salin ke: {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkCopyToClass}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-whi-dark text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </button>
              </div>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkToggleActive(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Aktifkan</span>
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkToggleActive(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Nonaktifkan</span>
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus ({selectedInFilter.length})</span>
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
          {isSuperAdmin && (
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua mata pelajaran"
                      className="w-4 h-4 rounded accent-whi-primary cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-3">
                  <SortableHeader label="Urut" active={sortKey === 'sort_order'} dir={sortDir} onClick={() => toggleSort('sort_order')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Kelas" active={sortKey === 'class_id'} dir={sortDir} onClick={() => toggleSort('class_id')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Mata Pelajaran" active={sortKey === 'subject_name'} dir={sortDir} onClick={() => toggleSort('subject_name')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Kitab" active={sortKey === 'kitab_name'} dir={sortDir} onClick={() => toggleSort('kitab_name')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Pengampu" active={sortKey === 'teacher_name'} dir={sortDir} onClick={() => toggleSort('teacher_name')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Status" active={sortKey === 'is_active'} dir={sortDir} onClick={() => toggleSort('is_active')} />
                </th>
                {isSuperAdmin && <th className="py-3 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 8 : 6} className="py-8 text-center text-slate-500">
                    Belum ada mata pelajaran terpetakan.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isSelected = selectedIds.includes(s.id);
                  return (
                    <tr
                      key={s.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-emerald-50/80' : 'hover:bg-whi-soft/45'
                      }`}
                    >
          {isSuperAdmin && (
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(s.id)}
                            aria-label={`Pilih ${s.subject_name}`}
                            className="w-4 h-4 rounded accent-whi-primary cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 text-slate-500">{s.sort_order}</td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        {classMap.get(s.class_id) ?? s.class_id}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{s.subject_name}</td>
                      <td className="py-3 px-3 text-slate-600">{s.kitab_name ?? '—'}</td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-700">
                        {s.teacher_name || '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            s.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {s.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
          {isSuperAdmin && (
                        <td className="py-3 px-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BulkDeleteProgressModal
        open={deleteProgress.open}
        title="Menghapus Mata Pelajaran..."
        current={deleteProgress.current}
        total={deleteProgress.total}
        currentLabel={deleteProgress.currentLabel}
        cancelling={deleteProgress.cancelling}
        onCancel={() => {
          cancelBulkDeleteRef.current = true;
          setDeleteProgress((prev) => ({ ...prev, cancelling: true }));
        }}
      />
    </div>
  );
};
