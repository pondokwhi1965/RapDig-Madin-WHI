import React, { useMemo, useRef, useState } from 'react';
import { Activity, Camera, Filter, MapPin, Search, Trash2, User as UserIcon } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { useAuth } from '../../../context/AuthContext';
import { dataRepository } from '../../../repositories';
import { BulkDeleteProgressModal } from '../../../components/shared/BulkDeleteProgressModal';
import { EcoModal } from '../../../components/shared/EcoModal';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';
import type { ActivityLog } from '../../../types';

export const ActivityLogPage: React.FC = () => {
  const { role } = useAuth();
  const { activityLogs, users, refresh } = useAppData();
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('ALL');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [previewLog, setPreviewLog] = useState<ActivityLog | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmMode, setConfirmMode] = useState<'selected' | 'all' | null>(null);
  const [deleteProgress, setDeleteProgress] = useState<{
    open: boolean;
    current: number;
    total: number;
    label: string;
    cancelling: boolean;
  }>({ open: false, current: 0, total: 0, label: '', cancelling: false });
  const cancelDeleteRef = useRef(false);
  const { sortKey, sortDir, toggleSort } = useTableSort<
    'created_at' | 'actor_name' | 'action_type' | 'description'
  >('created_at', 'desc');

  const distinctActions = useMemo(
    () => Array.from(new Set(activityLogs.map((l) => l.action_type))).sort(),
    [activityLogs]
  );

  const actorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.id, `${u.full_name} (${u.username})`);
    }
    for (const l of activityLogs) {
      if (l.user_id && !map.has(l.user_id)) {
        map.set(l.user_id, l.actor_name);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [users, activityLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((l) => {
      if (selectedUserFilter !== 'ALL') {
        if (selectedUserFilter === 'SYSTEM_ANON') {
          if (l.user_id !== null) return false;
        } else if (l.user_id !== selectedUserFilter) {
          return false;
        }
      }
      if (selectedActionFilter !== 'ALL' && l.action_type !== selectedActionFilter) {
        return false;
      }
      if (q) {
        const hit =
          l.actor_name.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.action_type.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [activityLogs, selectedUserFilter, selectedActionFilter, search]);

  const selectedLogs = useMemo(
    () => filteredLogs.filter((l) => selectedIds.has(l.id)),
    [filteredLogs, selectedIds]
  );
  const allFilteredSelected =
    filteredLogs.length > 0 && filteredLogs.every((l) => selectedIds.has(l.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLogs.map((l) => l.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSingleLog = async (log: ActivityLog) => {
    if (!isSuperAdmin) return;
    if (!window.confirm(`Hapus catatan log "${log.action_type}" oleh ${log.actor_name}?`)) return;
    setDeleting(true);
    try {
      await dataRepository.delete('activity_logs', log.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(log.id);
        return next;
      });
      await refresh();
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (!isSuperAdmin || !confirmMode) return;
    const targets = confirmMode === 'selected' ? selectedLogs : filteredLogs;
    if (targets.length === 0) {
      setConfirmMode(null);
      return;
    }

    setConfirmMode(null);
    setDeleting(true);
    cancelDeleteRef.current = false;
    setDeleteProgress({
      open: true,
      current: 0,
      total: targets.length,
      label: '',
      cancelling: false,
    });

    try {
      const BATCH_SIZE = 20;
      let done = 0;
      for (let i = 0; i < targets.length; i += BATCH_SIZE) {
        if (cancelDeleteRef.current) break;
        const batch = targets.slice(i, i + BATCH_SIZE);
        setDeleteProgress((p) => ({
          ...p,
          label: `${batch[0].action_type} (${batch[0].actor_name})`,
        }));
        await Promise.all(batch.map((log) => dataRepository.delete('activity_logs', log.id)));
        done += batch.length;
        setDeleteProgress((p) => ({ ...p, current: done }));
      }
      setSelectedIds(new Set());
      await refresh();
    } finally {
      setDeleting(false);
      setDeleteProgress({ open: false, current: 0, total: 0, label: '', cancelling: false });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-whi-primary" />
            <span>Log Aktivitas Sistem</span>
          </h1>
          <p className="text-sm text-slate-500">
            Rekam jejak seluruh perubahan data, persetujuan, penguncian nilai, dan aktivitas pengguna.
          </p>
        </div>
        {isSuperAdmin && filteredLogs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedLogs.length > 0 && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmMode('selected')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Terpilih ({selectedLogs.length})</span>
              </button>
            )}
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmMode('all')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Semua ({filteredLogs.length})</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari deskripsi aktivitas..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="relative flex items-center">
            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={selectedUserFilter}
              onChange={(e) => setSelectedUserFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="ALL">Semua Pengguna ({activityLogs.length})</option>
              {actorOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
              <option value="SYSTEM_ANON">Anonim / Gagal Login</option>
            </select>
          </div>

          <div className="relative flex items-center">
            <Filter className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={selectedActionFilter}
              onChange={(e) => setSelectedActionFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="ALL">Semua Jenis Aksi</option>
              {distinctActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[600px] overflow-y-auto border border-slate-100 rounded-xl">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 sticky top-0">
              <tr>
                {isSuperAdmin && (
                  <th className="py-2.5 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="accent-whi-primary w-4 h-4 cursor-pointer"
                      aria-label="Pilih semua log"
                    />
                  </th>
                )}
                <th className="py-2.5 px-3">
                  <SortableHeader label="Waktu" active={sortKey === 'created_at'} dir={sortDir} onClick={() => toggleSort('created_at')} />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader label="Pengguna" active={sortKey === 'actor_name'} dir={sortDir} onClick={() => toggleSort('actor_name')} />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader label="Aksi" active={sortKey === 'action_type'} dir={sortDir} onClick={() => toggleSort('action_type')} />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader label="Keterangan" active={sortKey === 'description'} dir={sortDir} onClick={() => toggleSort('description')} />
                </th>
                {isSuperAdmin && <th className="py-2.5 px-3 text-right">Hapus</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 6 : 4} className="py-8 text-center text-slate-500">
                    Belum ada catatan aktivitas yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                sortRowsBy(filteredLogs, sortDir, (l) => l[sortKey]).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    {isSuperAdmin && (
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(log.id)}
                          onChange={() => toggleSelectOne(log.id)}
                          className="accent-whi-primary w-4 h-4 cursor-pointer"
                          aria-label={`Pilih log ${log.action_type}`}
                        />
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap font-mono text-xs">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {log.actor_name}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px]">
                        {log.action_type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <div>{log.description}</div>
                      {(log.security_location || log.security_photo_data_url) && (
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {log.security_location && (
                            <a
                              href={`https://maps.google.com/?q=${log.security_location.lat},${log.security_location.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-mono hover:bg-sky-100"
                            >
                              <MapPin className="w-3 h-3" />
                              <span>
                                Lokasi: {log.security_location.lat}, {log.security_location.lng}
                              </span>
                            </a>
                          )}
                          {log.security_photo_data_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewLog(log)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold hover:bg-emerald-100"
                            >
                              <Camera className="w-3 h-3" />
                              <span>Foto Kamera</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => handleDeleteSingleLog(log)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          title="Hapus Log Ini"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <EcoModal
        open={Boolean(previewLog)}
        onClose={() => setPreviewLog(null)}
        title="Foto Keamanan Login"
        subtitle={
          previewLog
            ? `${previewLog.actor_name} • ${new Date(previewLog.created_at).toLocaleString('id-ID')}`
            : ''
        }
        icon={<Camera className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        {previewLog?.security_photo_data_url && (
          <div className="space-y-3">
            <img
              src={previewLog.security_photo_data_url}
              alt="Foto Login"
              className="w-full rounded-xl border border-slate-200 object-contain max-h-80 bg-slate-900"
            />
            {previewLog.security_location && (
              <div className="flex items-center justify-between text-xs bg-sky-50 border border-sky-200 rounded-xl p-2.5 text-sky-900">
                <span className="font-mono">
                  GPS: {previewLog.security_location.lat}, {previewLog.security_location.lng}
                </span>
                <a
                  href={`https://maps.google.com/?q=${previewLog.security_location.lat},${previewLog.security_location.lng}`}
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
      <EcoModal
        open={Boolean(confirmMode)}
        onClose={() => setConfirmMode(null)}
        title={confirmMode === 'selected' ? 'Hapus Log Terpilih' : 'Hapus Semua Log'}
        subtitle={
          confirmMode === 'selected'
            ? `${selectedLogs.length} catatan log terpilih akan dihapus`
            : `${filteredLogs.length} catatan log sesuai filter saat ini akan dihapus`
        }
        icon={<Trash2 className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Apakah Anda yakin ingin menghapus{' '}
            <strong>
              {confirmMode === 'selected' ? selectedLogs.length : filteredLogs.length}
            </strong>{' '}
            catatan log aktivitas sekaligus? Tindakan ini tidak dapat dibatalkan.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setConfirmMode(null)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmBulkDelete}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {deleting ? 'Menghapus...' : 'Ya, Hapus Sekaligus'}
            </button>
          </div>
        </div>
      </EcoModal>

      <BulkDeleteProgressModal
        open={deleteProgress.open}
        title="Menghapus Log Aktivitas"
        current={deleteProgress.current}
        total={deleteProgress.total}
        currentLabel={deleteProgress.label}
        cancelling={deleteProgress.cancelling}
        onCancel={() => {
          cancelDeleteRef.current = true;
          setDeleteProgress((p) => ({ ...p, cancelling: true }));
        }}
      />
    </div>
  );
};
