import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { dataRepository } from '../../repositories';
import { EcoModal } from '../../components/shared/EcoModal';
import { SortableHeader } from '../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';
import type { User, UserRole } from '../../types';
import { hashPassword } from '../../utils/crypto';
import { ROLE_LABELS } from '../../utils/roleHelper';

const ALL_ROLES: UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN_UNIT',
  'ADMIN_UNIT_PUTRA',
  'ADMIN_UNIT_PUTRI',
  'ADMIN_CLASS',
];

export const UserManagementPage: React.FC = () => {
  const { users, classes, refresh } = useAppData();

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
    if (!window.confirm(`Hapus akun "${u.username}"?`)) return;
    await dataRepository.delete('users', u.id);
    await dataRepository.logActivity('DELETE_USER', `Menghapus akun "${u.username}".`);
    await refresh();
  };

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-whi-primary" />
            <span>Manajemen Pengguna</span>
          </h1>
          <p className="text-sm text-slate-500">
            Kelola akun Super Admin, Admin Unit (Semua/Putra/Putri), dan multi-Admin Kelas.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Akun Pengguna</span>
        </button>
      </div>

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
                return (
                  <tr key={u.id} className="hover:bg-whi-soft/40">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                      {u.username}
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
                    <td className="py-3 px-4 text-right space-x-1">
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
    </div>
  );
};
