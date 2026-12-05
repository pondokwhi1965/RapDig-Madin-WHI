import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  History,
  KeyRound,
  MapPin,
  Save,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { dataRepository } from '../../repositories';
import { EcoModal } from '../../components/shared/EcoModal';
import type { ActivityLog, UserRole } from '../../types';
import { hashPassword } from '../../utils/crypto';
import { ROLE_LABELS } from '../../utils/roleHelper';

const ALL_ROLES: UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN_UNIT',
  'ADMIN_UNIT_PUTRA',
  'ADMIN_UNIT_PUTRI',
  'ADMIN_CLASS',
];

const LOGIN_ACTION_TYPES = new Set([
  'LOGIN',
  'LOGIN_FAILED',
  'LOGIN_BLOCKED',
  'LOGOUT',
  'AUTO_LOGOUT_IDLE',
]);

export const MyAccountPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const promptPasswordParam = searchParams.get('promptPassword') === '1';

  const { user, refreshUser } = useAuth();
  const { users, classes, activityLogs, approvalRequests, refresh } = useAppData();

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'login_history' | 'activity_logs'>('login_history');

  // Modal Ajukan Ganti Role
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [requestedRole, setRequestedRole] = useState<UserRole>('ADMIN_CLASS');
  const [requestedClassIds, setRequestedClassIds] = useState<string[]>([]);
  const [roleReason, setRoleReason] = useState('');
  const [submittingRole, setSubmittingRole] = useState(false);

  // Modal Laporkan Aktivitas (Ini Bukan Saya)
  const [reportTargetLog, setReportTargetLog] = useState<ActivityLog | null>(null);
  const [reportNote, setReportNote] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username);
    setFullName(user.full_name);
    setRequestedRole(user.role);
    setRequestedClassIds(user.assigned_class_ids ?? []);
  }, [user]);

  const myPendingRoleRequest = useMemo(
    () =>
      approvalRequests.find(
        (r) =>
          r.request_type === 'ROLE_CHANGE_REQUEST' &&
          r.status === 'PENDING' &&
          r.requested_by_user_id === user?.id
      ) ?? null,
    [approvalRequests, user?.id]
  );

  const reportedLogIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of approvalRequests) {
      if (r.request_type !== 'SUSPICIOUS_ACTIVITY_REPORT') continue;
      try {
        const parsed = JSON.parse(r.payload_json || '{}') as { logId?: string };
        if (parsed.logId) ids.add(parsed.logId);
      } catch {
        // Ignore
      }
    }
    return ids;
  }, [approvalRequests]);

  const myLoginHistory = useMemo(
    () =>
      activityLogs
        .filter((l) => l.user_id === user?.id && LOGIN_ACTION_TYPES.has(l.action_type))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [activityLogs, user?.id]
  );

  const myActivityLogs = useMemo(
    () =>
      activityLogs
        .filter((l) => l.user_id === user?.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [activityLogs, user?.id]
  );

  if (!user) return null;

  const showPasswordWarning = Boolean(user.must_change_password) || promptPasswordParam;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanUsername = username.trim().toLowerCase();
    const cleanFullName = fullName.trim().replace(/\s+/g, ' ');
    const cleanPass = newPassword.trim();

    if (!cleanUsername || !cleanFullName) {
      setError('Username dan Nama Lengkap wajib diisi.');
      return;
    }
    if (cleanPass.length > 0 && cleanPass.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    const duplicate = users.find(
      (u) => u.id !== user.id && u.username.toLowerCase() === cleanUsername
    );
    if (duplicate) {
      setError(`Username "${cleanUsername}" sudah digunakan akun lain.`);
      return;
    }

    setSavingProfile(true);
    try {
      const patch: Partial<typeof user> = {
        username: cleanUsername,
        full_name: cleanFullName,
      };
      if (cleanPass.length > 0) {
        patch.password_hash = await hashPassword(cleanPass);
        patch.plain_password = cleanPass;
        patch.must_change_password = false;
      }
      await dataRepository.update('users', user.id, patch);
      await dataRepository.logActivity(
        'UPDATE_OWN_ACCOUNT',
        cleanPass.length > 0
          ? `Memperbarui profil dan password akun sendiri ("${cleanUsername}").`
          : `Memperbarui profil akun sendiri ("${cleanUsername}").`
      );
      setNewPassword('');
      await refreshUser();
      await refresh();
      setSuccessMsg('Perubahan akun Anda berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan akun.');
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleRequestedClass = (classId: string) => {
    setRequestedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleSubmitRoleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (requestedRole === user.role && requestedRole !== 'ADMIN_CLASS') {
      setError('Pilih role baru yang berbeda dari role Anda saat ini.');
      return;
    }
    if (requestedRole === 'ADMIN_CLASS' && requestedClassIds.length === 0) {
      setError('Pilih minimal 1 kelas binaan untuk role Admin Kelas.');
      return;
    }

    setSubmittingRole(true);
    try {
      const roleLabel = ROLE_LABELS[requestedRole] ?? requestedRole;
      await dataRepository.create('approval_requests', {
        request_type: 'ROLE_CHANGE_REQUEST',
        status: 'PENDING',
        requested_by_user_id: user.id,
        requested_by_name: `${user.full_name} (${user.username})`,
        class_id: requestedClassIds[0] ?? user.assigned_class_ids?.[0] ?? '',
        student_id: null,
        subject_id: null,
        period_id: null,
        title: `Ajukan Ganti Role: ${user.username} → ${roleLabel}`,
        description: roleReason.trim()
          ? `Alasan: ${roleReason.trim()}`
          : `Pengguna "${user.username}" mengajukan perubahan role dari ${ROLE_LABELS[user.role] ?? user.role} ke ${roleLabel}.`,
        payload_json: JSON.stringify({
          userId: user.id,
          username: user.username,
          currentRole: user.role,
          requestedRole,
          requestedClassIds: requestedRole === 'ADMIN_CLASS' ? requestedClassIds : [],
        }),
        reviewed_by_user_id: null,
        reviewed_by_name: null,
        reviewed_at: null,
        review_note: null,
      });
      await dataRepository.logActivity(
        'REQUEST_ROLE_CHANGE',
        `Mengajukan perubahan role dari ${ROLE_LABELS[user.role] ?? user.role} ke ${roleLabel}.`
      );
      setRoleModalOpen(false);
      setRoleReason('');
      await refresh();
      setSuccessMsg('Pengajuan ganti role berhasil dikirim dan menunggu persetujuan Super Admin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan ganti role.');
    } finally {
      setSubmittingRole(false);
    }
  };

  const handleSubmitSuspiciousReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetLog) return;
    setSubmittingReport(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await dataRepository.create('approval_requests', {
        request_type: 'SUSPICIOUS_ACTIVITY_REPORT',
        status: 'PENDING',
        requested_by_user_id: user.id,
        requested_by_name: `${user.full_name} (${user.username})`,
        class_id: user.assigned_class_ids?.[0] ?? '',
        student_id: null,
        subject_id: null,
        period_id: null,
        title: `Laporan Aktivitas Mencurigakan: ${user.username}`,
        description: `Pengguna "${user.username}" melaporkan aktivitas "${reportTargetLog.action_type}" (${new Date(reportTargetLog.created_at).toLocaleString('id-ID')}): ${reportTargetLog.description}${reportNote.trim() ? ` | Catatan pelapor: ${reportNote.trim()}` : ''}`,
        payload_json: JSON.stringify({
          logId: reportTargetLog.id,
          userId: user.id,
          username: user.username,
          actionType: reportTargetLog.action_type,
          logTime: reportTargetLog.created_at,
          logDescription: reportTargetLog.description,
          note: reportNote.trim() || null,
        }),
        reviewed_by_user_id: null,
        reviewed_by_name: null,
        reviewed_at: null,
        review_note: null,
      });
      await dataRepository.logActivity(
        'REPORT_SUSPICIOUS_ACTIVITY',
        `Melaporkan aktivitas mencurigakan (${reportTargetLog.action_type}) ke Super Admin.`
      );
      setReportTargetLog(null);
      setReportNote('');
      await refresh();
      setSuccessMsg('Laporan aktivitas ("Ini Bukan Saya") berhasil dikirim ke Super Admin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan aktivitas.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <UserIcon className="w-6 h-6 text-whi-primary" />
          <span>Akun Saya</span>
        </h1>
        <p className="text-sm text-slate-500">
          Kelola username, nama, password, pengajuan ganti role, serta pantau riwayat login dan aktivitas Anda.
        </p>
      </div>

      {showPasswordWarning && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm space-y-0.5">
            <p className="font-bold">Peringatan Ganti Password Baru</p>
            <p>
              Anda baru saja login menggunakan password awal atau password reset dari Super Admin. Demi keamanan, segera isi kolom <strong>Password Baru</strong> di bawah lalu klik <strong>Simpan Perubahan Akun</strong>.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Informasi & Pengaturan Akun */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-whi-primary" />
            <span>Identitas &amp; Kredensial Akun</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Username Login
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono lowercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password Baru (kosongkan jika tidak ingin mengganti)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                placeholder="Minimal 6 karakter..."
                className={`w-full rounded-xl border pl-3 pr-10 py-2 text-sm ${
                  showPasswordWarning ? 'border-amber-400 bg-amber-50/30' : 'border-slate-300'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold shadow-xs disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Akun'}</span>
            </button>
          </div>
        </form>

        {/* Kartu Role & Ajukan Ganti Role */}
        <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-whi-primary" />
              <span>Role &amp; Hak Akses</span>
            </h2>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 space-y-1">
              <p className="text-[11px] uppercase font-bold text-emerald-700">Role Saat Ini</p>
              <p className="text-sm font-bold text-slate-900">
                {ROLE_LABELS[user.role] ?? user.role}
              </p>
            </div>
            {myPendingRoleRequest ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Menunggu Persetujuan Super Admin</p>
                  <p className="mt-0.5">{myPendingRoleRequest.title}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Perubahan role memerlukan persetujuan Super Admin melalui menu Persetujuan.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={Boolean(myPendingRoleRequest)}
            onClick={() => {
              setError(null);
              setRoleModalOpen(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-emerald-300 bg-whi-soft hover:bg-emerald-100 text-whi-dark text-sm font-semibold disabled:opacity-50"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{myPendingRoleRequest ? 'Pengajuan Sedang Diproses' : 'Ajukan Ganti Role'}</span>
          </button>
        </div>
      </div>

      {/* 2 Tab: Riwayat Login & Log Aktivitas */}
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-xs overflow-hidden">
        <div className="flex flex-wrap gap-2 px-4 pt-4 pb-3 border-b border-emerald-100 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setActiveTab('login_history')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'login_history'
                ? 'bg-whi-primary text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-emerald-50 border border-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Riwayat Login</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity_logs')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'activity_logs'
                ? 'bg-whi-primary text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-emerald-50 border border-slate-200'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Log Aktivitas</span>
          </button>
        </div>

        {activeTab === 'login_history' && (
          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Tanggal &amp; Waktu</th>
                  <th className="py-2.5 px-4">Aktivitas</th>
                  <th className="py-2.5 px-4">Lokasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myLoginHistory.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-slate-500">
                      Belum ada riwayat login tercatat untuk akun ini.
                    </td>
                  </tr>
                ) : (
                  myLoginHistory.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px]">
                          {log.action_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        {log.security_location ? (
                          <a
                            href={`https://maps.google.com/?q=${log.security_location.lat},${log.security_location.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-mono hover:bg-sky-100"
                          >
                            <MapPin className="w-3 h-3" />
                            <span>
                              {log.security_location.lat}, {log.security_location.lng}
                            </span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'activity_logs' && (
          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Tanggal &amp; Waktu</th>
                  <th className="py-2.5 px-4">Aktivitas</th>
                  <th className="py-2.5 px-4">Keterangan</th>
                  <th className="py-2.5 px-4 text-right">Keamanan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myActivityLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Belum ada catatan aktivitas untuk akun ini.
                    </td>
                  </tr>
                ) : (
                  myActivityLogs.map((log) => {
                    const alreadyReported = reportedLogIds.has(log.id);
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px]">
                            {log.action_type}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {log.description.replace(/\s*\[Lokasi:.*?\]\s*$/i, '').trim()}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {alreadyReported ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-semibold">
                              <Flag className="w-3 h-3" /> Sudah Dilaporkan
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReportNote('');
                                setReportTargetLog(log);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold"
                            >
                              <Flag className="w-3 h-3" />
                              <span>Laporkan Aktivitas (Ini Bukan Saya)</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Ajukan Ganti Role */}
      <EcoModal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Ajukan Ganti Role"
        subtitle="Pengajuan akan ditinjau dan disetujui oleh Super Admin."
        icon={<ShieldAlert className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmitRoleRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Role Baru yang Diajukan
            </label>
            <select
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r] ?? r}
                </option>
              ))}
            </select>
          </div>

          {requestedRole === 'ADMIN_CLASS' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kelas Binaan yang Diajukan
              </label>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                {classes.map((c) => {
                  const selected = requestedClassIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleRequestedClass(c.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-whi-primary text-white border-whi-primary'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan / Catatan (Opsional)
            </label>
            <textarea
              rows={3}
              value={roleReason}
              onChange={(e) => setRoleReason(e.target.value)}
              placeholder="Tuliskan alasan pengajuan perubahan role..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingRole}
              className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
            >
              {submittingRole ? 'Mengirim...' : 'Kirim Pengajuan'}
            </button>
          </div>
        </form>
      </EcoModal>

      {/* Modal Laporkan Aktivitas Mencurigakan */}
      <EcoModal
        open={Boolean(reportTargetLog)}
        onClose={() => setReportTargetLog(null)}
        title="Laporkan Aktivitas (Ini Bukan Saya)"
        subtitle="Laporan akan dikirim ke Super Admin untuk ditindaklanjuti."
        icon={<Flag className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        {reportTargetLog && (
          <form onSubmit={handleSubmitSuspiciousReport} className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
              <p className="font-bold">
                {reportTargetLog.action_type} •{' '}
                {new Date(reportTargetLog.created_at).toLocaleString('id-ID')}
              </p>
              <p>{reportTargetLog.description}</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan Tambahan (Opsional)
              </label>
              <textarea
                rows={3}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder="Misal: Saya tidak login pada jam tersebut..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReportTargetLog(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                {submittingReport ? 'Mengirim...' : 'Kirim Laporan ke Super Admin'}
              </button>
            </div>
          </form>
        )}
      </EcoModal>
    </div>
  );
};
