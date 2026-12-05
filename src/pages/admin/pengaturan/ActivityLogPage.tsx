import React, { useMemo, useState } from 'react';
import { Activity, Filter, Search, User as UserIcon } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';

export const ActivityLogPage: React.FC = () => {
  const { activityLogs, users } = useAppData();

  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('ALL');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Activity className="w-6 h-6 text-whi-primary" />
          <span>Log Aktivitas Sistem</span>
        </h1>
        <p className="text-sm text-slate-500">
          Rekam jejak seluruh perubahan data, persetujuan, penguncian nilai, dan aktivitas pengguna.
        </p>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    Belum ada catatan aktivitas yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                sortRowsBy(filteredLogs, sortDir, (l) => l[sortKey]).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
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
                    <td className="py-2.5 px-3 text-slate-700">{log.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
