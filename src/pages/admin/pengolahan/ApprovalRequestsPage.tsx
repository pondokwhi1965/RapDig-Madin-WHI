import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, Trash2, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { ecoConfirm } from '../../../components/shared/EcoDialog';
import type { ApprovalRequest, Student, SubjectGrade, UserRole } from '../../../types';
import { isUnitApproverRole } from '../../../utils/roleHelper';

export const ApprovalRequestsPage: React.FC = () => {
  const { user, role, canAccessClass } = useAuth();
  const { approvalRequests, classes, refresh } = useAppData();

  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canApprove = isUnitApproverRole(role);
  const classNameMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);

  const scopedRequests = useMemo(
    () =>
      approvalRequests.filter((req) => {
        if (
          req.request_type === 'ROLE_CHANGE_REQUEST' ||
          req.request_type === 'SUSPICIOUS_ACTIVITY_REPORT' ||
          req.request_type === 'PASSWORD_RESET_REQUEST'
        ) {
          if (role === 'SUPER_ADMIN') return true;
          return req.requested_by_user_id === user?.id;
        }
        if (!canAccessClass(req.class_id)) return false;
        if (role === 'ADMIN_CLASS' && req.requested_by_user_id !== user?.id) {
          return false;
        }
        return true;
      }),
    [approvalRequests, canAccessClass, role, user?.id]
  );

  const displayedRequests = useMemo(
    () =>
      statusFilter === 'ALL'
        ? scopedRequests
        : scopedRequests.filter((r) => r.status === statusFilter),
    [scopedRequests, statusFilter]
  );

  const pendingCount = scopedRequests.filter((r) => r.status === 'PENDING').length;

  const handleApprove = async (req: ApprovalRequest) => {
    const isSystemRequest =
      req.request_type === 'ROLE_CHANGE_REQUEST' ||
      req.request_type === 'SUSPICIOUS_ACTIVITY_REPORT' ||
      req.request_type === 'PASSWORD_RESET_REQUEST';
    if (isSystemRequest ? role !== 'SUPER_ADMIN' : !canApprove) return;
    setBusyId(req.id);
    setError(null);
    setFeedback(null);
    try {
      const parsed = JSON.parse(req.payload_json || '{}') as {
        studentId?: string;
        patch?: Partial<Student>;
        items?: Array<Partial<SubjectGrade>>;
        userId?: string;
        requestedRole?: UserRole;
        requestedClassIds?: string[];
      };

      if (
        (req.request_type === 'MUTASI_STUDENT' || req.request_type === 'EDIT_STUDENT') &&
        parsed.studentId &&
        parsed.patch
      ) {
        await dataRepository.update('students', parsed.studentId, parsed.patch);
      } else if (req.request_type === 'UNLOCK_GRADE_EDIT' && Array.isArray(parsed.items)) {
        await dataRepository.batchUpsert(
          'subject_grades',
          parsed.items,
          (ex, inc) =>
            ex.period_id === inc.period_id &&
            ex.student_id === inc.student_id &&
            ex.subject_id === inc.subject_id
        );
      } else if (
        req.request_type === 'ROLE_CHANGE_REQUEST' &&
        parsed.userId &&
        parsed.requestedRole
      ) {
        await dataRepository.update('users', parsed.userId, {
          role: parsed.requestedRole,
          assigned_class_ids:
            parsed.requestedRole === 'ADMIN_CLASS' ? (parsed.requestedClassIds ?? []) : [],
        });
      }

      await dataRepository.update('approval_requests', req.id, {
        status: 'APPROVED',
        reviewed_by_user_id: user?.id ?? null,
        reviewed_by_name: user?.full_name ?? 'Admin',
        reviewed_at: new Date().toISOString(),
        review_note: 'Disetujui',
      });

      await dataRepository.logActivity(
        'APPROVE_REQUEST',
        `Menyetujui pengajuan "${req.title}" dari ${req.requested_by_name}.`
      );
      setFeedback(`Pengajuan "${req.title}" berhasil disetujui dan diterapkan.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui pengajuan.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: ApprovalRequest) => {
    const isSuperAdminOnlyReq =
      req.request_type === 'PARENT_DATA_CORRECTION' ||
      req.request_type === 'ROLE_CHANGE_REQUEST' ||
      req.request_type === 'SUSPICIOUS_ACTIVITY_REPORT' ||
      req.request_type === 'PASSWORD_RESET_REQUEST';
    if (isSuperAdminOnlyReq ? role !== 'SUPER_ADMIN' : !canApprove) return;
    setBusyId(req.id);
    setError(null);
    setFeedback(null);
    try {
      await dataRepository.update('approval_requests', req.id, {
        status: 'REJECTED',
        reviewed_by_user_id: user?.id ?? null,
        reviewed_by_name: user?.full_name ?? 'Admin',
        reviewed_at: new Date().toISOString(),
        review_note: 'Ditolak oleh Admin Unit / Super Admin',
      });
      await dataRepository.logActivity(
        'REJECT_REQUEST',
        `Menolak pengajuan "${req.title}" dari ${req.requested_by_name}.`
      );
      setFeedback(`Pengajuan "${req.title}" telah ditolak.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak pengajuan.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (req: ApprovalRequest) => {
    const canDeleteThis =
      role === 'SUPER_ADMIN' ||
      canApprove ||
      (req.requested_by_user_id === user?.id && req.status === 'PENDING');
    if (!canDeleteThis) return;
    if (
      !(await ecoConfirm({
        title: 'Hapus Pengajuan',
        message: `Hapus pengajuan "${req.title}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    setBusyId(req.id);
    setError(null);
    setFeedback(null);
    try {
      await dataRepository.delete('approval_requests', req.id);
      await dataRepository.logActivity(
        'DELETE_APPROVAL_REQUEST',
        `Menghapus pengajuan "${req.title}".`
      );
      setFeedback(`Pengajuan "${req.title}" berhasil dihapus.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus pengajuan.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-whi-primary" />
            <span>Pengajuan &amp; Persetujuan</span>
          </h1>
          <p className="text-sm text-slate-500">
            Persetujuan mutasi santri, perubahan data identitas santri, dan perubahan nilai yang sudah dikunci.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['PENDING', `Menunggu (${pendingCount})`],
              ['APPROVED', 'Disetujui'],
              ['REJECTED', 'Ditolak'],
              ['ALL', 'Semua'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                statusFilter === key
                  ? 'bg-whi-primary text-white border-whi-primary'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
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

      {displayedRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-emerald-100 p-8 text-center text-slate-500 text-sm">
          Tidak ada pengajuan dengan status ini.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedRequests.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900">
                    {req.request_type === 'MUTASI_STUDENT'
                      ? 'Mutasi Santri'
                      : req.request_type === 'EDIT_STUDENT'
                        ? 'Ubah Data Santri'
                        : req.request_type === 'PARENT_DATA_CORRECTION'
                          ? 'Pengajuan Perbaikan Data'
                          : req.request_type === 'ROLE_CHANGE_REQUEST'
                            ? 'Ajukan Ganti Role'
                            : req.request_type === 'SUSPICIOUS_ACTIVITY_REPORT'
                              ? 'Laporan Aktivitas (Ini Bukan Saya)'
                              : req.request_type === 'PASSWORD_RESET_REQUEST'
                                ? 'Permintaan Reset Password'
                                : 'Ubah Nilai Terkunci'}
                  </span>
                  {req.class_id && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                      {classNameMap.get(req.class_id) ?? req.class_id}
                    </span>
                  )}
                  {req.status === 'PENDING' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                      <Clock className="w-3 h-3" /> Menunggu Persetujuan
                    </span>
                  )}
                  {req.status === 'APPROVED' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" /> Disetujui
                    </span>
                  )}
                  {req.status === 'REJECTED' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                      <XCircle className="w-3 h-3" /> Ditolak
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-slate-900 text-sm sm:text-base">{req.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600">{req.description}</p>
                <p className="text-[11px] text-slate-400">
                  Diajukan oleh <strong>{req.requested_by_name}</strong> •{' '}
                  {new Date(req.created_at).toLocaleString('id-ID')}
                  {req.reviewed_by_name && req.reviewed_at && (
                    <>
                      {' '}
                      • Diproses oleh <strong>{req.reviewed_by_name}</strong> (
                      {new Date(req.reviewed_at).toLocaleString('id-ID')})
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {req.request_type === 'PASSWORD_RESET_REQUEST' &&
                  role === 'SUPER_ADMIN' &&
                  req.status === 'PENDING' && (
                    <a
                      href="#/admin/pengaturan/pengguna"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                    >
                      <span>Proses di Manajemen Pengguna</span>
                    </a>
                  )}
                {(req.request_type === 'PARENT_DATA_CORRECTION' ||
                req.request_type === 'ROLE_CHANGE_REQUEST' ||
                req.request_type === 'SUSPICIOUS_ACTIVITY_REPORT'
                  ? role === 'SUPER_ADMIN'
                  : req.request_type === 'PASSWORD_RESET_REQUEST'
                    ? false
                    : canApprove) &&
                  req.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleReject(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleApprove(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{busyId === req.id ? 'Memproses...' : 'Setujui'}</span>
                      </button>
                    </>
                  )}

                {(role === 'SUPER_ADMIN' ||
                  canApprove ||
                  (req.requested_by_user_id === user?.id && req.status === 'PENDING')) && (
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleDelete(req)}
                    title="Hapus Pengajuan"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 text-xs font-semibold disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
