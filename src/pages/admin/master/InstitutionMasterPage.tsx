import React, { useEffect, useState } from 'react';
import { Building2, Check } from 'lucide-react';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';

export const InstitutionMasterPage: React.FC = () => {
  const { institution, refresh } = useAppData();

  const [foundationName, setFoundationName] = useState('');
  const [foundationSk, setFoundationSk] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [address, setAddress] = useState('');
  const [footerText, setFooterText] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (institution) {
      setFoundationName(institution.foundation_name);
      setFoundationSk(institution.foundation_sk);
      setSchoolName(institution.school_name);
      setAddress(institution.address);
      setFooterText(institution.footer_signature_text);
    }
  }, [institution]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institution) return;
    await dataRepository.update('institutions', institution.id, {
      foundation_name: foundationName.trim().toUpperCase(),
      foundation_sk: foundationSk.trim().toUpperCase(),
      school_name: schoolName.trim().toUpperCase(),
      address: address.trim(),
      footer_signature_text: footerText.trim(),
    });
    await dataRepository.logActivity('UPDATE_INSTITUTION', 'Memperbarui profil Identitas Lembaga & Yayasan.');
    setSavedMsg('Profil lembaga berhasil disimpan.');
    await refresh();
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-whi-primary" />
          <span>Identitas Lembaga & Yayasan</span>
        </h1>
        <p className="text-sm text-slate-500">
          Acuan resmi untuk Kop, Cover, dan Footer seluruh dokumen Rapor Digital (Rapdig).
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-emerald-100 p-6 shadow-xs space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Yayasan *</label>
          <input
            type="text"
            value={foundationName}
            onChange={(e) => setFoundationName(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nomor SK Kemenkumham *
          </label>
          <input
            type="text"
            value={foundationSk}
            onChange={(e) => setFoundationSk(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nama Lembaga Madrasah Diniyah *
          </label>
          <input
            type="text"
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap *</label>
          <textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Teks Footer Rapor Digital *
          </label>
          <input
            type="text"
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold"
        >
          <Check className="w-4 h-4" />
          <span>Simpan Perubahan</span>
        </button>
      </form>
    </div>
  );
};
