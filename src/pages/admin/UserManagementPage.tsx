import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { dataRepository } from '../../repositories';
import { EcoModal } from '../../components/shared/EcoModal';
import { ecoConfirm } from '../../components/shared/EcoDialog';
import { SortableHeader } from '../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';
import type { ActivityLog, ApprovalRequest, User, UserRole } from '../../types';
import { hashPassword } from '../../utils/crypto';
import { clearFailedAttempts } from '../../utils/loginRateLimit';
import { ROLE_LABELS } from '../../utils/roleHelper';

const ALL_ROLES: UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN_UNIT',
  'ADMIN_UNIT_PUTRA',
  'ADMIN_UNIT_PUTRI',
  'ADMIN_CLASS',
];

export const UserManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { users, classes, appSettings, approvalRequests, activityLogs, refresh } = useAppData();

  const [activeTab, setActiveTab] = useState<'users' | 'security'>('users');

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showFormPass, setShowFormPass] = useState(false);
  const [role, setRole] = useState<UserRole>('ADMIN_CLASS');
  const [assignedClassIds, setAssignedClassIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [revealedPassIds, setRevealedPassIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // State Pengaturan Keamanan Login
  const [loginMaxAttempts, setLoginMaxAttempts] = useState<number>(3);
  const [loginLockSeconds, setLoginLockSeconds] = useState<number>(60);
  const [idleLogoutMinutes, setIdleLogoutMinutes] = useState<number>(30);
  const [loginHistoryRetentionDays, setLoginHistoryRetentionDays] = useState<number>(0);
  const [loginRequireCapture, setLoginRequireCapture] = useState<boolean>(false);
  const [savingSecurity, setSavingSecurity] = useState(false);

  // State Modal Reset Password (dari Permintaan Admin atau langsung di Daftar Pengguna)
  const [resetTargetReq, setResetTargetReq] = useState<ApprovalRequest | null>(null);
  const [resetTargetUser, setResetTargetUser] = useState<User | null>(null);
  const [newResetPass, setNewResetPass] = useState('');
  const [showNewResetPass, setShowNewResetPass] = useState(false);
  const [savingReset, setSavingReset] = useState(false);

  // State Preview Foto Keamanan Login & Hapus Riwayat
  const [previewSecurityLog, setPreviewSecurityLog] = useState<ActivityLog | null>(null);
  const [deletingHistory, setDeletingHistory] = useState(false);

  useEffect(() => {
    setLoginMaxAttempts(appSettings?.login_max_attempts ?? 3);
    setLoginLockSeconds(appSettings?.login_lock_seconds ?? 60);
    setIdleLogoutMinutes(appSettings?.idle_logout_minutes ?? 30);
    setLoginHistoryRetentionDays(appSettings?.login_history_retention_days ?? 0);
    setLoginRequireCapture(Boolean(appSettings?.login_require_security_capture));
  }, [appSettings]);

  const resetRequests = React.useMemo(
    () =>
      approvalRequests
        .filter((r) => r.request_type === 'PASSWORD_RESET_REQUEST')
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [approvalRequests]
  );
  const pendingResetRequests = React.useMemo(
    () => resetRequests.filter((r) => r.status === 'PENDING'),
    [resetRequests]
  );

  const pendingResetByUserId = React.useMemo(() => {
    const map = new Map<string, ApprovalRequest>();
    for (const r of pendingResetRequests) {
      if (r.requested_by_user_id && !map.has(r.requested_by_user_id)) {
        map.set(r.requested_by_user_id, r);
      }
    }
    return map;
  }, [pendingResetRequests]);

  const securityLogs = React.useMemo(
    () =>
      activityLogs
        .filter((l) => Boolean(l.security_photo_data_url || l.security_location))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [activityLogs]
  );
  const { sortKey, sortDir, toggleSort } = useTableSort<
    'username' | 'full_name' | 'role' | 'classes_count' | 'is_active'
  >('full_name', 'asc');

  const sortedUsers = React.useMemo(
    () =>
      sortRowsBy(users, sortDir, (u) => {
        if (sortKey === 'username') return u.username;
        if (sortKey === 'role') return u.role;
        if (sortKey === 'classes_count') return (u.assigned_class_ids ?? []).length;
        if (sortKey === 'is_active') return u.is_active ? 1 : 0;
        return u.full_name;
      }),
    [users, sortKey, sortDir]
  );

  const openNewForm = () => {
    setEditingUser(null);
    setUsername('');
    setFullName('');
    setPassword('');
    setShowFormPass(false);
    setRole('ADMIN_CLASS');
    setAssignedClassIds([]);
    setIsActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (u: User) => {
    setEditingUser(u);
    setUsername(u.username);
    setFullName(u.full_name);
    setPassword(u.plain_password ?? '');
    setShowFormPass(false);
    setRole(u.role);
    setAssignedClassIds(u.assigned_class_ids ?? []);
    setIsActive(u.is_active);
    setError(null);
    setShowForm(true);
  };

  const toggleClassAssignment = (classId: string) => {
    setAssignedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanUsername = username.trim().toLowerCase();
    const cleanFullName = fullName.trim().replace(/\s+/g, ' ');

    if (!cleanUsername || !cleanFullName) {
      setError('Username dan Nama Lengkap wajib diisi.');
      return;
    }
    if (!editingUser && password.length < 6) {
      setError('Password awal minimal 6 karakter.');
      return;
    }
    if (editingUser && password.trim().length > 0 && password.trim().length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    if (role === 'ADMIN_CLASS' && assignedClassIds.length === 0) {
      setError('Admin Kelas wajib ditugaskan minimal ke 1 kelas.');
      return;
    }

    try {
      if (editingUser) {
        const patch: Partial<User> = {
          username: cleanUsername,
          full_name: cleanFullName,
          role,
          assigned_class_ids: role === 'ADMIN_CLASS' ? assignedClassIds : null,
          is_active: isActive,
        };
        if (password.trim().length >= 6) {
          patch.password_hash = await hashPassword(password.trim());
          patch.plain_password = password.trim();
        }
        await dataRepository.update('users', editingUser.id, patch);
        await dataRepository.logActivity(
          'UPDATE_USER',
          `Memperbarui akun "${cleanUsername}" (${ROLE_LABELS[role]}).`
        );
        setSuccessMsg(`Akun "${cleanUsername}" berhasil diperbarui.`);
      } else {
        const cleanPass = password.trim();
        const password_hash = await hashPassword(cleanPass);
        await dataRepository.create('users', {
          username: cleanUsername,
          password_hash,
          plain_password: cleanPass,
          full_name: cleanFullName,
          role,
          assigned_class_ids: role === 'ADMIN_CLASS' ? assignedClassIds : null,
          is_active: isActive,
          must_change_password: true,
        });
        await dataRepository.logActivity(
          'CREATE_USER',
          `Menambahkan akun "${cleanUsername}" (${ROLE_LABELS[role]}).`
        );
        setSuccessMsg(`Akun "${cleanUsername}" berhasil dibuat.`);
      }
      setShowForm(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    }
  };

  const handleToggleActive = async (u: User) => {
    if (u.id === 'user-super-admin' && u.is_active) {
      setError('Akun Super Admin bawaan tidak dapat dinonaktifkan.');
      return;
    }
    const next = !u.is_active;
    await dataRepository.update('users', u.id, { is_active: next });
    await dataRepository.logActivity(
      'TOGGLE_USER_STATUS',
      `${next ? 'Mengaktifkan' : 'Menonaktifkan'} akun "${u.username}".`
    );
    setSuccessMsg(`Akun "${u.username}" berhasil ${next ? 'diaktifkan' : 'dinonaktifkan'}.`);
    await refresh();
  };

  const handleCopyPassword = async (u: User) => {
    const val = u.plain_password ?? '';
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(u.id);
      setTimeout(() => setCopiedId((prev) => (prev === u.id ? null : prev)), 1500);
    } catch {
      // Fallback ignored
    }
  };

  const handleDelete = async (u: User) => {
    if (u.id === 'user-super-admin' || u.username === 'superadmin') {
      setError('Akun Super Admin bawaan tidak dapat dihapus.');
      return;
    }
    if (
      !(await ecoConfirm({
        title: 'Hapus Akun',
        message: `Hapus akun "${u.username}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    await dataRepository.delete('users', u.id);
    await dataRepository.logActivity('DELETE_USER', `Menghapus akun "${u.username}".`);
    await refresh();
  };

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const handleSaveSecuritySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const safeMaxAttempts = Math.min(20, Math.max(1, Math.floor(Number(loginMaxAttempts) || 3)));
    const safeLockSeconds = Math.min(86400, Math.max(5, Math.floor(Number(loginLockSeconds) || 60)));
    const parsedIdle = Number(idleLogoutMinutes);
    const safeIdleMinutes = Number.isFinite(parsedIdle)
      ? Math.min(1440, Math.max(0, Math.floor(parsedIdle)))
      : 30;
    const parsedRetention = Number(loginHistoryRetentionDays);
    const safeRetentionDays = Number.isFinite(parsedRetention)
      ? Math.min(365, Math.max(0, Math.floor(parsedRetention)))
      : 0;
    setSavingSecurity(true);
    try {
      const payload = {
        login_max_attempts: safeMaxAttempts,
        login_lock_seconds: safeLockSeconds,
        idle_logout_minutes: safeIdleMinutes,
        login_history_retention_days: safeRetentionDays,
        login_require_security_capture: loginRequireCapture,
      };
      if (appSettings?.id) {
        await dataRepository.update('app_settings', appSettings.id, payload);
      } else {
        await dataRepository.create('app_settings', {
          app_name: 'Rapdig WHI',
          app_subtitle: 'Rapor Digital Madrasah Diniyah',
          secretariat_wa: '',
          bg_image_ref: null,
          bg_target: 'NONE',
          ...payload,
        });
      }
      await dataRepository.logActivity(
        'UPDATE_LOGIN_SECURITY',
        `Mengubah keamanan login: maks ${safeMaxAttempts}x salah, tunggu ${safeLockSeconds} detik, auto-logout idle ${safeIdleMinutes > 0 ? `${safeIdleMinutes} menit` : 'NONAKTIF'}, auto-hapus riwayat login ${safeRetentionDays > 0 ? `${safeRetentionDays} hari` : 'NONAKTIF'}, deteksi lokasi & kamera ${loginRequireCapture ? 'AKTIF' : 'NONAKTIF'}.`
      );
      await refresh();
      setSuccessMsg('Pengaturan keamanan login berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan keamanan.');
    } finally {
      setSavingSecurity(false);
    }
  };

  const openResetPasswordModal = (req: ApprovalRequest) => {
    setResetTargetReq(req);
    setResetTargetUser(null);
    setNewResetPass('');
    setShowNewResetPass(true);
    setError(null);
  };

  const openResetPasswordForUser = (u: User) => {
    const pendingReq = pendingResetByUserId.get(u.id) ?? null;
    setResetTargetReq(pendingReq);
    setResetTargetUser(u);
    setNewResetPass('');
    setShowNewResetPass(true);
    setError(null);
  };

  const handleGenerateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let generated = '';
    for (let i = 0; i < 8; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewResetPass(generated);
    setShowNewResetPass(true);
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetReq && !resetTargetUser) return;
    if (newResetPass.trim().length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    setSavingReset(true);
    setError(null);
    setSuccessMsg(null);
    try {
      let targetUser = resetTargetUser;
      if (!targetUser && resetTargetReq) {
        let parsedUsername = '';
        try {
          const parsed = JSON.parse(resetTargetReq.payload_json || '{}') as { username?: string };
          parsedUsername = parsed.username ?? '';
        } catch {
          // Ignore
        }
        targetUser =
          users.find((u) => u.id === resetTargetReq.requested_by_user_id) ??
          users.find((u) => u.username.toLowerCase() === parsedUsername.toLowerCase()) ??
          null;
      }
      if (!targetUser) {
        setError('Akun pengguna tidak ditemukan.');
        return;
      }

      const passwordHash = await hashPassword(newResetPass.trim());
      await dataRepository.update('users', targetUser.id, {
        password_hash: passwordHash,
        plain_password: newResetPass.trim(),
        must_change_password: true,
      });
      if (resetTargetReq) {
        await dataRepository.update('approval_requests', resetTargetReq.id, {
          status: 'APPROVED',
          reviewed_by_user_id: currentUser?.id ?? null,
          reviewed_by_name: currentUser?.full_name ?? 'Super Admin',
          reviewed_at: new Date().toISOString(),
          review_note: 'Password baru telah dibuat oleh Super Admin.',
        });
      }
      clearFailedAttempts('admin_login');
      await dataRepository.logActivity(
        'RESET_PASSWORD_APPROVED',
        `Mereset password akun "${targetUser.username}" (${targetUser.full_name}).`
      );
      setResetTargetReq(null);
      setResetTargetUser(null);
      setNewResetPass('');
      await refresh();
      setSuccessMsg(`Password baru untuk "${targetUser.username}" berhasil disimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset password.');
    } finally {
      setSavingReset(false);
    }
  };

  const handleRejectResetRequest = async (req: ApprovalRequest) => {
    if (
      !(await ecoConfirm({
        title: 'Tolak Permintaan Reset',
        message: `Tolak permintaan reset password untuk "${req.requested_by_name}"?`,
        confirmLabel: 'Ya, Tolak',
        variant: 'warning',
      }))
    )
      return;
    await dataRepository.update('approval_requests', req.id, {
      status: 'REJECTED',
      reviewed_by_user_id: currentUser?.id ?? null,
      reviewed_by_name: currentUser?.full_name ?? 'Super Admin',
      reviewed_at: new Date().toISOString(),
      review_note: 'Permintaan reset ditolak oleh Super Admin.',
    });
    await dataRepository.logActivity(
      'RESET_PASSWORD_REJECTED',
      `Menolak permintaan reset password untuk "${req.requested_by_name}".`
    );
    await refresh();
  };

  const handleDeleteSingleSecurityLog = async (log: ActivityLog) => {
    if (
      !(await ecoConfirm({
        title: 'Hapus Rekaman Keamanan',
        message: `Hapus rekaman lokasi & foto login milik "${log.actor_name}"?`,
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    setDeletingHistory(true);
    try {
      await dataRepository.update('activity_logs', log.id, {
        security_location: null,
        security_photo_data_url: null,
      });
      await refresh();
      setSuccessMsg('1 riwayat rekam login dengan lokasi dan foto berhasil dihapus.');
    } finally {
      setDeletingHistory(false);
    }
  };

  const handleClearAllSecurityLogs = async () => {
    if (securityLogs.length === 0) return;
    if (
      !(await ecoConfirm({
        title: 'Hapus Semua Riwayat Keamanan',
        message: `Hapus seluruh ${securityLogs.length} riwayat rekam login dengan lokasi dan foto? Log aktivitas login tetap tersimpan, hanya data foto & lokasinya yang dihapus.`,
        confirmLabel: 'Ya, Hapus Semua',
      }))
    ) {
      return;
    }
    setDeletingHistory(true);
    setError(null);
    try {
      await Promise.all(
        securityLogs.map((log) =>
          dataRepository.update('activity_logs', log.id, {
            security_location: null,
            security_photo_data_url: null,
          })
        )
      );
      await dataRepository.logActivity(
        'CLEAR_LOGIN_SECURITY_HISTORY',
        `Menghapus ${securityLogs.length} riwayat rekam login dengan lokasi dan foto.`
      );
      await refresh();
      setSuccessMsg(`Berhasil menghapus ${securityLogs.length} riwayat rekam login dengan lokasi dan foto.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus riwayat rekam login.');
    } finally {
      setDeletingHistory(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-whi-primary" />
            <span>Manajemen Pengguna</span>
          </h1>
          <p className="text-sm text-slate-500">
            Kelola akun Super Admin, Admin Unit, Admin Kelas, serta pengaturan keamanan login.
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Akun Pengguna</span>
          </button>
        )}
      </div>

      {/* Tab Navigasi Menu Pengguna */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            activeTab === 'users'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-emerald-50 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Daftar Pengguna ({users.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            activeTab === 'security'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-emerald-50 border border-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Keamanan Login</span>
          {pendingResetRequests.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {pendingResetRequests.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'users' && pendingResetRequests.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-900 font-semibold">
            <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Ada {pendingResetRequests.length} permintaan reset password dari Admin yang terkunci login.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            Lihat &amp; Buat Password Baru
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      {/* Modal Tambah / Edit Pengguna */}
      <EcoModal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editingUser ? `Edit Pengguna: ${editingUser.username}` : 'Tambah Akun Pengguna Baru'}
        subtitle="Atur profil, role akses, kelas binaan, dan password dalam satu jendela."
        icon={<ShieldCheck className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Username Login *
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="misal: admin_1ts_pa"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono lowercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Nama Ustadz / Pengurus"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {editingUser ? 'Password (ubah jika perlu)' : 'Password *'}
              </label>
              <div className="relative">
                <input
                  type={showFormPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={!editingUser}
                  minLength={6}
                  placeholder={editingUser ? 'Minimal 6 karakter' : 'Minimal 6 karakter'}
                  className="w-full rounded-lg border border-slate-300 pl-3 pr-9 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowFormPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showFormPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Akses *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {role === 'ADMIN_CLASS' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Kelas Binaan yang Diizinkan (satu kelas dapat diisi lebih dari 1 admin):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
                {classes.map((cls) => {
                  const checked = assignedClassIds.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-whi-soft border-whi-primary font-semibold text-whi-dark'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClassAssignment(cls.id)}
                        className="accent-whi-primary"
                      />
                      <span className="truncate">{cls.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-whi-primary"
            />
            <span>Akun Aktif (dapat login ke sistem)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm"
            >
              <X className="w-4 h-4" />
              <span>Batal</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary text-white text-sm font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Akun</span>
            </button>
          </div>
        </form>
      </EcoModal>

      {/* Tabel Daftar Pengguna */}
      {activeTab === 'users' && (
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">
                  <SortableHeader label="Username" active={sortKey === 'username'} dir={sortDir} onClick={() => toggleSort('username')} />
                </th>
                <th className="py-3 px-4">
                  <SortableHeader label="Nama Lengkap" active={sortKey === 'full_name'} dir={sortDir} onClick={() => toggleSort('full_name')} />
                </th>
                <th className="py-3 px-4">
                  <SortableHeader label="Role" active={sortKey === 'role'} dir={sortDir} onClick={() => toggleSort('role')} />
                </th>
                <th className="py-3 px-4">
                  <SortableHeader label="Cakupan Kelas" active={sortKey === 'classes_count'} dir={sortDir} onClick={() => toggleSort('classes_count')} />
                </th>
                <th className="py-3 px-4">Password</th>
                <th className="py-3 px-4">
                  <SortableHeader label="Status" active={sortKey === 'is_active'} dir={sortDir} onClick={() => toggleSort('is_active')} />
                </th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedUsers.map((u) => {
                const isRevealed = Boolean(revealedPassIds[u.id]);
                const hasPlain = Boolean(u.plain_password);
                const pendingReset = pendingResetByUserId.get(u.id);
                return (
                  <tr key={u.id} className="hover:bg-whi-soft/40">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{u.username}</span>
                        {pendingReset && (
                          <button
                            type="button"
                            onClick={() => openResetPasswordModal(pendingReset)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200"
                            title="Klik untuk membuat password baru"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Minta Reset</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{u.full_name}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                        <ShieldCheck className="w-3 h-3" />
                        {ROLE_LABELS[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {u.role === 'SUPER_ADMIN' || u.role === 'ADMIN_UNIT' ? (
                        <span className="italic text-slate-400">Semua Kelas</span>
                      ) : u.role === 'ADMIN_UNIT_PUTRA' ? (
                        <span className="italic text-sky-700">Unit Putra &amp; Campur</span>
                      ) : u.role === 'ADMIN_UNIT_PUTRI' ? (
                        <span className="italic text-pink-700">Unit Putri &amp; Campur</span>
                      ) : (u.assigned_class_ids ?? []).length === 0 ? (
                        '—'
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {(u.assigned_class_ids ?? []).map((cid) => (
                            <span
                              key={cid}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium"
                            >
                              {classMap.get(cid) ?? cid}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {hasPlain ? (
                        <div className="inline-flex items-center gap-1.5 font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                          <span>{isRevealed ? u.plain_password : '••••••••'}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPassIds((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                            }
                            className="p-0.5 text-slate-500 hover:text-slate-800"
                            title={isRevealed ? 'Sembunyikan Password' : 'Lihat Password'}
                          >
                            {isRevealed ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyPassword(u)}
                            className="p-0.5 text-slate-500 hover:text-whi-primary"
                            title="Salin Password"
                          >
                            {copiedId === u.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Terenkripsi (ubah via Edit)</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors ${
                          u.is_active
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-700 border-slate-300 hover:bg-slate-300'
                        }`}
                        title="Klik untuk mengaktifkan / menonaktifkan akun"
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openResetPasswordForUser(u)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold mr-1 ${
                          pendingReset
                            ? 'bg-amber-500 hover:bg-amber-600 text-white'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                        title="Reset Password Pengguna"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Reset Password</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(u)}
                        className="p-1.5 rounded-lg text-whi-primary hover:bg-whi-soft"
                        title="Edit Profil & Password"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {u.id !== 'user-super-admin' && u.username !== 'superadmin' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus Akun"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Tab Keamanan Login */}
      {activeTab === 'security' && (
        <div className="space-y-5">
          {/* 1. Pengaturan Batas Salah Password, Waktu Tunggu & Deteksi Lokasi/Kamera */}
          <form
            onSubmit={handleSaveSecuritySettings}
            className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4"
          >
            <div>
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-whi-primary" />
                <span>Pengaturan Keamanan Login Admin</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur batas kesalahan password, lama waktu tunggu blokir, serta deteksi lokasi &amp; foto kamera saat login.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maksimal Kesalahan Input Password (Kali)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={loginMaxAttempts}
                  onChange={(e) => setLoginMaxAttempts(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Jika user salah memasukkan password sebanyak {loginMaxAttempts || 3} kali berturut-turut, login akan dikunci sementara.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Durasi Waktu Tunggu Blokir (Detik)
                </label>
                <input
                  type="number"
                  min={5}
                  max={86400}
                  value={loginLockSeconds}
                  onChange={(e) => setLoginLockSeconds(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Setara {Math.floor((loginLockSeconds || 60) / 60)} menit {(loginLockSeconds || 60) % 60} detik. Saat terkunci, admin dapat mengklik tombol &quot;Minta Reset&quot; ke Super Admin.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Otomatis Logout Jika Tidak Aktif (Menit)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={idleLogoutMinutes}
                  onChange={(e) => setIdleLogoutMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {idleLogoutMinutes > 0
                    ? `Jika tidak ada aktivitas selama ${idleLogoutMinutes} menit, akun otomatis logout. Isi 0 untuk menonaktifkan.`
                    : 'Auto-logout saat idle sedang dinonaktifkan (0 menit).'}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Auto-Hapus Riwayat Rekam Login dengan Lokasi &amp; Foto Setiap (Hari)
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Rekaman lokasi &amp; foto yang lebih lama dari jumlah hari ini akan dihapus otomatis agar database tetap ringan (log aktivitas tetap tersimpan). Isi 0 untuk menonaktifkan.
                  </p>
                </div>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={loginHistoryRetentionDays}
                  onChange={(e) => setLoginHistoryRetentionDays(Number(e.target.value))}
                  className="w-28 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-center"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Nonaktif', days: 0 },
                  { label: '1 Hari', days: 1 },
                  { label: '3 Hari', days: 3 },
                  { label: '7 Hari', days: 7 },
                  { label: '14 Hari', days: 14 },
                  { label: '30 Hari', days: 30 },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setLoginHistoryRetentionDays(opt.days)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      loginHistoryRetentionDays === opt.days
                        ? 'bg-whi-primary text-white border-whi-primary'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-emerald-100 bg-emerald-50/50 cursor-pointer">
              <input
                type="checkbox"
                checked={loginRequireCapture}
                onChange={(e) => setLoginRequireCapture(e.target.checked)}
                className="mt-0.5 accent-whi-primary w-4 h-4"
              />
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-whi-primary" />
                  <span>Rekam login admin dengan lokasi dan foto otomatis saat login</span>
                </div>
                <p className="text-xs text-slate-600">
                  Saat aktif, setiap kali Admin melakukan login, sistem akan meminta izin lokasi &amp; kamera lalu mengambil foto dan titik GPS secara senyap (tanpa menampilkan tampilan kamera/GPS di layar login) dan menyimpannya ke log aktivitas login.
                </p>
              </div>
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSecurity}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold shadow-xs disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingSecurity ? 'Menyimpan...' : 'Simpan Pengaturan Keamanan'}</span>
              </button>
            </div>
          </form>

          {/* 2. Permintaan Reset Password dari Admin yang Terkunci */}
          <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-600" />
                  <span>Permintaan Reset Password Admin</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Daftar admin yang terkena batas waktu tunggu login dan mengklik &quot;Minta Reset&quot;.
                </p>
              </div>
            </div>

            {resetRequests.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                Belum ada permintaan reset password dari Admin.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Waktu</th>
                      <th className="py-2.5 px-3">Admin / Akun</th>
                      <th className="py-2.5 px-3">Keterangan</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {resetRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {new Date(req.created_at).toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {req.requested_by_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{req.description}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              req.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : req.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {req.status === 'PENDING'
                              ? 'Menunggu'
                              : req.status === 'APPROVED'
                                ? 'Selesai Direset'
                                : 'Ditolak'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {req.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openResetPasswordModal(req)}
                                className="px-2.5 py-1 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold"
                              >
                                Buat Password Baru
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectResetRequest(req)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                              >
                                Tolak
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {req.reviewed_by_name ? `Oleh ${req.reviewed_by_name}` : '—'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3. Riwayat Foto Kamera & Lokasi Login */}
          <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-sky-600" />
                  <span>Riwayat Rekam Login dengan Lokasi &amp; Foto ({securityLogs.length})</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Rekam jejak foto kamera dan koordinat GPS yang diambil otomatis saat login admin.
                </p>
              </div>
              {securityLogs.length > 0 && (
                <button
                  type="button"
                  disabled={deletingHistory}
                  onClick={handleClearAllSecurityLogs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Semua Riwayat</span>
                </button>
              )}
            </div>

            {securityLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                Belum ada riwayat foto kamera atau lokasi login yang tercatat.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl max-h-[420px] overflow-y-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">Waktu</th>
                      <th className="py-2.5 px-3">Admin</th>
                      <th className="py-2.5 px-3">Lokasi GPS</th>
                      <th className="py-2.5 px-3">Foto Kamera</th>
                      <th className="py-2.5 px-3 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {securityLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          <div>{log.actor_name}</div>
                          <div className="text-[11px] font-normal text-slate-500">{log.action_type}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          {log.security_location ? (
                            <a
                              href={`https://maps.google.com/?q=${log.security_location.lat},${log.security_location.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-mono hover:bg-sky-100"
                            >
                              <MapPin className="w-3 h-3" />
                              <span>
                                {log.security_location.lat}, {log.security_location.lng}
                              </span>
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Tidak tersedia</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {log.security_photo_data_url ? (
                            <button
                              type="button"
                              onClick={() => setPreviewSecurityLog(log)}
                              className="inline-flex items-center gap-2 px-2 py-1 rounded-lg border border-slate-200 hover:border-whi-primary bg-slate-50"
                            >
                              <img
                                src={log.security_photo_data_url}
                                alt="Foto Login"
                                className="w-9 h-7 object-cover rounded"
                              />
                              <span className="text-xs font-semibold text-slate-700">Lihat Foto</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Tidak tersedia</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            disabled={deletingHistory}
                            onClick={() => handleDeleteSingleSecurityLog(log)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            title="Hapus Riwayat Ini"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Buat Password Baru (Reset Password) */}
      <EcoModal
        open={Boolean(resetTargetReq || resetTargetUser)}
        onClose={() => {
          setResetTargetReq(null);
          setResetTargetUser(null);
        }}
        title="Reset Password Pengguna"
        subtitle={
          resetTargetUser
            ? `Akun: ${resetTargetUser.full_name} (${resetTargetUser.username})`
            : resetTargetReq
              ? `Permintaan reset login dari ${resetTargetReq.requested_by_name}`
              : ''
        }
        icon={<KeyRound className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password Baru (minimal 6 karakter)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showNewResetPass ? 'text' : 'password'}
                  value={newResetPass}
                  onChange={(e) => setNewResetPass(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Masukkan password baru..."
                  className="w-full rounded-lg border border-slate-300 pl-3 pr-9 py-2 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewResetPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showNewResetPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleGenerateRandomPassword}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                title="Buat Password Acak"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Acak</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setResetTargetReq(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingReset}
              className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
            >
              {savingReset ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </div>
        </form>
      </EcoModal>

      {/* Modal Preview Foto Keamanan Login */}
      <EcoModal
        open={Boolean(previewSecurityLog)}
        onClose={() => setPreviewSecurityLog(null)}
        title="Foto Keamanan Login"
        subtitle={
          previewSecurityLog
            ? `${previewSecurityLog.actor_name} • ${new Date(previewSecurityLog.created_at).toLocaleString('id-ID')}`
            : ''
        }
        icon={<Camera className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        {previewSecurityLog?.security_photo_data_url && (
          <div className="space-y-3">
            <img
              src={previewSecurityLog.security_photo_data_url}
              alt="Foto Login Admin"
              className="w-full rounded-xl border border-slate-200 object-contain max-h-80 bg-slate-900"
            />
            {previewSecurityLog.security_location && (
              <div className="flex items-center justify-between text-xs bg-sky-50 border border-sky-200 rounded-xl p-2.5 text-sky-900">
                <span className="font-mono">
                  GPS: {previewSecurityLog.security_location.lat},{' '}
                  {previewSecurityLog.security_location.lng}
                </span>
                <a
                  href={`https://maps.google.com/?q=${previewSecurityLog.security_location.lat},${previewSecurityLog.security_location.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold underline"
                >
                  Buka Peta
                </a>
              </div>
            )}
          </div>
        )}
      </EcoModal>
    </div>
  );
};
