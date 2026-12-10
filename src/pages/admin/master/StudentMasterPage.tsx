import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { EcoModal } from '../../../components/shared/EcoModal';
import { ecoConfirm } from '../../../components/shared/EcoDialog';
import { BulkDeleteProgressModal } from '../../../components/shared/BulkDeleteProgressModal';
import { ValidationBadge } from '../../../components/shared/ValidationBadge';
import type { ActiveStatus, Gender, Student } from '../../../types';
import { classifyStudentsResidu, validateAndNormalizeStudent } from '../../../utils/validators';
import { isUnitApproverRole } from '../../../utils/roleHelper';
import { buildWhatsappUrl } from '../../../utils/whatsappHelper';
import {
  downloadStudentTemplate,
  exportStudentsToSpreadsheet,
  parseStudentImportFile,
  type StudentImportPreviewRow,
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

type SortKey = 'nis' | 'full_name' | 'birth_info' | 'gender' | 'class_id' | 'validation_status';

const emptyStudentForm = (defaultClassId: string): Partial<Student> => ({
  e_id: '',
  nis: '',
  nik: '',
  kk_number: '',
  nisn: '',
  full_name: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  child_order: null,
  siblings_count: null,
  entry_date: '',
  asrama: '',
  previous_school: '',
  previous_school_npsn: '',
  previous_school_address: '',
  formal_education_level: '',
  formal_class: '',
  address_street: '',
  address_rt: '',
  address_rw: '',
  address_village: '',
  address_district: '',
  address_city: '',
  address_province: '',
  address_postal_code: '',
  father_name: '',
  father_nik: '',
  father_status: '',
  father_birth_place: '',
  father_birth_date: '',
  father_education: '',
  father_occupation: '',
  father_income: '',
  father_phone: '',
  mother_name: '',
  mother_nik: '',
  mother_status: '',
  mother_birth_place: '',
  mother_birth_date: '',
  mother_education: '',
  mother_occupation: '',
  mother_income: '',
  mother_phone: '',
  guardian_name: '',
  guardian_nik: '',
  guardian_birth_place: '',
  guardian_birth_date: '',
  guardian_education: '',
  guardian_occupation: '',
  guardian_income: '',
  guardian_phone: '',
  guardian_wa: '',
  email: '',
  class_id: defaultClassId,
  active_status: 'AKTIF',
  document_verified: false,
});

export const StudentMasterPage: React.FC = () => {
  const { user, role, canAccessClass } = useAuth();
  const { classes, students, appSettings, refresh } = useAppData();
  const [residuRequestStudent, setResiduRequestStudent] = useState<Student | null>(null);
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const canDirectMutate = isUnitApproverRole(role);

  const visibleClasses = classes.filter((c) => canAccessClass(c.id));
  const [filterClassId, setFilterClassId] = useState<string>('ALL');
  const [filterGender, setFilterGender] = useState<'ALL' | Gender>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('AKTIF');
  const [studentTab, setStudentTab] = useState<'ACTIVE' | 'RESIDU'>('ACTIVE');
  const [filterResidu, setFilterResidu] = useState<
    'ALL' | 'RESIDU' | 'NIS_DUP' | 'INCOMPLETE' | 'INVALID_FORMAT'
  >('ALL');
  const [search, setSearch] = useState('');

  const scopedStudents = useMemo(
    () => students.filter((s) => canAccessClass(s.class_id)),
    [students, canAccessClass]
  );
  const residuStats = useMemo(() => classifyStudentsResidu(scopedStudents), [scopedStudents]);

  const [pendingEditPayload, setPendingEditPayload] = useState<{
    editingStudent: Student;
    payload: Omit<Student, 'id' | 'created_at' | 'updated_at'>;
  } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<Partial<Student>>(() =>
    emptyStudentForm(visibleClasses[0]?.id ?? '')
  );
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Import/Export modal state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportExportModal, setShowImportExportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<StudentImportPreviewRow[] | null>(null);
  const [importing, setImporting] = useState(false);

  // Bulk checklist state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetClassId, setBulkTargetClassId] = useState('');
  const [bulkStatus, setBulkStatus] = useState<ActiveStatus>('AKTIF');
  const [bulkBusy, setBulkBusy] = useState(false);
  const cancelBulkDeleteRef = useRef(false);
  const [deleteProgress, setDeleteProgress] = useState<{
    open: boolean;
    current: number;
    total: number;
    currentLabel: string;
    cancelling: boolean;
  }>({ open: false, current: 0, total: 0, currentLabel: '', cancelling: false });

  // View detail & single-student Move Class modals + sorting
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [movingStudent, setMovingStudent] = useState<Student | null>(null);
  const [moveTargetClassId, setMoveTargetClassId] = useState('');
  const [moveBusy, setMoveBusy] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('full_name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const openNew = () => {
    setEditing(null);
    setForm(
      emptyStudentForm(filterClassId !== 'ALL' ? filterClassId : (visibleClasses[0]?.id ?? ''))
    );
    setFormErrors([]);
    setShowForm(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      ...s,
      e_id: s.e_id ?? '',
      nik: s.nik ?? '',
      kk_number: s.kk_number ?? '',
      nisn: s.nisn ?? '',
      birth_place: s.birth_place ?? '',
      birth_date: s.birth_date ?? '',
      entry_date: s.entry_date ?? '',
      asrama: s.asrama ?? '',
      previous_school: s.previous_school ?? '',
      previous_school_npsn: s.previous_school_npsn ?? '',
      previous_school_address: s.previous_school_address ?? '',
      formal_education_level: s.formal_education_level ?? '',
      formal_class: s.formal_class ?? '',
      address_street: s.address_street ?? '',
      address_rt: s.address_rt ?? '',
      address_rw: s.address_rw ?? '',
      address_village: s.address_village ?? '',
      address_district: s.address_district ?? '',
      address_city: s.address_city ?? '',
      address_province: s.address_province ?? '',
      address_postal_code: s.address_postal_code ?? '',
      father_name: s.father_name ?? '',
      father_nik: s.father_nik ?? '',
      father_status: s.father_status ?? '',
      father_birth_place: s.father_birth_place ?? '',
      father_birth_date: s.father_birth_date ?? '',
      father_education: s.father_education ?? '',
      father_occupation: s.father_occupation ?? '',
      father_income: s.father_income ?? '',
      father_phone: s.father_phone ?? '',
      mother_name: s.mother_name ?? '',
      mother_nik: s.mother_nik ?? '',
      mother_status: s.mother_status ?? '',
      mother_birth_place: s.mother_birth_place ?? '',
      mother_birth_date: s.mother_birth_date ?? '',
      mother_education: s.mother_education ?? '',
      mother_occupation: s.mother_occupation ?? '',
      mother_income: s.mother_income ?? '',
      mother_phone: s.mother_phone ?? '',
      guardian_name: s.guardian_name ?? '',
      guardian_nik: s.guardian_nik ?? '',
      guardian_birth_place: s.guardian_birth_place ?? '',
      guardian_birth_date: s.guardian_birth_date ?? '',
      guardian_education: s.guardian_education ?? '',
      guardian_occupation: s.guardian_occupation ?? '',
      guardian_income: s.guardian_income ?? '',
      guardian_phone: s.guardian_phone ?? '',
      guardian_wa: s.guardian_wa ?? '',
      email: s.email ?? '',
    });
    setFormErrors([]);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    setFeedback(null);

    const validation = validateAndNormalizeStudent(form);
    if (!validation.isValidToSave) {
      setFormErrors(validation.errors);
      return;
    }

    const nextStatus = (form.active_status as ActiveStatus) ?? 'AKTIF';
    const isResiduTarget =
      validation.validationStatus === 'RESIDU' ||
      (editing ? residuStats.nisDuplicateIds.has(editing.id) : false);
    if (isResiduTarget && (nextStatus === 'MUTASI' || nextStatus === 'LULUS')) {
      setFormErrors([
        'Santri berstatus RESIDU tidak dapat dimutasi atau diluluskan. Lengkapi dan perbaiki data identitas terlebih dahulu.',
      ]);
      return;
    }

    const n = validation.normalized;
    const payload = {
      e_id: n.e_id || null,
      nis: n.nis!,
      nik: n.nik ?? null,
      kk_number: n.kk_number ?? null,
      nisn: n.nisn ?? null,
      full_name: n.full_name!,
      gender: (form.gender as Gender) ?? 'L',
      birth_place: n.birth_place ?? null,
      birth_date: n.birth_date ?? null,
      child_order: form.child_order ?? null,
      siblings_count: form.siblings_count ?? null,
      entry_date: n.entry_date ?? null,
      asrama: n.asrama ?? null,
      previous_school: n.previous_school ?? null,
      previous_school_npsn: n.previous_school_npsn ?? null,
      previous_school_address: n.previous_school_address ?? null,
      formal_education_level: n.formal_education_level ?? null,
      formal_class: n.formal_class ?? null,
      address_street: n.address_street ?? null,
      address_rt: n.address_rt ?? null,
      address_rw: n.address_rw ?? null,
      address_village: n.address_village ?? null,
      address_district: n.address_district ?? null,
      address_city: n.address_city ?? null,
      address_province: n.address_province ?? null,
      address_postal_code: n.address_postal_code ?? null,
      father_name: n.father_name ?? null,
      father_nik: n.father_nik ?? null,
      father_status: n.father_status ?? null,
      father_birth_place: n.father_birth_place ?? null,
      father_birth_date: n.father_birth_date ?? null,
      father_education: n.father_education ?? null,
      father_occupation: n.father_occupation ?? null,
      father_income: n.father_income ?? null,
      father_phone: n.father_phone ?? null,
      mother_name: n.mother_name ?? null,
      mother_nik: n.mother_nik ?? null,
      mother_status: n.mother_status ?? null,
      mother_birth_place: n.mother_birth_place ?? null,
      mother_birth_date: n.mother_birth_date ?? null,
      mother_education: n.mother_education ?? null,
      mother_occupation: n.mother_occupation ?? null,
      mother_income: n.mother_income ?? null,
      mother_phone: n.mother_phone ?? null,
      guardian_name: n.guardian_name ?? null,
      guardian_nik: n.guardian_nik ?? null,
      guardian_birth_place: n.guardian_birth_place ?? null,
      guardian_birth_date: n.guardian_birth_date ?? null,
      guardian_education: n.guardian_education ?? null,
      guardian_occupation: n.guardian_occupation ?? null,
      guardian_income: n.guardian_income ?? null,
      guardian_phone: n.guardian_phone ?? null,
      guardian_wa: n.guardian_wa ?? null,
      email: n.email ?? null,
      class_id: form.class_id!,
      active_status: nextStatus,
      validation_status: validation.validationStatus,
      document_verified: Boolean(form.document_verified),
    };

    if (editing) {
      setPendingEditPayload({ editingStudent: editing, payload });
      return;
    }

    try {
      await dataRepository.create('students', payload);
      await dataRepository.logActivity('CREATE_STUDENT', `Menambahkan santri ${payload.full_name} (${payload.nis}).`);
      setFeedback(`Santri ${payload.full_name} berhasil ditambahkan (${payload.validation_status}).`);
      setShowForm(false);
      await refresh();
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Gagal menyimpan data santri.']);
    }
  };

  const handleConfirmPendingEdit = async () => {
    if (!pendingEditPayload) return;
    const { editingStudent, payload } = pendingEditPayload;
    try {
      if (role === 'ADMIN_CLASS') {
        const isMutasi = payload.active_status === 'MUTASI' && editingStudent.active_status !== 'MUTASI';
        await dataRepository.create('approval_requests', {
          request_type: isMutasi ? 'MUTASI_STUDENT' : 'EDIT_STUDENT',
          status: 'PENDING',
          requested_by_user_id: user?.id ?? '',
          requested_by_name: user?.full_name ?? 'Admin Kelas',
          class_id: editingStudent.class_id,
          student_id: editingStudent.id,
          subject_id: null,
          period_id: null,
          title: isMutasi
            ? `Pengajuan Mutasi Santri: ${editingStudent.full_name}`
            : `Pengajuan Perubahan Data Santri: ${editingStudent.full_name}`,
          description: isMutasi
            ? `Admin Kelas mengajukan mutasi santri ${editingStudent.full_name} (${editingStudent.nis}).`
            : `Admin Kelas mengajukan perubahan data identitas santri ${editingStudent.full_name} (${editingStudent.nis}).`,
          payload_json: JSON.stringify({ studentId: editingStudent.id, patch: payload }),
          reviewed_by_user_id: null,
          reviewed_by_name: null,
          reviewed_at: null,
          review_note: null,
        });
        await dataRepository.logActivity(
          isMutasi ? 'REQUEST_MUTASI_STUDENT' : 'REQUEST_EDIT_STUDENT',
          `Mengajukan persetujuan ${isMutasi ? 'mutasi' : 'ubah data'} santri ${editingStudent.full_name} (${editingStudent.nis}).`
        );
        setFeedback(
          `Pengajuan ${isMutasi ? 'mutasi' : 'perubahan data'} ${editingStudent.full_name} telah dikirim ke Admin Unit / Super Admin untuk disetujui.`
        );
      } else {
        await dataRepository.update('students', editingStudent.id, payload);
        await dataRepository.logActivity('UPDATE_STUDENT', `Memperbarui santri ${payload.full_name} (${payload.nis}).`);
        setFeedback(`Data santri ${payload.full_name} berhasil diperbarui (${payload.validation_status}).`);
      }
      setPendingEditPayload(null);
      setShowForm(false);
      await refresh();
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Gagal menyimpan perubahan data santri.']);
      setPendingEditPayload(null);
    }
  };

  const handleDelete = async (s: Student) => {
    if (
      !(await ecoConfirm({
        title: 'Hapus Data Santri',
        message: `Hapus santri "${s.full_name}" (NIS ${s.nis})? Nilai dan catatan rapornya juga akan terhapus.`,
        confirmLabel: 'Ya, Hapus',
      }))
    ) {
      return;
    }
    await dataRepository.delete('students', s.id);
    await dataRepository.logActivity('DELETE_STUDENT', `Menghapus santri ${s.full_name} (${s.nis}).`);
    await refresh();
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = await parseStudentImportFile(file, classes);
    setImportPreview(preview);
    e.target.value = '';
  };

  const handleCommitImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.filter((r) => r.validToImport && r.normalizedStudent);
    if (validRows.length === 0) return;

    setImporting(true);
    try {
      const items = validRows.map((r) => r.normalizedStudent!);
      const res = await dataRepository.batchUpsert(
        'students',
        items,
        (existing, incoming) => existing.nis === incoming.nis
      );
      await dataRepository.logActivity(
        'IMPORT_STUDENT',
        `Impor massal santri: ${res.inserted} baru, ${res.updated} diperbarui.`
      );
      setFeedback(`Impor selesai: ${res.inserted} santri baru ditambahkan, ${res.updated} santri diperbarui.`);
      setImportPreview(null);
      setShowImportExportModal(false);
      await refresh();
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Gagal mengimpor santri.']);
    } finally {
      setImporting(false);
    }
  };

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const filteredStudents = useMemo(() => {
    const list = students.filter((s) => {
      if (filterClassId !== 'ALL' && s.class_id !== filterClassId) return false;
      if (filterStatus !== 'ALL' && s.active_status !== filterStatus) return false;
      if (filterGender !== 'ALL' && s.gender !== filterGender) return false;
      if (studentTab === 'ACTIVE') {
        if (residuStats.allResiduIds.has(s.id)) return false;
      } else {
        if (!residuStats.allResiduIds.has(s.id)) return false;
      }
      if (filterResidu === 'RESIDU' && !residuStats.allResiduIds.has(s.id)) return false;
      if (filterResidu === 'NIS_DUP' && !residuStats.nisDuplicateIds.has(s.id)) return false;
      if (filterResidu === 'INCOMPLETE' && !residuStats.incompleteDataIds.has(s.id)) return false;
      if (filterResidu === 'INVALID_FORMAT' && !residuStats.invalidFormatIds.has(s.id)) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        const matchName = s.full_name.toLowerCase().includes(q);
        const matchNis = s.nis.includes(q);
        if (!matchName && !matchNis) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      let va = '';
      let vb = '';
      if (sortKey === 'nis') {
        va = a.nis;
        vb = b.nis;
      } else if (sortKey === 'full_name') {
        va = a.full_name;
        vb = b.full_name;
      } else if (sortKey === 'birth_info') {
        va = `${a.birth_place ?? ''} ${a.birth_date ?? ''}`;
        vb = `${b.birth_place ?? ''} ${b.birth_date ?? ''}`;
      } else if (sortKey === 'gender') {
        va = a.gender;
        vb = b.gender;
      } else if (sortKey === 'class_id') {
        va = classMap.get(a.class_id) ?? a.class_id;
        vb = classMap.get(b.class_id) ?? b.class_id;
      } else {
        va = a.validation_status;
        vb = b.validation_status;
      }
      return va.localeCompare(vb) * dir;
    });
  }, [students, filterClassId, filterGender, filterStatus, search, sortKey, sortDir, classMap]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const getEligibleClassesForStudent = (st: Student) =>
    classes
      .filter(
        (c) =>
          c.id !== st.class_id &&
          (c.gender_category === 'CAMPUR' ||
            (st.gender === 'L' ? c.gender_category === 'PUTRA' : c.gender_category === 'PUTRI'))
      )
      .sort((a, b) => a.sort_order - b.sort_order);

  const openMoveModal = (st: Student) => {
    const eligible = getEligibleClassesForStudent(st);
    setMovingStudent(st);
    setMoveTargetClassId(eligible[0]?.id ?? '');
  };

  const handleConfirmMoveStudent = async () => {
    if (!movingStudent || !moveTargetClassId) return;
    setMoveBusy(true);
    try {
      await dataRepository.update('students', movingStudent.id, { class_id: moveTargetClassId });
      const targetName = classMap.get(moveTargetClassId) ?? moveTargetClassId;
      await dataRepository.logActivity(
        'MOVE_STUDENT_CLASS',
        `Memindahkan ${movingStudent.full_name} (${movingStudent.nis}) ke kelas "${targetName}".`
      );
      setFeedback(`${movingStudent.full_name} berhasil dipindahkan ke kelas ${targetName}.`);
      setMovingStudent(null);
      await refresh();
    } finally {
      setMoveBusy(false);
    }
  };

  const selectedInFilter = useMemo(
    () => filteredStudents.filter((s) => selectedIds.includes(s.id)),
    [filteredStudents, selectedIds]
  );

  const allFilteredSelected =
    filteredStudents.length > 0 && selectedInFilter.length === filteredStudents.length;

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const visibleSet = new Set(filteredStudents.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredStudents.map((s) => s.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkMoveClass = async () => {
    const targetCls = bulkTargetClassId || visibleClasses[0]?.id;
    if (selectedInFilter.length === 0 || !targetCls) return;
    setBulkBusy(true);
    try {
      for (const st of selectedInFilter) {
        await dataRepository.update('students', st.id, { class_id: targetCls });
      }
      const targetName = classMap.get(targetCls) ?? targetCls;
      await dataRepository.logActivity(
        'BULK_MOVE_STUDENT_CLASS',
        `Memindahkan ${selectedInFilter.length} santri ke kelas "${targetName}".`
      );
      setFeedback(`${selectedInFilter.length} santri berhasil dipindahkan ke kelas ${targetName}.`);
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkUpdateStatus = async () => {
    if (selectedInFilter.length === 0) return;
    if (bulkStatus === 'MUTASI' || bulkStatus === 'LULUS') {
      const residuBlocked = selectedInFilter.filter((st) => residuStats.allResiduIds.has(st.id));
      if (residuBlocked.length > 0) {
        setFeedback(
          `Ditolak: ${residuBlocked.length} santri berstatus RESIDU (${residuBlocked
            .slice(0, 3)
            .map((s) => s.full_name)
            .join(', ')}${residuBlocked.length > 3 ? ', ...' : ''}) tidak dapat dimutasi atau diluluskan.`
        );
        return;
      }
    }
    setBulkBusy(true);
    try {
      if (!canDirectMutate && bulkStatus === 'MUTASI') {
        for (const st of selectedInFilter) {
          await dataRepository.create('approval_requests', {
            request_type: 'MUTASI_STUDENT',
            status: 'PENDING',
            requested_by_user_id: user?.id ?? '',
            requested_by_name: user?.full_name ?? 'Admin Kelas',
            class_id: st.class_id,
            student_id: st.id,
            subject_id: null,
            period_id: null,
            title: `Pengajuan Mutasi Santri: ${st.full_name}`,
            description: `Admin Kelas mengajukan mutasi santri ${st.full_name} (${st.nis}).`,
            payload_json: JSON.stringify({ studentId: st.id, patch: { active_status: 'MUTASI' } }),
            reviewed_by_user_id: null,
            reviewed_by_name: null,
            reviewed_at: null,
            review_note: null,
          });
        }
        await dataRepository.logActivity(
          'REQUEST_MUTASI_STUDENT',
          `Mengajukan persetujuan mutasi untuk ${selectedInFilter.length} santri.`
        );
        setFeedback(
          `Pengajuan mutasi ${selectedInFilter.length} santri telah dikirim ke Admin Unit / Super Admin untuk disetujui.`
        );
      } else {
        for (const st of selectedInFilter) {
          await dataRepository.update('students', st.id, { active_status: bulkStatus });
        }
        await dataRepository.logActivity(
          'BULK_STATUS_STUDENT',
          `Mengubah status keaktifan ${selectedInFilter.length} santri menjadi ${bulkStatus}.`
        );
        setFeedback(`Status ${selectedInFilter.length} santri berhasil diubah menjadi ${bulkStatus}.`);
      }
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkVerifyDocs = async (verified: boolean) => {
    if (selectedInFilter.length === 0) return;
    setBulkBusy(true);
    try {
      for (const st of selectedInFilter) {
        await dataRepository.update('students', st.id, { document_verified: verified });
      }
      await dataRepository.logActivity(
        'BULK_VERIFY_STUDENT',
        `${verified ? 'Memverifikasi' : 'Membatalkan verifikasi'} berkas ${selectedInFilter.length} santri.`
      );
      setFeedback(
        `Berkas ${selectedInFilter.length} santri berhasil ${verified ? 'diverifikasi' : 'dibatalkan verifikasinya'}.`
      );
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedInFilter.length === 0) return;
    if (
      !(await ecoConfirm({
        title: 'Hapus Santri Massal',
        message: `Hapus ${selectedInFilter.length} santri terpilih? Nilai dan catatan rapor terkait juga akan terhapus.`,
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
      currentLabel: selectedInFilter[0]?.full_name ?? '',
      cancelling: false,
    });
    let deletedCount = 0;
    try {
      for (let i = 0; i < selectedInFilter.length; i += 1) {
        if (cancelBulkDeleteRef.current) break;
        const st = selectedInFilter[i];
        setDeleteProgress((prev) => ({
          ...prev,
          current: i,
          currentLabel: `${st.full_name} (${st.nis})`,
        }));
        await dataRepository.delete('students', st.id);
        deletedCount += 1;
        setDeleteProgress((prev) => ({ ...prev, current: i + 1 }));
      }
      if (deletedCount > 0) {
        await dataRepository.logActivity(
          'BULK_DELETE_STUDENT',
          cancelBulkDeleteRef.current
            ? `Menghapus ${deletedCount} dari ${selectedInFilter.length} santri sebelum dibatalkan.`
            : `Menghapus ${deletedCount} santri secara massal.`
        );
      }
      setFeedback(
        cancelBulkDeleteRef.current
          ? `Penghapusan dibatalkan (${deletedCount} santri sempat terhapus).`
          : `${deletedCount} santri berhasil dihapus.`
      );
      setSelectedIds([]);
      await refresh();
    } finally {
      setBulkBusy(false);
      setDeleteProgress({ open: false, current: 0, total: 0, currentLabel: '', cancelling: false });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-whi-primary" />
            <span>Data Santri</span>
          </h1>
          <p className="text-sm text-slate-500">
            Validasi ketat NIS 8 digit, NIK/KK 16 digit, No. WA opsional sementara, dan Auto-Uppercase.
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

          {isSuperAdmin && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Santri</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#e4f7d3] border border-[#d5e8d8] text-[#0f4624] text-sm font-medium animate-scale-in">
          {feedback}
        </div>
      )}

      {formErrors.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#ffdad6]/70 border border-[#ba1a1a]/30 text-[#93000a] text-sm space-y-1 animate-scale-in">
          {formErrors.map((err, i) => (
            <p key={i}>• {err}</p>
          ))}
        </div>
      )}

      {/* Pop-up Modal Import / Ekspor Data Santri */}
      <EcoModal
        open={showImportExportModal}
        onClose={() => {
          setShowImportExportModal(false);
          setImportPreview(null);
        }}
        title="Import & Ekspor Data Santri (54 Kolom)"
        subtitle="Unduh data/template atau unggah file Excel (.xlsx) & CSV"
        icon={<FileSpreadsheet className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-3xl"
      >
              {/* Seksi Ekspor & Template */}
              <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                  1. Ekspor Data &amp; Unduh Template
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      exportStudentsToSpreadsheet(
                        filteredStudents,
                        classes,
                        filterClassId === 'ALL' ? 'data_santri_semua' : 'data_santri_kelas',
                        'xlsx'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
                  >
                    <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Ekspor Data (.XLSX) — {filteredStudents.length} Santri</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportStudentsToSpreadsheet(
                        filteredStudents,
                        classes,
                        filterClassId === 'ALL' ? 'data_santri_semua' : 'data_santri_kelas',
                        'csv'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
                  >
                    <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Ekspor Data (.CSV) — {filteredStudents.length} Santri</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadStudentTemplate(classes, 'xlsx')}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Unduh Template Kosong (.XLSX)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadStudentTemplate(classes, 'csv')}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1b7e3c]" />
                    <span>Unduh Template Kosong (.CSV)</span>
                  </button>
                </div>
              </div>

              {/* Seksi Impor Massal */}
              {isSuperAdmin && (
                <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                      2. Impor Massal Santri (.XLSX / .CSV)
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
                      Pilih file berformat 54 kolom standar MyWHI. Kolom <strong>Kelas Diniyah</strong> harus sesuai dengan nama kelas di Master Kelas.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-600">
                        Total <strong>{importPreview.length}</strong> baris dibaca —{' '}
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
                              <th className="py-2 px-3">NIS</th>
                              <th className="py-2 px-3">Nama (Auto-Kapital)</th>
                              <th className="py-2 px-3">Kelas</th>
                              <th className="py-2 px-3">Status Impor</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {importPreview.map((r) => (
                              <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                                <td className="py-2 px-3">{r.rowNumber}</td>
                                <td className="py-2 px-3 font-mono">{r.rawNis}</td>
                                <td className="py-2 px-3 font-semibold">{r.rawName}</td>
                                <td className="py-2 px-3">{r.className}</td>
                                <td className="py-2 px-3">
                                  {r.validToImport ? (
                                    <span className="text-[#1b7e3c] font-semibold">
                                      Siap ({r.normalizedStudent?.validation_status})
                                    </span>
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
                            : `Simpan ${importPreview.filter((r) => r.validToImport).length} Santri Valid`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
      </EcoModal>

      {/* Form Tambah / Edit Santri */}
      {showForm && isSuperAdmin && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-bold text-slate-900">
              {editing ? `Edit Santri: ${editing.full_name}` : 'Tambah Santri Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 1. IDENTITAS SANTRI */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              1. Identitas Santri
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIS (Nomor Induk Santri) *
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={form.nis ?? ''}
                  onChange={(e) => setForm({ ...form, nis: e.target.value.replace(/\D/g, '') })}
                  required
                  placeholder="20250001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap (Otomatis KAPITAL) *
                </label>
                <input
                  type="text"
                  value={form.full_name ?? ''}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value.toUpperCase() })}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Kelamin *
                </label>
                <select
                  value={form.gender ?? 'L'}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="L">LAKI-LAKI (L)</option>
                  <option value="P">PEREMPUAN (P)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Lahir</label>
                <input
                  type="text"
                  value={form.birth_place ?? ''}
                  onChange={(e) => setForm({ ...form, birth_place: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.birth_date ?? ''}
                  onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Anak Ke</label>
                <input
                  type="number"
                  min={1}
                  value={form.child_order ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      child_order: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jumlah Saudara
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.siblings_count ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      siblings_count: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIK (Nomor Induk Kependudukan)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={form.nik ?? ''}
                  onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. Kartu Keluarga (KK)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={form.kk_number ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, kk_number: e.target.value.replace(/\D/g, '') })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </div>

          {/* 2. KEPESANTRENAN */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              2. Kepesantrenan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Masuk / Registrasi
                </label>
                <input
                  type="date"
                  value={form.entry_date ?? ''}
                  onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelas Diniyah *
                </label>
                <select
                  value={form.class_id ?? ''}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}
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
                  Asrama Kesantrian
                </label>
                <input
                  type="text"
                  value={form.asrama ?? ''}
                  onChange={(e) => setForm({ ...form, asrama: e.target.value })}
                  placeholder="Contoh: PP. PUTRA / HAFSHOH"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Keaktifan *
                </label>
                <select
                  value={form.active_status ?? 'AKTIF'}
                  onChange={(e) =>
                    setForm({ ...form, active_status: e.target.value as ActiveStatus })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="MUTASI">MUTASI</option>
                  <option value="LULUS">LULUS</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3. KELEMBAGAAN FORMAL */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              3. Kelembagaan Formal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Asal Sekolah</label>
                <input
                  type="text"
                  value={form.previous_school ?? ''}
                  onChange={(e) => setForm({ ...form, previous_school: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN Asal</label>
                <input
                  type="text"
                  value={form.previous_school_npsn ?? ''}
                  onChange={(e) => setForm({ ...form, previous_school_npsn: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Sekolah Asal</label>
                <input
                  type="text"
                  value={form.previous_school_address ?? ''}
                  onChange={(e) => setForm({ ...form, previous_school_address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NISN (10 Digit, Opsional)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={form.nisn ?? ''}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value.replace(/\D/g, '') })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jenjang Pendidikan</label>
                <input
                  type="text"
                  value={form.formal_education_level ?? ''}
                  onChange={(e) => setForm({ ...form, formal_education_level: e.target.value })}
                  placeholder="MTS / MA / NON FORMAL"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas Formal</label>
                <input
                  type="text"
                  value={form.formal_class ?? ''}
                  onChange={(e) => setForm({ ...form, formal_class: e.target.value })}
                  placeholder="Contoh: VII A / NON FORMAL"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 4. ALAMAT LENGKAP */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              4. Alamat Lengkap
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jalan / Dusun</label>
                <input
                  type="text"
                  value={form.address_street ?? ''}
                  onChange={(e) => setForm({ ...form, address_street: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">RT</label>
                <input
                  type="text"
                  value={form.address_rt ?? ''}
                  onChange={(e) => setForm({ ...form, address_rt: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">RW</label>
                <input
                  type="text"
                  value={form.address_rw ?? ''}
                  onChange={(e) => setForm({ ...form, address_rw: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Desa / Kelurahan</label>
                <input
                  type="text"
                  value={form.address_village ?? ''}
                  onChange={(e) => setForm({ ...form, address_village: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kecamatan</label>
                <input
                  type="text"
                  value={form.address_district ?? ''}
                  onChange={(e) => setForm({ ...form, address_district: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kabupaten / Kota</label>
                <input
                  type="text"
                  value={form.address_city ?? ''}
                  onChange={(e) => setForm({ ...form, address_city: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Provinsi</label>
                <input
                  type="text"
                  value={form.address_province ?? ''}
                  onChange={(e) => setForm({ ...form, address_province: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Pos</label>
                <input
                  type="text"
                  value={form.address_postal_code ?? ''}
                  onChange={(e) => setForm({ ...form, address_postal_code: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 5. DATA ORANG TUA KANDUNG */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              5. Data Orang Tua Kandung &amp; Wali
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Ayah (KAPITAL)
                </label>
                <input
                  type="text"
                  value={form.father_name ?? ''}
                  onChange={(e) => setForm({ ...form, father_name: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIK Ayah</label>
                <input
                  type="text"
                  value={form.father_nik ?? ''}
                  onChange={(e) => setForm({ ...form, father_nik: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status Ayah</label>
                <input
                  type="text"
                  list="parent-status-options"
                  value={form.father_status ?? ''}
                  onChange={(e) => setForm({ ...form, father_status: e.target.value })}
                  placeholder="HIDUP / WAFAT / TIDAK TAHU"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <datalist id="parent-status-options">
                  <option value="HIDUP" />
                  <option value="WAFAT" />
                  <option value="TIDAK TAHU" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Lahir Ayah</label>
                <input
                  type="text"
                  value={form.father_birth_place ?? ''}
                  onChange={(e) => setForm({ ...form, father_birth_place: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir Ayah</label>
                <input
                  type="date"
                  value={form.father_birth_date ?? ''}
                  onChange={(e) => setForm({ ...form, father_birth_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pendidikan Ayah</label>
                <input
                  type="text"
                  value={form.father_education ?? ''}
                  onChange={(e) => setForm({ ...form, father_education: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pekerjaan Ayah</label>
                <input
                  type="text"
                  value={form.father_occupation ?? ''}
                  onChange={(e) => setForm({ ...form, father_occupation: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Penghasilan Ayah / No. HP</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Penghasilan"
                    value={form.father_income ?? ''}
                    onChange={(e) => setForm({ ...form, father_income: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="No. HP Ayah"
                    value={form.father_phone ?? ''}
                    onChange={(e) => setForm({ ...form, father_phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Ibu (KAPITAL)
                </label>
                <input
                  type="text"
                  value={form.mother_name ?? ''}
                  onChange={(e) => setForm({ ...form, mother_name: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIK Ibu</label>
                <input
                  type="text"
                  value={form.mother_nik ?? ''}
                  onChange={(e) => setForm({ ...form, mother_nik: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status Ibu</label>
                <input
                  type="text"
                  list="parent-status-options"
                  value={form.mother_status ?? ''}
                  onChange={(e) => setForm({ ...form, mother_status: e.target.value })}
                  placeholder="HIDUP / WAFAT / TIDAK TAHU"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Lahir Ibu</label>
                <input
                  type="text"
                  value={form.mother_birth_place ?? ''}
                  onChange={(e) => setForm({ ...form, mother_birth_place: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir Ibu</label>
                <input
                  type="date"
                  value={form.mother_birth_date ?? ''}
                  onChange={(e) => setForm({ ...form, mother_birth_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pendidikan Ibu</label>
                <input
                  type="text"
                  value={form.mother_education ?? ''}
                  onChange={(e) => setForm({ ...form, mother_education: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pekerjaan Ibu</label>
                <input
                  type="text"
                  value={form.mother_occupation ?? ''}
                  onChange={(e) => setForm({ ...form, mother_occupation: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Penghasilan Ibu / No. HP</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Penghasilan"
                    value={form.mother_income ?? ''}
                    onChange={(e) => setForm({ ...form, mother_income: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="No. HP Ibu"
                    value={form.mother_phone ?? ''}
                    onChange={(e) => setForm({ ...form, mother_phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Wali (Opsional, KAPITAL)
                </label>
                <input
                  type="text"
                  value={form.guardian_name ?? ''}
                  onChange={(e) => setForm({ ...form, guardian_name: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIK Wali</label>
                <input
                  type="text"
                  value={form.guardian_nik ?? ''}
                  onChange={(e) => setForm({ ...form, guardian_nik: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pendidikan & Pekerjaan Wali</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Pendidikan"
                    value={form.guardian_education ?? ''}
                    onChange={(e) => setForm({ ...form, guardian_education: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Pekerjaan"
                    value={form.guardian_occupation ?? ''}
                    onChange={(e) => setForm({ ...form, guardian_occupation: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 6. KONTAK */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-whi-primary border-b border-[#d5e8d8] pb-1.5 mb-3">
              6. Kontak
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor WhatsApp Aktif
                </label>
                <input
                  type="text"
                  value={form.guardian_wa ?? ''}
                  onChange={(e) => setForm({ ...form, guardian_wa: e.target.value })}
                  placeholder="+62 8... (boleh kosong)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email ?? ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="email@contoh.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end pb-2 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form.document_verified)}
                    onChange={(e) => setForm({ ...form, document_verified: e.target.checked })}
                    className="accent-whi-primary"
                  />
                  <span>Berkas Administrasi Terverifikasi</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary text-white text-sm font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Data Santri</span>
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

      {/* Pop-up Peringatan Perubahan Data Induk */}
      <EcoModal
        open={Boolean(pendingEditPayload)}
        onClose={() => setPendingEditPayload(null)}
        title="Peringatan Sinkronisasi Data Induk"
        subtitle={pendingEditPayload?.editingStudent.full_name}
        icon={<AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed">
            Anda mengubah data di aplikasi Rapor Digital, hal ini menyebabkan data santri tidak sesuai dengan data Induk. Setelah melakukan perubahan ini, tolong lakukan perubahan pada data induk.
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingEditPayload(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
            >
              Batalkan
            </button>
            <button
              type="button"
              onClick={handleConfirmPendingEdit}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs sm:text-sm font-semibold shadow-xs"
            >
              Baik
            </button>
          </div>
        </div>
      </EcoModal>

      {/* 2 Tab Santri: Santri Aktif & Santri Residu */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2">
        <button
          type="button"
          onClick={() => {
            setStudentTab('ACTIVE');
            setFilterResidu('ALL');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            studentTab === 'ACTIVE'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <span>Santri Aktif / Valid</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              studentTab === 'ACTIVE'
                ? 'bg-emerald-800/60 text-emerald-100'
                : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            {Math.max(0, scopedStudents.length - residuStats.allResiduIds.size)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStudentTab('RESIDU');
            setFilterResidu('ALL');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            studentTab === 'RESIDU'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Santri Residu</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              studentTab === 'RESIDU'
                ? 'bg-rose-800/60 text-rose-100'
                : 'bg-rose-100 text-rose-800'
            }`}
          >
            {residuStats.allResiduIds.size}
          </span>
        </button>
      </div>

      {/* Ringkasan Residu Data Santri (Hanya tampil pada tab Santri Residu) */}
      {studentTab === 'RESIDU' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setFilterResidu(filterResidu === 'RESIDU' ? 'ALL' : 'RESIDU')}
              className={`text-left rounded-2xl border p-4 transition-all ${
                filterResidu === 'RESIDU'
                  ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-200'
                  : 'bg-white border-rose-200/80 hover:border-rose-300'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Total Residu</p>
              <p className="text-2xl font-extrabold text-rose-800 mt-1">{residuStats.allResiduIds.size}</p>
              <p className="text-[11px] text-rose-600 mt-0.5">Santri bermasalah</p>
            </button>
            <button
              type="button"
              onClick={() => setFilterResidu(filterResidu === 'NIS_DUP' ? 'ALL' : 'NIS_DUP')}
              className={`text-left rounded-2xl border p-4 transition-all ${
                filterResidu === 'NIS_DUP'
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                  : 'bg-white border-amber-200/80 hover:border-amber-300'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">NIS Ganda</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">{residuStats.nisDuplicateIds.size}</p>
              <p className="text-[11px] text-amber-600 mt-0.5">1 siswa = 1 NIS unik</p>
            </button>
            <button
              type="button"
              onClick={() => setFilterResidu(filterResidu === 'INCOMPLETE' ? 'ALL' : 'INCOMPLETE')}
              className={`text-left rounded-2xl border p-4 transition-all ${
                filterResidu === 'INCOMPLETE'
                  ? 'bg-orange-50 border-orange-400 ring-2 ring-orange-200'
                  : 'bg-white border-orange-200/80 hover:border-orange-300'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-orange-700">Data Belum Lengkap</p>
              <p className="text-2xl font-extrabold text-orange-800 mt-1">{residuStats.incompleteDataIds.size}</p>
              <p className="text-[11px] text-orange-600 mt-0.5">Kolom wajib kosong</p>
            </button>
            <button
              type="button"
              onClick={() => setFilterResidu(filterResidu === 'INVALID_FORMAT' ? 'ALL' : 'INVALID_FORMAT')}
              className={`text-left rounded-2xl border p-4 transition-all ${
                filterResidu === 'INVALID_FORMAT'
                  ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200'
                  : 'bg-white border-purple-200/80 hover:border-purple-300'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Format Tidak Sesuai</p>
              <p className="text-2xl font-extrabold text-purple-800 mt-1">{residuStats.invalidFormatIds.size}</p>
              <p className="text-[11px] text-purple-600 mt-0.5">NIK / NIS / KK / NISN</p>
            </button>
          </div>

          <div className="rounded-xl bg-rose-50/70 border border-rose-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold inline-flex items-center gap-1 text-rose-800">
                <AlertTriangle className="w-3.5 h-3.5" />
                4 Pembatasan Sistem Bagi Santri RESIDU:
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-rose-200 font-semibold">1. Tidak Bisa Dimutasi</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-rose-200 font-semibold">2. Tidak Bisa Diluluskan</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-rose-200 font-semibold">3. Tidak Bisa Ikut Ujian</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-rose-200 font-semibold">4. Tidak Bisa Input &amp; Cetak E-Raport</span>
            </div>
            {filterResidu !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFilterResidu('ALL')}
                className="text-xs font-bold text-rose-700 underline"
              >
                Reset Filter Residu
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter & Tabel Santri */}
      <div className="bg-white rounded-2xl border border-emerald-100/90 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Nama Santri atau NIS 8 digit..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-whi-accent/40 focus:border-whi-primary"
            />
          </div>
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-accent/40"
          >
            <option value="ALL">Semua Kelas</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value as 'ALL' | Gender)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-accent/40"
          >
            <option value="ALL">Gender: Semua (L/P)</option>
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-accent/40"
          >
            <option value="AKTIF">Status: AKTIF</option>
            <option value="MUTASI">Status: MUTASI</option>
            <option value="LULUS">Status: LULUS</option>
            <option value="ALL">Semua Status</option>
          </select>
        </div>

        {isSuperAdmin && selectedInFilter.length > 0 && (
          <div className="rounded-2xl bg-gradient-to-r from-[#e8f4e8] via-[#f0f5f0] to-[#e4f7d3] border border-[#d5e8d8] p-3.5 flex flex-wrap items-center gap-3 shadow-xs animate-scale-in">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-whi-primary text-white text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {selectedInFilter.length} santri terpilih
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
                <select
                  value={bulkTargetClassId || visibleClasses[0]?.id || ''}
                  onChange={(e) => setBulkTargetClassId(e.target.value)}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {visibleClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas: {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkMoveClass}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-whi-dark text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Pindah Kelas</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value as ActiveStatus)}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="MUTASI">MUTASI</option>
                  <option value="LULUS">LULUS</option>
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkUpdateStatus}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-whi-dark text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Set Status</span>
                </button>
              </div>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkVerifyDocs(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verifikasi Berkas</span>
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
            <thead className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                {isSuperAdmin && (
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua santri"
                      className="w-4 h-4 rounded accent-whi-primary cursor-pointer"
                    />
                  </th>
                )}
                {(
                  [
                    { key: 'nis' as const, label: 'NIS' },
                    { key: 'full_name' as const, label: 'NAMA LENGKAP' },
                    { key: 'birth_info' as const, label: 'TEMPAT TANGGAL LAHIR' },
                    { key: 'gender' as const, label: 'L/P' },
                    { key: 'class_id' as const, label: 'KELAS DINIYAH' },
                    { key: 'validation_status' as const, label: 'STATUS DATA' },
                  ] as const
                ).map((col) => (
                  <th key={col.key} className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[#0f4624] transition-colors uppercase"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    </button>
                  </th>
                ))}
                <th className="py-3 px-3 text-right whitespace-nowrap">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 9 : 8} className="py-8 text-center text-slate-500">
                    Belum ada data santri yang cocok.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const isSelected = selectedIds.includes(s.id);
                  return (
                    <tr
                      key={s.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#e8f4e8]/80' : 'hover:bg-[#f6fbf6]'
                      }`}
                    >
                      {isSuperAdmin && (
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(s.id)}
                            aria-label={`Pilih ${s.full_name}`}
                            className="w-4 h-4 rounded accent-whi-primary cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 font-mono text-xs font-bold text-slate-700 whitespace-nowrap">
                        {s.nis}
                      </td>
                      <td className="py-3 px-3 font-bold text-[#0f2617] whitespace-nowrap">
                        {s.full_name}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatBirthInfo(s.birth_place, s.birth_date)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-bold ${
                            s.gender === 'L'
                              ? 'bg-blue-50 text-blue-600 border border-blue-200/70'
                              : 'bg-pink-50 text-pink-600 border border-pink-200/70'
                          }`}
                        >
                          {s.gender}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#0f2617] text-white text-[11px] font-bold tracking-wide">
                          {classMap.get(s.class_id) ?? s.class_id}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {(() => {
                          const reasons = residuStats.reasonsByStudentId.get(s.id) ?? [];
                          const isResiduRow = reasons.length > 0;
                          return (
                            <div className="space-y-1">
                              <ValidationBadge status={isResiduRow ? 'RESIDU' : 'VALID'} />
                              {isResiduRow && (
                                <div className="flex flex-wrap gap-1 max-w-[220px]">
                                  {reasons.map((r) => (
                                    <span
                                      key={r}
                                      className="inline-block px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-700"
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {residuStats.allResiduIds.has(s.id) && (
                            <button
                              type="button"
                              onClick={() => setResiduRequestStudent(s)}
                              title="Minta Perbaiki Data Residu"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold transition-colors mr-1"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Minta Perbaiki</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewingStudent(s)}
                            title="Lihat Detail Santri"
                            className="p-1.5 rounded-lg text-[#1b7e3c] hover:bg-[#e8f4e8] transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isSuperAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                title="Edit Data Santri"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openMoveModal(s)}
                                title="Pindah Kelas (Sesuai Gender)"
                                className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 transition-colors"
                              >
                                <ArrowRightLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                title="Hapus Santri"
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pop-up Lihat Detail Santri */}
      <EcoModal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title={viewingStudent ? `Detail Santri — ${viewingStudent.full_name}` : ''}
        subtitle={
          viewingStudent
            ? `NIS: ${viewingStudent.nis} • ${classMap.get(viewingStudent.class_id) ?? ''} • ${viewingStudent.gender === 'L' ? 'Putra' : 'Putri'}`
            : undefined
        }
        icon={<Eye className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-3xl"
      >
        {viewingStudent && (
          <div className="space-y-4 text-xs">
            {/* 1. IDENTITAS SANTRI */}
            <div className="bg-[#f6fbf6] border border-[#d5e8d8] rounded-xl p-4 space-y-2">
              <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#d5e8d8] pb-1">
                1. Identitas Santri
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">NIS (Nomor Induk Santri)</span><strong className="font-mono text-[#0f4624]">{viewingStudent.nis}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Nama Lengkap</span><strong>{viewingStudent.full_name}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Tempat Lahir</span><strong>{viewingStudent.birth_place || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Tanggal Lahir</span><strong>{formatBirthInfo(null, viewingStudent.birth_date)}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Jenis Kelamin</span><strong>{viewingStudent.gender === 'L' ? 'LAKI-LAKI' : 'PEREMPUAN'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Anak Ke / Jumlah Saudara</span><strong>{viewingStudent.child_order ? `Anak ke-${viewingStudent.child_order} dari ${viewingStudent.siblings_count ?? '-'} bersaudara` : '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">NIK</span><strong className="font-mono">{viewingStudent.nik || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">No. Kartu Keluarga (KK)</span><strong className="font-mono">{viewingStudent.kk_number || '—'}</strong></div>
              </div>
            </div>

            {/* 2. KEPESANTRENAN & 3. KELEMBAGAAN FORMAL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#f6fbf6] border border-[#d5e8d8] rounded-xl p-4 space-y-1.5">
                <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#d5e8d8] pb-1">
                  2. Kepesantrenan
                </p>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Tgl Masuk / Registrasi</span><strong>{formatBirthInfo(null, viewingStudent.entry_date)}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Kelas Diniyah</span><strong>{classMap.get(viewingStudent.class_id) ?? viewingStudent.class_id}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Asrama Kesantrian</span><strong>{viewingStudent.asrama || '—'}</strong></div>
              </div>
              <div className="bg-[#f6fbf6] border border-[#d5e8d8] rounded-xl p-4 space-y-1.5">
                <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#d5e8d8] pb-1">
                  3. Kelembagaan Formal
                </p>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Asal Sekolah</span><strong>{viewingStudent.previous_school || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">NPSN Asal</span><strong className="font-mono">{viewingStudent.previous_school_npsn || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Alamat Sekolah Asal</span><strong>{viewingStudent.previous_school_address || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">NISN</span><strong className="font-mono">{viewingStudent.nisn || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Jenjang / Kelas Formal</span><strong>{`${viewingStudent.formal_education_level ?? '—'} / ${viewingStudent.formal_class ?? '—'}`}</strong></div>
              </div>
            </div>

            {/* 4. ALAMAT LENGKAP */}
            <div className="bg-[#f6fbf6] border border-[#d5e8d8] rounded-xl p-4 space-y-1.5">
              <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#d5e8d8] pb-1">
                4. Alamat Lengkap
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Alamat Rumah</span><strong>{viewingStudent.address_street || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">RT / RW</span><strong>{`RT ${viewingStudent.address_rt ?? '-'} / RW ${viewingStudent.address_rw ?? '-'}`}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Desa / Kelurahan</span><strong>{viewingStudent.address_village || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Kecamatan</span><strong>{viewingStudent.address_district || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Kabupaten / Kota</span><strong>{viewingStudent.address_city || '—'}</strong></div>
                <div className="flex justify-between gap-2"><span className="text-[#4d6a55]">Provinsi / Kode Pos</span><strong>{`${viewingStudent.address_province ?? '—'} (${viewingStudent.address_postal_code ?? '-'})`}</strong></div>
              </div>
            </div>

            {/* 5. DATA ORANG TUA KANDUNG */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white border border-[#d5e8d8] rounded-xl p-4 space-y-1">
                <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#e8f4e8] pb-1">
                  5a. Identitas Ayah Kandung
                </p>
                <p>Nama: <strong>{viewingStudent.father_name || '—'}</strong></p>
                <p className="text-[#4d6a55]">NIK: <strong className="font-mono text-[#171d1a]">{viewingStudent.father_nik || '—'}</strong></p>
                <p className="text-[#4d6a55]">Status: <strong className="text-[#171d1a]">{viewingStudent.father_status || '—'}</strong></p>
                <p className="text-[#4d6a55]">No. HP: <strong className="text-[#171d1a]">{viewingStudent.father_phone || '—'}</strong></p>
                <p className="text-[#4d6a55]">TTL: <strong className="text-[#171d1a]">{formatBirthInfo(viewingStudent.father_birth_place, viewingStudent.father_birth_date)}</strong></p>
                <p className="text-[#4d6a55]">Pendidikan / Pekerjaan: <strong className="text-[#171d1a]">{`${viewingStudent.father_education ?? '—'} / ${viewingStudent.father_occupation ?? '—'}`}</strong></p>
                <p className="text-[#4d6a55]">Penghasilan: <strong className="text-[#171d1a]">{viewingStudent.father_income || '—'}</strong></p>
              </div>
              <div className="bg-white border border-[#d5e8d8] rounded-xl p-4 space-y-1">
                <p className="font-bold text-[#0f4624] uppercase tracking-wider border-b border-[#e8f4e8] pb-1">
                  5b. Identitas Ibu Kandung
                </p>
                <p>Nama: <strong>{viewingStudent.mother_name || '—'}</strong></p>
                <p className="text-[#4d6a55]">NIK: <strong className="font-mono text-[#171d1a]">{viewingStudent.mother_nik || '—'}</strong></p>
                <p className="text-[#4d6a55]">Status: <strong className="text-[#171d1a]">{viewingStudent.mother_status || '—'}</strong></p>
                <p className="text-[#4d6a55]">No. HP: <strong className="text-[#171d1a]">{viewingStudent.mother_phone || '—'}</strong></p>
                <p className="text-[#4d6a55]">TTL: <strong className="text-[#171d1a]">{formatBirthInfo(viewingStudent.mother_birth_place, viewingStudent.mother_birth_date)}</strong></p>
                <p className="text-[#4d6a55]">Pendidikan / Pekerjaan: <strong className="text-[#171d1a]">{`${viewingStudent.mother_education ?? '—'} / ${viewingStudent.mother_occupation ?? '—'}`}</strong></p>
                <p className="text-[#4d6a55]">Penghasilan: <strong className="text-[#171d1a]">{viewingStudent.mother_income || '—'}</strong></p>
              </div>
            </div>

            {/* 6. KONTAK */}
            <div className="bg-[#f6fbf6] border border-[#d5e8d8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[#0f4624] uppercase tracking-wider">6. Kontak &amp; Wali</p>
                <p className="text-[#4d6a55] mt-0.5">
                  Wali: <strong className="text-[#171d1a]">{viewingStudent.guardian_name || '—'}</strong> • Email: <strong className="text-[#171d1a]">{viewingStudent.email || '—'}</strong>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#4d6a55]">Nomor WhatsApp Aktif</p>
                <p className="font-mono font-bold text-sm text-[#1b7e3c]">{viewingStudent.guardian_wa || '—'}</p>
              </div>
            </div>
          </div>
        )}
      </EcoModal>

      {/* Pop-up Pindah Kelas (Sesuai Gender Santri) */}
      <EcoModal
        open={Boolean(movingStudent)}
        onClose={() => setMovingStudent(null)}
        title={movingStudent ? `Pindah Kelas — ${movingStudent.full_name}` : ''}
        subtitle={
          movingStudent
            ? `Kelas saat ini: ${classMap.get(movingStudent.class_id) ?? ''} • Jenis Kelamin: ${movingStudent.gender === 'L' ? 'Laki-laki (Putra)' : 'Perempuan (Putri)'}`
            : undefined
        }
        icon={<ArrowRightLeft className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-lg"
      >
        {movingStudent && (
          <div className="space-y-4">
            <p className="text-xs text-[#4d6a55]">
              Menampilkan kelas tujuan yang sesuai dengan gender santri ({movingStudent.gender === 'L' ? 'PUTRA SAJA / PUTRA & PUTRI' : 'PUTRI SAJA / PUTRA & PUTRI'}):
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {getEligibleClassesForStudent(movingStudent).map((cls) => {
                const selected = moveTargetClassId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setMoveTargetClassId(cls.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all ${
                      selected
                        ? 'bg-[#e8f4e8] border-[#1b7e3c] ring-2 ring-[#84d325]/35'
                        : 'bg-white border-[#d5e8d8] hover:bg-[#f6fbf6]'
                    }`}
                  >
                    <span className="font-bold text-sm text-[#0f2617]">{cls.name}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        cls.gender_category === 'PUTRA'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : cls.gender_category === 'PUTRI'
                            ? 'bg-pink-50 text-pink-700 border border-pink-200'
                            : 'bg-teal-50 text-teal-700 border border-teal-200'
                      }`}
                    >
                      {cls.gender_category === 'PUTRA'
                        ? 'PUTRA SAJA'
                        : cls.gender_category === 'PUTRI'
                          ? 'PUTRI SAJA'
                          : 'PUTRA & PUTRI'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#e8f4e8]">
              <button
                type="button"
                onClick={() => setMovingStudent(null)}
                className="px-4 py-2 rounded-xl border border-[#d5e8d8] text-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={moveBusy || !moveTargetClassId}
                onClick={handleConfirmMoveStudent}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
              >
                {moveBusy ? 'Memindahkan...' : 'Pindahkan Santri'}
              </button>
            </div>
          </div>
        )}
      </EcoModal>

      {/* Pop-up Minta Perbaiki Data Residu */}
      <EcoModal
        open={Boolean(residuRequestStudent)}
        onClose={() => setResiduRequestStudent(null)}
        title="Minta Perbaiki Data Residu"
        subtitle={
          residuRequestStudent
            ? `${residuRequestStudent.full_name} (${residuRequestStudent.nis})`
            : undefined
        }
        icon={<AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />}
        maxWidthClass="max-w-lg"
      >
        {residuRequestStudent && (() => {
          const reasons = residuStats.reasonsByStudentId.get(residuRequestStudent.id) ?? [];
          const className = classMap.get(residuRequestStudent.class_id) ?? residuRequestStudent.class_id;
          const waMsg = `Assalamu'alaikum, mohon bantuannya untuk melengkapi/memperbaiki data santri atas nama *${residuRequestStudent.full_name}* (NIS: ${residuRequestStudent.nis}, Kelas: ${className}) dengan catatan residu berikut:\n- ${reasons.join('\n- ')}\n\nCatatan: Jika orang tua/wali sudah wafat atau tidak diketahui, dapat diisi *WAFAT* / *TIDAK TAHU*. Terima kasih.`;
          const waliWaUrl = residuRequestStudent.guardian_wa
            ? buildWhatsappUrl(residuRequestStudent.guardian_wa, waMsg)
            : '';
          const sekretariatWaUrl = buildWhatsappUrl(
            appSettings?.secretariat_wa?.trim() || '085854772280',
            waMsg
          );

          return (
            <div className="space-y-4">
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-2">
                <p className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                  Keterangan Residu yang Perlu Diperbaiki:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {reasons.map((r) => (
                    <span
                      key={r}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700"
                    >
                      • {r}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 whitespace-pre-line">
                {waMsg}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = residuRequestStudent;
                    setResiduRequestStudent(null);
                    openEdit(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Langsung</span>
                </button>
                <a
                  href={sekretariatWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Kirim ke Sekretariat</span>
                </a>
                {waliWaUrl && (
                  <a
                    href={waliWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold shadow-xs"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Kirim WA ke Wali Santri</span>
                  </a>
                )}
              </div>
            </div>
          );
        })()}
      </EcoModal>

      <BulkDeleteProgressModal
        open={deleteProgress.open}
        title="Menghapus Data Santri..."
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
