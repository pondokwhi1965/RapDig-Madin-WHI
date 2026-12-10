import React, { useState } from 'react';
import { Check, Plus, Trash2, UserCheck, X } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { ecoConfirm } from '../../../components/shared/EcoDialog';
import type { HomeroomTeacher } from '../../../types';

export const HomeroomMasterPage: React.FC = () => {
  const { activePeriod, classes, homeroomTeachers, refresh } = useAppData();

  const [showForm, setShowForm] = useState(false);
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [teacherName, setTeacherName] = useState('');

  const periodHomerooms = homeroomTeachers.filter((h) => h.period_id === activePeriod?.id);
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriod || !classId || !teacherName.trim()) return;

    await dataRepository.create('homeroom_teachers', {
      class_id: classId,
      teacher_name: teacherName.trim().toUpperCase(),
      period_id: activePeriod.id,
      is_active: true,
    });
    await dataRepository.logActivity('CREATE_HOMEROOM', `Menetapkan Wali Kelas ${teacherName.trim().toUpperCase()}.`);
    setShowForm(false);
    await refresh();
  };

  const toggleActive = async (h: HomeroomTeacher) => {
    await dataRepository.update('homeroom_teachers', h.id, { is_active: !h.is_active });
    await dataRepository.logActivity(
      'TOGGLE_HOMEROOM',
      `Mengubah status Wali Kelas menjadi ${!h.is_active ? 'Aktif' : 'Nonaktif'}.`
    );
    await refresh();
  };

  const handleDelete = async (h: HomeroomTeacher) => {
    if (
      !(await ecoConfirm({
        title: 'Hapus Wali Kelas',
        message: 'Hapus pemetaan wali kelas ini?',
        confirmLabel: 'Ya, Hapus',
      }))
    )
      return;
    await dataRepository.delete('homeroom_teachers', h.id);
    await refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-whi-primary" />
            <span>Data Wali Kelas (Opsional)</span>
          </h1>
          <p className="text-sm text-slate-500">
            Pemetaan Wali Kelas untuk periode aktif dengan sakelar Aktif / Nonaktif.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setClassId(classes[0]?.id ?? '');
            setTeacherName('');
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#0f4624] hover:to-[#229548] text-white text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Wali Kelas</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-800">Tetapkan Wali Kelas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                Nama Wali Kelas *
              </label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value.toUpperCase())}
                required
                placeholder="Contoh: UST. AHMAD MANSUR"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-whi-accent/40 focus:border-whi-primary"
              />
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

      <div className="bg-white rounded-xl border border-emerald-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Kelas</th>
              <th className="py-3 px-4">Nama Wali Kelas</th>
              <th className="py-3 px-4">Sakelar Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {periodHomerooms.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-500">
                  Belum ada Wali Kelas yang ditetapkan pada periode aktif.
                </td>
              </tr>
            ) : (
              periodHomerooms.map((h) => (
                <tr key={h.id} className="hover:bg-whi-soft/40">
                  <td className="py-3 px-4 font-medium text-slate-800">
                    {classMap.get(h.class_id) ?? h.class_id}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {h.teacher_name || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleActive(h)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                        h.is_active
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {h.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(h)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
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
