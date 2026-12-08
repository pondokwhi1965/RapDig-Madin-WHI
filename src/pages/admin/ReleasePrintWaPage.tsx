import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { EcoModal } from '../../components/shared/EcoModal';
import { getReportStatusVisual } from '../../utils/reportStatusVisuals';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { dataRepository } from '../../repositories';
import {
  PrintPreviewModal,
  type PrintPackageMode,
} from '../../components/print/PrintPreviewModal';
import type { ReportStatusMaster, Student, StudentReportRecord } from '../../types';
import {
  buildReportDeepLink,
  buildReportWhatsappMessage,
  buildWhatsappUrl,
  DEFAULT_WA_MESSAGE_TEMPLATE,
} from '../../utils/whatsappHelper';
import { classifyStudentsResidu } from '../../utils/validators';
import { SortableHeader } from '../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';

type ReleaseTab = 'status' | 'whatsapp' | 'print';

export const ReleasePrintWaPage: React.FC = () => {
  const { role, canAccessClass } = useAuth();
  const {
    institution,
    activePeriod,
    periods,
    classes,
    students,
    subjects,
    subjectGrades,
    reportRecords,
    reportStatusMasters,
    layoutSettings,
    appSettings,
    qrSigners,
    kopDataUrl,
    logoDataUrl,
    footerDataUrl,
    refresh,
  } = useAppData();

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const visibleClasses = useMemo(
    () => classes.filter((c) => c.is_active && canAccessClass(c.id)),
    [classes, canAccessClass]
  );

  const [activeTab, setActiveTab] = useState<ReleaseTab>('status');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [statusStudentSearch, setStatusStudentSearch] = useState('');
  const [printStudentSearch, setPrintStudentSearch] = useState('');
  const [copiedStudentId, setCopiedStudentId] = useState<string | null>(null);
  const [bulkStatusCode, setBulkStatusCode] = useState('TERBIT');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Master status CRUD state
  const [showStatusForm, setShowStatusForm] = useState(false);
  const [confirmAllClassesOpen, setConfirmAllClassesOpen] = useState(false);
  const [statusDeleteTarget, setStatusDeleteTarget] = useState<ReportStatusMaster | null>(null);
  const [editingStatus, setEditingStatus] = useState<ReportStatusMaster | null>(null);
  const [statusCode, setStatusCode] = useState('');
  const [statusTitle, setStatusTitle] = useState('');
  const [statusBody, setStatusBody] = useState('');
  const [statusAction, setStatusAction] = useState('');
  const [statusSort, setStatusSort] = useState(1);
  const [statusActive, setStatusActive] = useState(true);

  // WA state
  const [waTemplate, setWaTemplate] = useState(DEFAULT_WA_MESSAGE_TEMPLATE);
  const [waTemplateDraft, setWaTemplateDraft] = useState(DEFAULT_WA_MESSAGE_TEMPLATE);
  const [waTemplateModalOpen, setWaTemplateModalOpen] = useState(false);
  const [savingWaTemplate, setSavingWaTemplate] = useState(false);
  const [queueIndex, setQueueIndex] = useState<number | null>(null);

  useEffect(() => {
    setWaTemplate(appSettings?.wa_message_template?.trim() || DEFAULT_WA_MESSAGE_TEMPLATE);
  }, [appSettings?.wa_message_template]);

  // Print state
  const [printPackageMode, setPrintPackageMode] = useState<PrintPackageMode>('FULL_BOOK');
  const [cumulativeFromS1, setCumulativeFromS1] = useState(true);
  const [selectedPrintStudentIds, setSelectedPrintStudentIds] = useState<string[]>([]);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  useEffect(() => {
    if (visibleClasses.length > 0 && !visibleClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(visibleClasses[0].id);
    }
  }, [visibleClasses, selectedClassId]);

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.class_id === selectedClassId && s.active_status === 'AKTIF')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, selectedClassId]
  );

  const residuIds = useMemo(() => classifyStudentsResidu(students).allResiduIds, [students]);

  useEffect(() => {
    setSelectedPrintStudentIds(activeStudents.filter((s) => !residuIds.has(s.id)).map((s) => s.id));
    setQueueIndex(null);
  }, [selectedClassId, activeStudents, residuIds]);

  const currentClass = classes.find((c) => c.id === selectedClassId) ?? null;
  const {
    sortKey: statusSortKey,
    sortDir: statusSortDir,
    toggleSort: toggleStatusSort,
  } = useTableSort<'nis' | 'full_name' | 'gender' | 'status'>('full_name', 'asc');
  const {
    sortKey: waSortKey,
    sortDir: waSortDir,
    toggleSort: toggleWaSort,
  } = useTableSort<'nis' | 'full_name' | 'gender' | 'guardian_wa' | 'status' | 'wa_sent_at'>('full_name', 'asc');
  const {
    sortKey: printSortKey,
    sortDir: printSortDir,
    toggleSort: togglePrintSort,
  } = useTableSort<'nis' | 'full_name' | 'gender'>('full_name', 'asc');
  const activeStatuses = reportStatusMasters.filter((s) => s.is_active);
  const statusMap = new Map(reportStatusMasters.map((s) => [s.code, s]));

  const getRecordForStudent = (studentId: string): StudentReportRecord | undefined =>
    reportRecords.find(
      (r) => r.period_id === activePeriod?.id && r.student_id === studentId
    );

  const buildRecordPayload = (
    student: Student,
    existing: StudentReportRecord | undefined,
    patch: Partial<StudentReportRecord>
  ): Partial<StudentReportRecord> => ({
    period_id: activePeriod!.id,
    class_id: student.class_id,
    student_id: student.id,
    target_kitab_status: existing?.target_kitab_status ?? null,
    target_kitab_note: existing?.target_kitab_note ?? null,
    target_hafalan_progress: existing?.target_hafalan_progress ?? null,
    target_hafalan_note: existing?.target_hafalan_note ?? null,
    target_security_has_violation: existing?.target_security_has_violation ?? false,
    target_security_resolved: existing?.target_security_resolved ?? true,
    target_security_note: existing?.target_security_note ?? null,
    target_attendance_sakit: existing?.target_attendance_sakit ?? 0,
    target_attendance_izin: existing?.target_attendance_izin ?? 0,
    target_attendance_alpa: existing?.target_attendance_alpa ?? 0,
    target_discipline_note: existing?.target_discipline_note ?? null,
    homeroom_note: existing?.homeroom_note ?? null,
    homeroom_note_color: existing?.homeroom_note_color ?? null,
    homeroom_note_bold: existing?.homeroom_note_bold ?? false,
    homeroom_note_italic: existing?.homeroom_note_italic ?? false,
    promotion_decision: existing?.promotion_decision ?? null,
    is_validated: existing?.is_validated ?? false,
    exam_card_taken: existing?.exam_card_taken ?? false,
    exam_card_number: existing?.exam_card_number ?? null,
    release_status_code: existing?.release_status_code ?? 'TERBIT',
    wa_sent_at: existing?.wa_sent_at ?? null,
    ...patch,
  });

  const applyBulkStatusToStudents = async (
    targetStudents: Student[],
    scopeLabel: string
  ) => {
    if (!activePeriod || targetStudents.length === 0) return;
    const isTargetPublished = statusMap.get(bulkStatusCode)?.is_published ?? bulkStatusCode === 'TERBIT';
    const eligibleStudents = isTargetPublished
      ? targetStudents.filter((st) => !residuIds.has(st.id))
      : targetStudents;
    const skippedCount = targetStudents.length - eligibleStudents.length;

    if (eligibleStudents.length === 0) {
      setError(
        `Seluruh santri pada ${scopeLabel} berstatus RESIDU sehingga rapor tidak dapat diterbitkan. Lengkapi data identitas santri terlebih dahulu.`
      );
      return;
    }

    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payloads = eligibleStudents.map((st) => {
        const existingRec =
          reportRecords.find(
            (r) => r.period_id === activePeriod.id && r.student_id === st.id
          ) ?? undefined;
        return buildRecordPayload(st, existingRec, {
          release_status_code: bulkStatusCode,
        });
      });
      await dataRepository.batchUpsert(
        'student_report_records',
        payloads,
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await dataRepository.logActivity(
        'RELEASE_STATUS',
        `Menerapkan status "${bulkStatusCode}" massal untuk ${eligibleStudents.length} santri (${scopeLabel}).`
      );
      setFeedback(
        `Status "${statusMap.get(bulkStatusCode)?.title ?? bulkStatusCode}" berhasil diterapkan ke ${eligibleStudents.length} santri (${scopeLabel}).${
          skippedCount > 0
            ? ` (${skippedCount} santri RESIDU dilewati karena belum boleh tayang/cetak rapor).`
            : ''
        }`
      );
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleApplyBulkStatus = async () => {
    if (!selectedClassId) return;
    await applyBulkStatusToStudents(activeStudents, `kelas ${currentClass?.name ?? ''}`);
  };

  const handleApplyBulkStatusAllClasses = () => {
    if (!isSuperAdmin || !activePeriod || visibleClasses.length === 0) return;
    const visibleClassIds = new Set(visibleClasses.map((c) => c.id));
    const allVisibleActiveStudents = students.filter(
      (s) => s.active_status === 'AKTIF' && visibleClassIds.has(s.class_id)
    );
    if (allVisibleActiveStudents.length === 0) return;
    setConfirmAllClassesOpen(true);
  };

  const handleConfirmApplyBulkStatusAllClasses = async () => {
    if (!isSuperAdmin || !activePeriod || visibleClasses.length === 0) return;
    const visibleClassIds = new Set(visibleClasses.map((c) => c.id));
    const allVisibleActiveStudents = students.filter(
      (s) => s.active_status === 'AKTIF' && visibleClassIds.has(s.class_id)
    );
    setConfirmAllClassesOpen(false);
    if (allVisibleActiveStudents.length === 0) return;

    await applyBulkStatusToStudents(
      allVisibleActiveStudents,
      `semua ${visibleClasses.length} kelas`
    );
  };

  const handleIndividualStatusChange = async (student: Student, nextCode: string) => {
    if (!activePeriod) return;
    const isTargetPublished = statusMap.get(nextCode)?.is_published ?? nextCode === 'TERBIT';
    if (isTargetPublished && residuIds.has(student.id)) {
      setError(
        `Santri ${student.full_name} berstatus RESIDU sehingga rapor tidak dapat diterbitkan atau dicetak. Lengkapi data santri terlebih dahulu.`
      );
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = buildRecordPayload(student, getRecordForStudent(student.id), {
        release_status_code: nextCode,
      });
      await dataRepository.batchUpsert(
        'student_report_records',
        [payload],
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await dataRepository.logActivity(
        'RELEASE_STATUS',
        `Mengubah status rapor ${student.full_name} (${student.nis}) menjadi "${nextCode}".`
      );
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePortalLedger = async () => {
    if (!layoutSettings) return;
    const next = !layoutSettings.show_class_ledger_in_portal;
    await dataRepository.update('layout_settings', layoutSettings.id, {
      show_class_ledger_in_portal: next,
    });
    await dataRepository.logActivity(
      'UPDATE_LAYOUT',
      `${next ? 'Mengaktifkan' : 'Menonaktifkan'} tombol Lihat Leger Satu Kelas di Portal Wali Santri.`
    );
    await refresh();
  };

  const handleTogglePortalDisplay = async (
    field: 'show_cover_in_portal' | 'show_identity_in_portal' | 'show_transcript_in_portal',
    label: string,
    defaultVal: boolean
  ) => {
    if (!layoutSettings) return;
    const current = layoutSettings[field] ?? defaultVal;
    const next = !current;
    await dataRepository.update('layout_settings', layoutSettings.id, {
      [field]: next,
    });
    await dataRepository.logActivity(
      'UPDATE_LAYOUT',
      `${next ? 'Menampilkan' : 'Menyembunyikan'} ${label} saat status rapor TERBIT.`
    );
    await refresh();
  };

  // Master Status CRUD handlers
  const openNewStatus = () => {
    setEditingStatus(null);
    setStatusCode('');
    setStatusTitle('');
    setStatusBody('');
    setStatusAction('');
    setStatusSort(reportStatusMasters.length + 1);
    setStatusActive(true);
    setError(null);
    setShowStatusForm(true);
  };

  const openEditStatus = (st: ReportStatusMaster) => {
    setEditingStatus(st);
    setStatusCode(st.code);
    setStatusTitle(st.title);
    setStatusBody(st.message_body);
    setStatusAction(st.action_instruction ?? '');
    setStatusSort(st.sort_order);
    setStatusActive(st.is_active);
    setError(null);
    setShowStatusForm(true);
  };

  const handleSaveStatusMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCode = statusCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]+/g, '_');

    if (!cleanCode || !statusTitle.trim() || !statusBody.trim()) {
      setError('Kode, Judul, dan Penjelasan Status wajib diisi.');
      return;
    }

    try {
      if (editingStatus) {
        await dataRepository.update('report_status_masters', editingStatus.id, {
          title: statusTitle.trim(),
          message_body: statusBody.trim(),
          action_instruction: statusAction.trim() || null,
          sort_order: statusSort,
          is_active: editingStatus.code === 'TERBIT' ? true : statusActive,
        });
        await dataRepository.logActivity(
          'UPDATE_STATUS_MASTER',
          `Memperbarui master status rapor "${editingStatus.code}".`
        );
      } else {
        await dataRepository.create('report_status_masters', {
          id: cleanCode,
          code: cleanCode,
          title: statusTitle.trim(),
          message_body: statusBody.trim(),
          action_instruction: statusAction.trim() || null,
          is_published: false,
          sort_order: statusSort,
          is_active: statusActive,
        });
        await dataRepository.logActivity(
          'CREATE_STATUS_MASTER',
          `Menambah master status rapor "${cleanCode}".`
        );
      }
      setShowStatusForm(false);
      setFeedback('Master Status Rapor berhasil disimpan.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan master status.');
    }
  };

  const handleConfirmDeleteStatusMaster = async () => {
    if (!isSuperAdmin || !statusDeleteTarget) return;
    if (statusDeleteTarget.code === 'TERBIT') {
      setError('Status bawaan TERBIT tidak dapat dihapus.');
      setStatusDeleteTarget(null);
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await dataRepository.delete('report_status_masters', statusDeleteTarget.id);
      await dataRepository.logActivity(
        'DELETE_STATUS_MASTER',
        `Menghapus master status rapor "${statusDeleteTarget.code}" (${statusDeleteTarget.title}).`
      );
      if (bulkStatusCode === statusDeleteTarget.code) {
        setBulkStatusCode('TERBIT');
      }
      setFeedback(`Master status "${statusDeleteTarget.title}" berhasil dihapus.`);
      setStatusDeleteTarget(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus master status.');
    } finally {
      setSaving(false);
    }
  };

  const openWaTemplateModal = () => {
    setWaTemplateDraft(waTemplate);
    setWaTemplateModalOpen(true);
  };

  const handleSaveWaTemplate = async () => {
    setSavingWaTemplate(true);
    setError(null);
    setFeedback(null);
    try {
      const cleaned = waTemplateDraft.trim() || DEFAULT_WA_MESSAGE_TEMPLATE;
      if (appSettings?.id) {
        await dataRepository.update('app_settings', appSettings.id, {
          wa_message_template: cleaned,
        });
      }
      setWaTemplate(cleaned);
      setWaTemplateModalOpen(false);
      await dataRepository.logActivity(
        'UPDATE_WA_TEMPLATE',
        'Memperbarui template teks pesan WhatsApp untuk wali santri.'
      );
      await refresh();
      setFeedback('Template pesan WhatsApp wali santri berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan template WA.');
    } finally {
      setSavingWaTemplate(false);
    }
  };

  // WA Helpers
  const waReadyStudents = useMemo(
    () => activeStudents.filter((s) => Boolean(s.guardian_wa)),
    [activeStudents]
  );

  const handleSendWaToStudent = async (student: Student) => {
    if (!student.guardian_wa || !activePeriod) return;
    const rec = getRecordForStudent(student.id);
    const code = rec?.release_status_code ?? 'TERBIT';
    const stMaster = statusMap.get(code) ?? null;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const deepLink = buildReportDeepLink(origin, student.class_id, student.nis);
    const msg = buildReportWhatsappMessage({
      student,
      className: currentClass?.name ?? '',
      period: activePeriod,
      statusMaster: stMaster,
      schoolName: institution?.school_name ?? 'Madin PP. Wahyu Hidayatul Islam',
      deepLink,
      customTemplate: waTemplate,
    });
    const url = buildWhatsappUrl(student.guardian_wa, msg);
    window.open(url, '_blank', 'noopener,noreferrer');

    const payload = buildRecordPayload(student, rec, {
      wa_sent_at: new Date().toISOString(),
    });
    await dataRepository.batchUpsert(
      'student_report_records',
      [payload],
      (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
    );
    await dataRepository.logActivity(
      'SEND_WA',
      `Mengirim WA link Rapdig ke wali santri ${student.full_name} (${student.guardian_wa}).`
    );
    await refresh();
  };

  const handleCopyReportLink = async (st: Student) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const deepLink = buildReportDeepLink(origin, st.class_id, st.nis);
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopiedStudentId(st.id);
      window.setTimeout(() => {
        setCopiedStudentId((prev) => (prev === st.id ? null : prev));
      }, 2000);
    } catch {
      setError('Gagal menyalin tautan rapor ke clipboard.');
    }
  };

  // Periods to print (sorted from Semester 1 ascending)
  const periodsToPrint = useMemo(() => {
    if (!activePeriod) return [];
    if (!cumulativeFromS1) return [activePeriod];
    const sameYear = periods
      .filter((p) => p.academic_year === activePeriod.academic_year)
      .sort((a, b) => Number(a.semester) - Number(b.semester));
    // Jika semester aktif adalah 1, cukup semester 1; jika semester 2, tampilkan Semester 1 lalu Semester 2
    const filtered = sameYear.filter(
      (p) => Number(p.semester) <= Number(activePeriod.semester)
    );
    return filtered.length > 0 ? filtered : [activePeriod];
  }, [periods, activePeriod, cumulativeFromS1]);

  const studentsToPrint = activeStudents.filter((s) =>
    selectedPrintStudentIds.includes(s.id)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Printer className="w-6 h-6 text-whi-primary" />
            <span>Rilis Status, Kirim WA & Cetak Paket Rapdig</span>
          </h1>
          <p className="text-sm text-slate-500">
            Kelola status tayang di portal, kirim deep link WhatsApp ke wali santri, dan cetak/unduh PDF paket.
          </p>
        </div>

        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
        >
          {visibleClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm no-print">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm no-print">
          {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('status')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'status'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>1. Status Tayang Rapor</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('whatsapp')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'whatsapp'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
          <span>2. Kirim WA Link Rapor</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('print')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'print'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>3. Pusat Cetak & PDF Paket</span>
        </button>
      </div>

      {/* TAB 1: STATUS TAYANG RAPOR */}
      {activeTab === 'status' && (
        <div className="space-y-6 no-print">
          {/* Penerapan Massal & Pengaturan Portal */}
          <div className="bg-white rounded-xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 shrink-0">
                  Terapkan Massal ({currentClass?.name ?? '-'}):
                </span>
                <select
                  value={bulkStatusCode}
                  onChange={(e) => setBulkStatusCode(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium min-w-[210px] max-w-xs"
                >
                  {activeStatuses.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.title} ({st.code})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={saving || activeStudents.length === 0}
                  onClick={handleApplyBulkStatus}
                  className="px-3.5 py-1.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold disabled:opacity-50 shrink-0"
                >
                  Terapkan ke Kelas Ini
                </button>
                {isSuperAdmin && visibleClasses.length > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleApplyBulkStatusAllClasses}
                    className="px-3.5 py-1.5 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-300 text-xs sm:text-sm font-semibold disabled:opacity-50 shrink-0"
                    title={`Terapkan ke seluruh santri aktif di ${visibleClasses.length} kelas`}
                  >
                    Set Tayang Semua Kelas ({visibleClasses.length})
                  </button>
                )}
              </div>

              {/* Cari nama / NIS santri manual */}
              <div className="relative w-full lg:w-72 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={statusStudentSearch}
                  onChange={(e) => setStatusStudentSearch(e.target.value)}
                  placeholder="Cari nama atau NIS santri..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-8 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-whi-primary"
                />
                {statusStudentSearch && (
                  <button
                    type="button"
                    onClick={() => setStatusStudentSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Bersihkan pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {isSuperAdmin && (
              <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold text-[#0f4624] mr-1">
                  Tampilkan di Portal saat TERBIT:
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={layoutSettings?.show_cover_in_portal ?? false}
                    onChange={() =>
                      handleTogglePortalDisplay('show_cover_in_portal', 'Cover Rapor', false)
                    }
                    className="accent-whi-primary"
                  />
                  <span>Cover Rapor</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={layoutSettings?.show_identity_in_portal ?? false}
                    onChange={() =>
                      handleTogglePortalDisplay('show_identity_in_portal', 'Identitas Santri', false)
                    }
                    className="accent-whi-primary"
                  />
                  <span>Identitas Santri</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={layoutSettings?.show_transcript_in_portal ?? true}
                    onChange={() =>
                      handleTogglePortalDisplay('show_transcript_in_portal', 'Transkrip Nilai', true)
                    }
                    className="accent-whi-primary"
                  />
                  <span>Transkrip Nilai</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={layoutSettings?.show_class_ledger_in_portal ?? true}
                    onChange={handleTogglePortalLedger}
                    className="accent-whi-primary"
                  />
                  <span>Tombol Leger Kelas</span>
                </label>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="NIS"
                        active={statusSortKey === 'nis'}
                        dir={statusSortDir}
                        onClick={() => toggleStatusSort('nis')}
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Nama Santri"
                        active={statusSortKey === 'full_name'}
                        dir={statusSortDir}
                        onClick={() => toggleStatusSort('full_name')}
                      />
                    </th>
                    <th className="py-2.5 px-3 text-center w-16">
                      <SortableHeader
                        label="L/P"
                        active={statusSortKey === 'gender'}
                        dir={statusSortDir}
                        onClick={() => toggleStatusSort('gender')}
                        className="mx-auto"
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Status Tayang saat Ini"
                        active={statusSortKey === 'status'}
                        dir={statusSortDir}
                        onClick={() => toggleStatusSort('status')}
                      />
                    </th>
                    <th className="py-2.5 px-3">Ubah Pengecualian Individu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const q = statusStudentSearch.trim().toLowerCase();
                    const filteredStatusStudents = q
                      ? activeStudents.filter(
                          (s) =>
                            s.full_name.toLowerCase().includes(q) ||
                            s.nis.toLowerCase().includes(q)
                        )
                      : activeStudents;
                    const sortedStatusStudents = sortRowsBy(
                      filteredStatusStudents,
                      statusSortDir,
                      (st) => {
                        if (statusSortKey === 'nis') return st.nis;
                        if (statusSortKey === 'gender') return st.gender;
                        if (statusSortKey === 'status') {
                          const rec = getRecordForStudent(st.id);
                          const code = rec?.release_status_code ?? 'TERBIT';
                          return statusMap.get(code)?.title ?? code;
                        }
                        return st.full_name;
                      }
                    );
                    if (sortedStatusStudents.length === 0) {
                      return (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-500">
                            {activeStudents.length === 0
                              ? 'Belum ada santri aktif di kelas ini.'
                              : 'Santri tidak ditemukan sesuai kata kunci pencarian.'}
                          </td>
                        </tr>
                      );
                    }
                    return sortedStatusStudents.map((st) => {
                      const rec = getRecordForStudent(st.id);
                      const isResidu = residuIds.has(st.id);
                      const currentCode = rec?.release_status_code ?? 'TERBIT';
                      const master = statusMap.get(currentCode);
                      const isPub = (master?.is_published ?? currentCode === 'TERBIT') && !isResidu;

                      return (
                        <tr key={st.id} className={isResidu ? 'bg-rose-50/40' : 'hover:bg-whi-soft/30'}>
                          <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                            {st.nis}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{st.full_name}</span>
                              {isResidu && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  <AlertTriangle className="w-3 h-3" />
                                  RESIDU (Tidak Bisa Tayang/Cetak)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                st.gender === 'L'
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-pink-50 text-pink-700'
                              }`}
                            >
                              {st.gender}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {isResidu ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Terkunci (RESIDU)</span>
                              </span>
                            ) : (
                              (() => {
                                const vis = getReportStatusVisual(currentCode, isPub);
                                return (
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${vis.badgeClass}`}
                                  >
                                    {vis.renderIcon('w-3.5 h-3.5')}
                                    <span>{master?.title ?? currentCode}</span>
                                  </span>
                                );
                              })()
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={currentCode}
                              disabled={saving}
                              onChange={(e) => handleIndividualStatusChange(st, e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                            >
                              {activeStatuses.map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {opt.title}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          {/* Master Status Rapor (Super Admin CRUD) */}
          {isSuperAdmin && (
            <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-whi-primary" />
                    <span>Kustomisasi Master Status Rapor</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Edit redaksi pesan & arahan tindak lanjut untuk status yang menahan tampilan nilai di Portal Wali Santri.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewStatus}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Status Kustom</span>
                </button>
              </div>

              {showStatusForm && (
                <form
                  onSubmit={handleSaveStatusMaster}
                  className="p-4 rounded-xl bg-slate-50 border border-emerald-200 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Kode Status (KAPITAL) *
                      </label>
                      <input
                        type="text"
                        value={statusCode}
                        disabled={Boolean(editingStatus)}
                        onChange={(e) => setStatusCode(e.target.value.toUpperCase())}
                        placeholder="MISAL: PERBAIKAN_NILAI"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Judul Status *
                      </label>
                      <input
                        type="text"
                        value={statusTitle}
                        onChange={(e) => setStatusTitle(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Urut</label>
                      <input
                        type="number"
                        value={statusSort}
                        onChange={(e) => setStatusSort(Number(e.target.value))}
                        className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Penjelasan Detail di Kartu Portal *
                    </label>
                    <textarea
                      rows={2}
                      value={statusBody}
                      onChange={(e) => setStatusBody(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Arahan Tindak Lanjut (Opsional)
                    </label>
                    <input
                      type="text"
                      value={statusAction}
                      onChange={(e) => setStatusAction(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={editingStatus?.code === 'TERBIT' ? true : statusActive}
                        disabled={editingStatus?.code === 'TERBIT'}
                        onChange={(e) => setStatusActive(e.target.checked)}
                        className="accent-whi-primary"
                      />
                      <span>Status Aktif</span>
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-whi-primary text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Simpan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowStatusForm(false)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Batal</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reportStatusMasters.map((st) => {
                  const vis = getReportStatusVisual(st.code, st.is_published);
                  return (
                    <div
                      key={st.code}
                      className={`p-3.5 rounded-xl border ${vis.cardBorderClass} bg-white`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${vis.iconBoxClass}`}
                          >
                            {vis.renderIcon('w-4 h-4')}
                          </div>
                          <div>
                            <span className="font-mono text-[11px] font-bold text-slate-500">
                              {st.code}
                            </span>
                            <h3 className="font-bold text-sm text-slate-900">{st.title}</h3>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditStatus(st)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-600 text-xs font-medium"
                            title="Edit redaksi pesan status"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Pesan</span>
                          </button>
                          {st.code !== 'TERBIT' && (
                            <button
                              type="button"
                              onClick={() => setStatusDeleteTarget(st)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-50 text-rose-600 text-xs font-medium"
                              title="Hapus status rapor"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 mt-2">{st.message_body}</p>
                      {st.action_instruction && (
                        <p className="text-[11px] text-slate-500 mt-1 italic">
                          Arahan: {st.action_instruction}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KIRIM WA LINK RAPOR */}
      {activeTab === 'whatsapp' && (
        <div className="space-y-4 no-print">
          <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">
                  Kirim Link Rapor via WhatsApp — {currentClass?.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {waReadyStudents.length} dari {activeStudents.length} santri memiliki nomor WA terisi. Santri tanpa nomor WA dilewati dengan aman.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openWaTemplateModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-whi-soft hover:bg-emerald-100 text-whi-dark text-xs font-semibold"
                >
                  <Settings2 className="w-4 h-4" />
                  <span>Setting Template WA</span>
                </button>

                {waReadyStudents.length > 0 && (
                  <div className="flex items-center gap-2">
                    {queueIndex === null ? (
                      <button
                        type="button"
                        onClick={() => setQueueIndex(0)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <Send className="w-4 h-4" />
                        <span>Mulai Antrean Kirim Massal ({waReadyStudents.length})</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-whi-soft border border-emerald-200 px-3 py-1.5 rounded-lg text-xs">
                        <span className="font-semibold text-whi-dark">
                          Antrean {queueIndex + 1}/{waReadyStudents.length}:{' '}
                          {waReadyStudents[queueIndex]?.full_name}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const target = waReadyStudents[queueIndex];
                            if (target) await handleSendWaToStudent(target);
                            if (queueIndex + 1 < waReadyStudents.length) {
                              setQueueIndex(queueIndex + 1);
                            } else {
                              setQueueIndex(null);
                              setFeedback('Antrean kirim WA untuk kelas ini telah selesai.');
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-whi-primary text-white font-semibold"
                        >
                          Kirim & Lanjut →
                        </button>
                        <button
                          type="button"
                          onClick={() => setQueueIndex(null)}
                          className="text-slate-500 hover:text-slate-800"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="NIS"
                        active={waSortKey === 'nis'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('nis')}
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Nama Santri"
                        active={waSortKey === 'full_name'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('full_name')}
                      />
                    </th>
                    <th className="py-2.5 px-3 text-center w-16">
                      <SortableHeader
                        label="L/P"
                        active={waSortKey === 'gender'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('gender')}
                        className="mx-auto"
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Nomor WA Wali"
                        active={waSortKey === 'guardian_wa'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('guardian_wa')}
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Status Rapor"
                        active={waSortKey === 'status'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('status')}
                      />
                    </th>
                    <th className="py-2.5 px-3">
                      <SortableHeader
                        label="Terakhir Dikirim"
                        active={waSortKey === 'wa_sent_at'}
                        dir={waSortDir}
                        onClick={() => toggleWaSort('wa_sent_at')}
                      />
                    </th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortRowsBy(activeStudents, waSortDir, (st) => {
                    const rec = getRecordForStudent(st.id);
                    if (waSortKey === 'nis') return st.nis;
                    if (waSortKey === 'gender') return st.gender;
                    if (waSortKey === 'guardian_wa') return st.guardian_wa ?? '';
                    if (waSortKey === 'status') {
                      const code = rec?.release_status_code ?? 'TERBIT';
                      return statusMap.get(code)?.title ?? code;
                    }
                    if (waSortKey === 'wa_sent_at') return rec?.wa_sent_at ?? '';
                    return st.full_name;
                  }).map((st) => {
                    const rec = getRecordForStudent(st.id);
                    const code = rec?.release_status_code ?? 'TERBIT';
                    const master = statusMap.get(code);

                    return (
                      <tr key={st.id} className="hover:bg-whi-soft/30">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{st.nis}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{st.full_name}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              st.gender === 'L'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-pink-50 text-pink-700'
                            }`}
                          >
                            {st.gender}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          {st.guardian_wa ? (
                            <span className="font-mono text-slate-700">{st.guardian_wa}</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 italic">
                              Nomor WA belum diisi
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-medium text-slate-700">
                          {(() => {
                            const vis = getReportStatusVisual(code, master?.is_published);
                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${vis.badgeClass}`}
                              >
                                {vis.renderIcon('w-3.5 h-3.5')}
                                <span>{master?.title ?? code}</span>
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">
                          {rec?.wa_sent_at
                            ? new Date(rec.wa_sent_at).toLocaleString('id-ID')
                            : 'Belum dikirim'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {st.guardian_wa && (
                              <button
                                type="button"
                                onClick={() => handleSendWaToStudent(st)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Kirim WA</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyReportLink(st)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                                copiedStudentId === st.id
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                              title="Salin link rapor santri"
                            >
                              {copiedStudentId === st.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Salin Link</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PUSAT CETAK & PDF PAKET */}
      {activeTab === 'print' && (
        <div className="space-y-4 no-print">
          <div className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5">
                <h2 className="font-bold text-slate-900 mb-2">1. Pilih Paket Cetak Rapdig</h2>
                <div className="space-y-2 text-sm">
                  {(
                    [
                      ['FULL_BOOK', 'Paket Buku Rapor Lengkap (Cover + Identitas + Lembar Nilai)'],
                      ['TRANSCRIPT_FROM_S1', 'Paket Lembar Nilai Saja (Mulai Semester 1)'],
                      ['COVER_AND_IDENTITY', 'Paket Pembuka (Cover + Identitas Peserta Didik)'],
                      ['COVER_ONLY', 'Halaman Cover Rapor Saja'],
                      ['IDENTITY_ONLY', 'Halaman Identitas Peserta Didik Saja'],
                    ] as Array<[PrintPackageMode, string]>
                  ).map(([mode, label]) => (
                    <label
                      key={mode}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                        printPackageMode === mode
                          ? 'bg-whi-soft border-whi-primary font-semibold text-whi-dark'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="printPackage"
                        checked={printPackageMode === mode}
                        onChange={() => setPrintPackageMode(mode)}
                        className="accent-whi-primary"
                      />
                      <span className="text-xs sm:text-sm">{label}</span>
                    </label>
                  ))}
                </div>

                {(printPackageMode === 'FULL_BOOK' ||
                  printPackageMode === 'TRANSCRIPT_FROM_S1') && (
                  <label className="inline-flex items-center gap-2 mt-3 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cumulativeFromS1}
                      onChange={(e) => setCumulativeFromS1(e.target.checked)}
                      className="accent-whi-primary"
                    />
                    <span>
                      Cetak kumulatif berurutan mulai dari <strong>Semester 1</strong> hingga semester aktif
                    </span>
                  </label>
                )}
              </div>

              <div className="lg:col-span-7">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-bold text-slate-900">
                    2. Pilih Santri ({selectedPrintStudentIds.length}/{activeStudents.length})
                  </h2>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPrintStudentIds(
                          activeStudents.filter((s) => !residuIds.has(s.id)).map((s) => s.id)
                        )
                      }
                      className="text-whi-primary font-semibold hover:underline"
                    >
                      Pilih Semua Valid
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPrintStudentIds([])}
                      className="text-slate-500 hover:underline"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={printStudentSearch}
                    onChange={(e) => setPrintStudentSearch(e.target.value)}
                    placeholder="Cari nama atau NIS santri di kelas ini..."
                    className="w-full rounded-lg border border-slate-200 pl-8 pr-8 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-whi-primary"
                  />
                  {printStudentSearch && (
                    <button
                      type="button"
                      onClick={() => setPrintStudentSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title="Bersihkan pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="max-h-[420px] overflow-y-auto border border-slate-200 rounded-xl">
                  {(() => {
                    const q = printStudentSearch.trim().toLowerCase();
                    const filteredPrintStudents = q
                      ? activeStudents.filter(
                          (s) =>
                            s.full_name.toLowerCase().includes(q) ||
                            s.nis.toLowerCase().includes(q)
                        )
                      : activeStudents;
                    const sortedPrintStudents = sortRowsBy(
                      filteredPrintStudents,
                      printSortDir,
                      (st) => {
                        if (printSortKey === 'nis') return st.nis;
                        if (printSortKey === 'gender') return st.gender;
                        return st.full_name;
                      }
                    );
                    if (sortedPrintStudents.length === 0) {
                      return (
                        <p className="p-4 text-xs text-slate-500 text-center">
                          {activeStudents.length === 0
                            ? 'Belum ada santri aktif di kelas ini.'
                            : 'Santri tidak ditemukan sesuai kata kunci pencarian.'}
                        </p>
                      );
                    }
                    return (
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 sticky top-0">
                          <tr>
                            <th className="py-2 px-2.5 w-9 text-center">Pilih</th>
                            <th className="py-2 px-2.5 w-24">
                              <SortableHeader
                                label="NIS"
                                active={printSortKey === 'nis'}
                                dir={printSortDir}
                                onClick={() => togglePrintSort('nis')}
                              />
                            </th>
                            <th className="py-2 px-2.5">
                              <SortableHeader
                                label="Nama Santri"
                                active={printSortKey === 'full_name'}
                                dir={printSortDir}
                                onClick={() => togglePrintSort('full_name')}
                              />
                            </th>
                            <th className="py-2 px-2.5 text-center w-14">
                              <SortableHeader
                                label="L/P"
                                active={printSortKey === 'gender'}
                                dir={printSortDir}
                                onClick={() => togglePrintSort('gender')}
                                className="mx-auto"
                              />
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedPrintStudents.map((st) => {
                            const isResidu = residuIds.has(st.id);
                            const checked = !isResidu && selectedPrintStudentIds.includes(st.id);
                            return (
                              <tr
                                key={st.id}
                                className={
                                  isResidu
                                    ? 'bg-rose-50/50 text-rose-700'
                                    : 'hover:bg-whi-soft/40'
                                }
                              >
                                <td className="py-1.5 px-2.5 text-center">
                                  <input
                                    type="checkbox"
                                    disabled={isResidu}
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedPrintStudentIds((prev) =>
                                        prev.includes(st.id)
                                          ? prev.filter((id) => id !== st.id)
                                          : [...prev, st.id]
                                      )
                                    }
                                    className="accent-whi-primary disabled:opacity-50 cursor-pointer"
                                  />
                                </td>
                                <td className="py-1.5 px-2.5 font-mono text-slate-600">
                                  {st.nis}
                                </td>
                                <td className="py-1.5 px-2.5 font-semibold text-slate-800">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span>{st.full_name}</span>
                                    {isResidu && (
                                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                                        RESIDU
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-1.5 px-2.5 text-center">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                      st.gender === 'L'
                                        ? 'bg-sky-50 text-sky-700'
                                        : 'bg-pink-50 text-pink-700'
                                    }`}
                                  >
                                    {st.gender}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Ukuran kertas aktif: <strong>{layoutSettings?.paper_size ?? 'A4'}</strong> • Margin:{' '}
                <strong>{layoutSettings?.print_margin_mm ?? 12} mm</strong>
              </p>
              <button
                type="button"
                disabled={studentsToPrint.length === 0}
                onClick={() => setPrintModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                <span>Pratinjau & Cetak / Unduh PDF ({studentsToPrint.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau & Cetak */}
      <PrintPreviewModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        packageMode={printPackageMode}
        targetStudents={studentsToPrint}
        classes={classes}
        periodsToPrint={periodsToPrint}
        subjects={subjects}
        subjectGrades={subjectGrades}
        reportRecords={reportRecords}
        institution={institution}
        layoutSettings={layoutSettings}
        qrSigners={qrSigners}
        kopDataUrl={kopDataUrl}
        logoDataUrl={logoDataUrl}
        footerDataUrl={footerDataUrl}
      />
      <EcoModal
        open={confirmAllClassesOpen}
        onClose={() => setConfirmAllClassesOpen(false)}
        title="Konfirmasi Terapkan ke Semua Kelas"
        subtitle={`Khusus Super Admin • ${visibleClasses.length} kelas aktif`}
        icon={<AlertTriangle className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Apakah Anda yakin ingin menerapkan status{' '}
            <strong>
              {statusMap.get(bulkStatusCode)?.title ?? bulkStatusCode} ({bulkStatusCode})
            </strong>{' '}
            ke seluruh santri aktif di semua kelas ({visibleClasses.length} kelas)?
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setConfirmAllClassesOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmApplyBulkStatusAllClasses}
              className="px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Menerapkan...' : 'Ya, Terapkan Semua Kelas'}
            </button>
          </div>
        </div>
      </EcoModal>

      <EcoModal
        open={Boolean(statusDeleteTarget)}
        onClose={() => setStatusDeleteTarget(null)}
        title="Hapus Status Rapor"
        subtitle={statusDeleteTarget ? `Kode: ${statusDeleteTarget.code}` : ''}
        icon={<Trash2 className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Hapus status rapor <strong>{statusDeleteTarget?.title}</strong> (
            <span className="font-mono">{statusDeleteTarget?.code}</span>)? Santri yang sebelumnya memakai status ini dapat diatur ulang ke status lain.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStatusDeleteTarget(null)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmDeleteStatusMaster}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Menghapus...' : 'Ya, Hapus Status'}
            </button>
          </div>
        </div>
      </EcoModal>
      <EcoModal
        open={waTemplateModalOpen}
        onClose={() => setWaTemplateModalOpen(false)}
        title="Setting Template Pesan WhatsApp"
        subtitle="Ubah isi teks template pesan yang dikirim ke wali santri."
        icon={<Settings2 className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-700">
                Isi Teks Pesan
              </label>
              <button
                type="button"
                onClick={() => setWaTemplateDraft(DEFAULT_WA_MESSAGE_TEMPLATE)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset Bawaan
              </button>
            </div>
            <textarea
              rows={9}
              value={waTemplateDraft}
              onChange={(e) => setWaTemplateDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm font-sans leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span className="font-semibold text-slate-600">Sisipkan variabel:</span>
              {['{sapaan}', '{nama}', '{nis}', '{kelas}', '{periode}', '{status}', '{link}', '{sekolah}'].map(
                (token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() =>
                      setWaTemplateDraft(
                        (prev) =>
                          `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${token}`
                      )
                    }
                    className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono hover:bg-emerald-100"
                    title={`Sisipkan ${token}`}
                  >
                    {token}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setWaTemplateModalOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={savingWaTemplate}
              onClick={handleSaveWaTemplate}
              className="px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
            >
              {savingWaTemplate ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
