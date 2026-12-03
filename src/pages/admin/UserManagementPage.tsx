import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { dataRepository } from '../../repositories';
import type { User, UserRole } from '../../types';
import { hashPassword } from '../../utils/crypto';
import { toUppercaseName } from '../../utils/validators';

export const UserManagementPage: React.FC = () => {
  const { users, classes, activityLogs, refresh } = useAppData();

  const [activeTab, setActiveTab] = useState<'users' | 'logs'>('users');
  const [logSearch, setLogSearch] = useState('');
  const [logActionFilter, setLogActionFilter] = useState('ALL');

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('ADMIN_CLASS');
  const [assignedClassIds, setAssignedClassIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const openNewForm = () => {
    setEditingUser(null);
    setUsername('');
    setFullName('');
    setPassword('');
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
    setPassword('');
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
    const cleanFullName = toUppercaseName(fullName);

    if (!cleanUsername || !cleanFullName) {
      setError('Username dan Nama Lengkap wajib diisi.');
      return;
    }
    if (!editingUser && password.length < 6) {
      setError('Password awal minimal 6 karakter.');
      return;
    }
    if (role === 'ADMIN_CLASS' && assignedClassIds.length === 0) {
      setError('Admin Kelas wajib ditugaskan minimal ke 1 kelas.');
      return;
    }

    try {
      if (editingUser) {
        await dataRepository.update('users', editingUser.id, {
          username: cleanUsername,
          full_name: cleanFullName,
          role,
          assigned_class_ids: role === 'ADMIN_CLASS' ? assignedClassIds : null,
          is_active: isActive,
        });
        await dataRepository.logActivity('UPDATE_USER', `Memperbarui akun "${cleanUsername}" (${role}).`);
        setSuccessMsg(`Akun "${cleanUsername}" berhasil diperbarui.`);
      } else {
        const password_hash = await hashPassword(password);
        await dataRepository.create('users', {
          username: cleanUsername,
          password_hash,
          full_name: cleanFullName,
          role,
          assigned_class_ids: role === 'ADMIN_CLASS' ? assignedClassIds : null,
          is_active: isActive,
        });
        await dataRepository.logActivity('CREATE_USER', `Menambahkan akun "${cleanUsername}" (${role}).`);
        setSuccessMsg(`Akun "${cleanUsername}" berhasil dibuat.`);
      }
      setShowForm(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    const password_hash = await hashPassword(newPassword);
    await dataRepository.update('users', resetTarget.id, { password_hash });
    await dataRepository.logActivity('RESET_PASSWORD', `Mereset password akun "${resetTarget.username}".`);
    setSuccessMsg(`Password untuk "${resetTarget.username}" berhasil direset.`);
    setResetTarget(null);
    setNewPassword('');
    await refresh();
  };

  const handleDelete = async (u: User) => {
    if (u.username === 'admin') {
      setError('Akun Super Admin bawaan tidak dapat dihapus.');
      return;
    }
    if (!window.confirm(`Hapus akun "${u.username}"?`)) return;
    await dataRepository.delete('users', u.id);
    await dataRepository.logActivity('DELETE_USER', `Menghapus akun "${u.username}".`);
    await refresh();
  };

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const distinctActions = useMemo(
    () => Array.from(new Set(activityLogs.map((l) => l.action_type))).sort(),
    [activityLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return activityLogs.filter((l) => {
      if (logActionFilter !== 'ALL' && l.action_type !== logActionFilter) return false;
      if (q) {
        const matchActor = l.actor_name.toLowerCase().includes(q);
        const matchDesc = l.description.toLowerCase().includes(q);
        const matchAction = l.action_type.toLowerCase().includes(q);
        if (!matchActor && !matchDesc && !matchAction) return false;
      }
      return true;
    });
  }, [activityLogs, logSearch, logActionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-whi-primary" />
            <span>Manajemen Pengguna & Log Aktivitas</span>
          </h1>
          <p className="text-sm text-slate-500">
            Kelola akun Super Admin dan Admin Kelas serta pantau jejak audit aktivitas sistem.
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Akun Admin</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'users'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>1. Akun Admin ({users.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'logs'
              ? 'bg-whi-primary text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-whi-soft'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>2. Log Aktivitas ({activityLogs.length})</span>
        </button>
      </div>

      {activeTab === 'users' && (
        <div className="space-y-6">

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-800">
            {editingUser ? `Edit Akun: ${editingUser.username}` : 'Tambah Akun Baru'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="misal: admin_1mts"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap (Otomatis KAPITAL) *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value.toUpperCase())}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                placeholder="UST. AHMAD FAUZI"
              />
            </div>

            {!editingUser && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Awal (min. 6 karakter) *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran (Role) *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ADMIN_CLASS">Admin Kelas (Khusus Kelas Binaan)</option>
                <option value="SUPER_ADMIN">Super Admin (Akses Penuh)</option>
              </select>
            </div>
          </div>

          {role === 'ADMIN_CLASS' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Kelas yang Ditugaskan (bisa pilih lebih dari satu) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {classes.map((cls) => {
                  const checked = assignedClassIds.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm ${
                        checked
                          ? 'bg-whi-soft border-whi-primary text-whi-dark font-medium'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClassAssignment(cls.id)}
                        className="accent-whi-primary"
                      />
                      <span>{cls.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-whi-primary"
            />
            <span>Akun Aktif (dapat login)</span>
          </label>

          <div className="flex items-center gap-2 pt-2">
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

      {resetTarget && (
        <form
          onSubmit={handleResetPassword}
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs font-semibold text-amber-900 mb-1">
              Reset Password untuk "{resetTarget.username}"
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Masukkan password baru (min. 6 karakter)"
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold"
            >
              Simpan Password
            </button>
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-3 py-2 rounded-lg border border-amber-300 text-amber-900 text-sm"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-emerald-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Kelas Binaan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-whi-soft/40">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                    {u.username}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{u.full_name}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        u.role === 'SUPER_ADMIN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {u.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin Kelas'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {u.role === 'SUPER_ADMIN'
                      ? 'Semua Kelas'
                      : (u.assigned_class_ids ?? []).map((id) => classMap.get(id) ?? id).join(', ') ||
                        '—'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(u)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                      title="Edit akun"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword('');
                      }}
                      className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                      title="Reset password"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    {u.username !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Hapus akun"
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
      )}

      {activeTab === 'logs' && (
        <div className="bg-white rounded-xl border border-emerald-100 p-4 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cari aktor, jenis aksi, atau deskripsi..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <select
              value={logActionFilter}
              onChange={(e) => setLogActionFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">Semua Jenis Aksi</option>
              {distinctActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => refresh()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 bg-whi-soft text-whi-dark text-xs font-semibold hover:bg-emerald-100"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Segarkan</span>
            </button>
          </div>

          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3 w-44">Waktu</th>
                  <th className="py-2.5 px-3 w-44">Aktor</th>
                  <th className="py-2.5 px-3 w-40">Jenis Aksi</th>
                  <th className="py-2.5 px-3">Keterangan Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Belum ada catatan aktivitas yang cocok.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-whi-soft/30">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{log.actor_name}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-whi-soft text-whi-dark font-mono text-[11px] font-semibold">
                          {log.action_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{log.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
