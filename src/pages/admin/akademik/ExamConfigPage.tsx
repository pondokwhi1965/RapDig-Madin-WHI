import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Info,
  ListChecks,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_EXAM_COMPONENTS,
  DEFAULT_PREDICATE_RULES,
  DEFAULT_TARGET_ASPECTS_CONFIG,
} from '../../../constants';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type {
  CalculationMode,
  ExamComponentConfig,
  PredicateRule,
  SubjectDisplayMode,
  TargetAspectConfig,
} from '../../../types';
import { calculateFinalScore, resolvePredicate } from '../../../utils/gradeCalculator';

export const ExamConfigPage: React.FC = () => {
  const { role } = useAuth();
  const { activePeriod, allExamSettings, subjectGrades, reportRecords, layoutSettings, refreshEntities } =
    useAppData();
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const currentPeriodSetting =
    allExamSettings.find((e) => e.period_id === activePeriod?.id) ?? null;

  const [mode, setMode] = useState<CalculationMode>('AVERAGE');
  const [components, setComponents] = useState<ExamComponentConfig[]>(DEFAULT_EXAM_COMPONENTS);
  const [predicateRules, setPredicateRules] = useState<PredicateRule[]>(DEFAULT_PREDICATE_RULES);
  const [showInTranscript, setShowInTranscript] = useState(true);
  const [subjectDisplayMode, setSubjectDisplayMode] = useState<SubjectDisplayMode>('BOTH');
  const [enableRedThreshold, setEnableRedThreshold] = useState(true);
  const [redThreshold, setRedThreshold] = useState<number>(50);
  const [enableScoreVisibilityControl, setEnableScoreVisibilityControl] = useState(false);
  const [hiddenScoreColor, setHiddenScoreColor] = useState<'GRAY' | 'RED'>('GRAY');
  const [hiddenScoreDisplay, setHiddenScoreDisplay] = useState<'DASH' | 'ZERO'>('DASH');
  const [hiddenScoreCalculation, setHiddenScoreCalculation] = useState<'INCLUDE' | 'EXCLUDE' | 'ZERO'>('INCLUDE');
  const [showExamCardInReport, setShowExamCardInReport] = useState(false);
  const [takenCardReportMode, setTakenCardReportMode] = useState<'SHOW_NUMBER' | 'HIDE_STATUS'>(
    'SHOW_NUMBER'
  );
  const [showUncollectedCardLabel, setShowUncollectedCardLabel] = useState(false);
  const [uncollectedHiddenComponents, setUncollectedHiddenComponents] = useState<string[]>([]);
  const [targetAspects, setTargetAspects] = useState<TargetAspectConfig[]>(
    DEFAULT_TARGET_ASPECTS_CONFIG
  );
  const [newTargetLabel, setNewTargetLabel] = useState('');

  // Tambah komponen baru
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (currentPeriodSetting) {
      setMode(currentPeriodSetting.calculation_mode);
      setComponents(
        [...currentPeriodSetting.components].sort((a, b) => a.sort_order - b.sort_order)
      );
      setPredicateRules([...currentPeriodSetting.predicate_rules]);
      setShowInTranscript(currentPeriodSetting.show_components_in_transcript ?? true);
      setSubjectDisplayMode(currentPeriodSetting.subject_display_mode ?? 'BOTH');
      setEnableRedThreshold(currentPeriodSetting.red_score_threshold !== null);
      setRedThreshold(currentPeriodSetting.red_score_threshold ?? 50);
      setEnableScoreVisibilityControl(currentPeriodSetting.enable_score_visibility_control ?? false);
      setHiddenScoreColor(currentPeriodSetting.hidden_score_color ?? 'GRAY');
      setHiddenScoreDisplay(currentPeriodSetting.hidden_score_display ?? 'DASH');
      setHiddenScoreCalculation(currentPeriodSetting.hidden_score_calculation ?? 'INCLUDE');
      setShowExamCardInReport(currentPeriodSetting.show_exam_card_in_report ?? false);
      setTakenCardReportMode(currentPeriodSetting.taken_card_report_mode ?? 'SHOW_NUMBER');
      setShowUncollectedCardLabel(currentPeriodSetting.show_uncollected_card_label ?? false);
      setUncollectedHiddenComponents(
        currentPeriodSetting.uncollected_card_hidden_components ?? []
      );
    } else {
      const fallback = allExamSettings[0];
      setMode(fallback?.calculation_mode ?? 'AVERAGE');
      setComponents(
        fallback
          ? [...fallback.components].sort((a, b) => a.sort_order - b.sort_order)
          : DEFAULT_EXAM_COMPONENTS
      );
      setPredicateRules(fallback ? [...fallback.predicate_rules] : DEFAULT_PREDICATE_RULES);
      setShowInTranscript(fallback?.show_components_in_transcript ?? true);
      setSubjectDisplayMode(fallback?.subject_display_mode ?? 'BOTH');
      setEnableRedThreshold(fallback?.red_score_threshold !== null);
      setRedThreshold(fallback?.red_score_threshold ?? 50);
      setEnableScoreVisibilityControl(fallback?.enable_score_visibility_control ?? false);
      setHiddenScoreColor(fallback?.hidden_score_color ?? 'GRAY');
      setHiddenScoreDisplay(fallback?.hidden_score_display ?? 'DASH');
      setHiddenScoreCalculation(fallback?.hidden_score_calculation ?? 'INCLUDE');
      setShowExamCardInReport(fallback?.show_exam_card_in_report ?? false);
      setTakenCardReportMode(fallback?.taken_card_report_mode ?? 'SHOW_NUMBER');
      setShowUncollectedCardLabel(fallback?.show_uncollected_card_label ?? false);
      setUncollectedHiddenComponents(fallback?.uncollected_card_hidden_components ?? []);
    }
  }, [currentPeriodSetting, allExamSettings, activePeriod?.id]);

  useEffect(() => {
    if (layoutSettings?.target_aspects_config) {
      setTargetAspects(
        [...layoutSettings.target_aspects_config].sort((a, b) => a.sort_order - b.sort_order)
      );
    }
  }, [layoutSettings]);

  const builtinTargetKeys = new Set(['tashihul_qur_an', 'kitab', 'hafalan', 'keamanan', 'kehadiran']);

  const moveTargetAspect = (index: number, delta: -1 | 1) => {
    if (!isSuperAdmin) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= targetAspects.length) return;
    const copy = [...targetAspects];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setTargetAspects(copy.map((item, i) => ({ ...item, sort_order: i + 1 })));
  };

  const handleAddTargetAspect = () => {
    if (!isSuperAdmin) return;
    const label = newTargetLabel.trim();
    if (!label) {
      setError('Label Aspek Target baru wajib diisi.');
      return;
    }
    const baseKey = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'aspek';
    let key = baseKey;
    let suffix = 2;
    while (targetAspects.some((a) => a.key === key)) {
      key = `${baseKey}_${suffix}`;
      suffix += 1;
    }
    setTargetAspects((prev) => [
      ...prev,
      { key, label, visible: true, sort_order: prev.length + 1 },
    ]);
    setNewTargetLabel('');
    setError(null);
  };

  const activeComponents = components.filter((c) => c.active);
  const totalActiveWeight = activeComponents.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

  const toggleComponentActive = (code: string) => {
    if (!isSuperAdmin) return;
    setComponents((prev) =>
      prev.map((c) => (c.code === code ? { ...c, active: !c.active } : c))
    );
  };

  const updateComponentField = (
    code: string,
    field: 'label' | 'weight',
    value: string | number
  ) => {
    if (!isSuperAdmin) return;
    setComponents((prev) =>
      prev.map((c) => (c.code === code ? { ...c, [field]: value } : c))
    );
  };

  const moveComponent = (index: number, direction: -1 | 1) => {
    if (!isSuperAdmin) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= components.length) return;
    const copy = [...components];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    setComponents(copy.map((c, idx) => ({ ...c, sort_order: idx + 1 })));
  };

  const handleAddComponent = () => {
    if (!isSuperAdmin) return;
    setError(null);
    const cleanCode = newCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_');
    const cleanLabel = newLabel.trim();
    if (!cleanCode || !cleanLabel) {
      setError('Kode dan Nama Komponen ujian wajib diisi.');
      return;
    }
    if (components.some((c) => c.code === cleanCode)) {
      setError(`Komponen dengan kode "${cleanCode}" sudah ada.`);
      return;
    }
    setComponents((prev) => [
      ...prev,
      {
        code: cleanCode,
        label: cleanLabel,
        weight: 0,
        active: true,
        sort_order: prev.length + 1,
      },
    ]);
    setNewCode('');
    setNewLabel('');
  };

  const handleRemoveComponent = (code: string) => {
    if (!isSuperAdmin) return;
    setComponents((prev) =>
      prev
        .filter((c) => c.code !== code)
        .map((c, idx) => ({ ...c, sort_order: idx + 1 }))
    );
  };

  const updateRule = (
    idx: number,
    field: keyof PredicateRule,
    value: string | number
  ) => {
    if (!isSuperAdmin) return;
    setPredicateRules((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  const addRule = () => {
    if (!isSuperAdmin) return;
    setPredicateRules((prev) => [...prev, { min: 0, max: 0, grade: '', desc: '' }]);
  };

  const removeRule = (idx: number) => {
    if (!isSuperAdmin) return;
    setPredicateRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !activePeriod) return;
    setError(null);
    setSuccessMsg(null);

    if (activeComponents.length === 0) {
      setError('Minimal harus ada 1 komponen ujian yang aktif.');
      return;
    }

    if (mode === 'WEIGHTED' && Math.round(totalActiveWeight * 100) / 100 !== 100) {
      setError(
        `Pada mode Bobot Persentase, total bobot seluruh komponen aktif wajib sama dengan 100% (saat ini: ${totalActiveWeight}%).`
      );
      return;
    }

    if (predicateRules.length === 0) {
      setError('Minimal harus ada 1 aturan rentang predikat.');
      return;
    }

    for (const r of predicateRules) {
      if (!r.grade.trim() || !r.desc.trim() || r.min > r.max || r.min < 0 || r.max > 100) {
        setError(
          'Periksa kembali aturan predikat: rentang min–max harus valid (0–100, min <= max) serta huruf dan keterangan tidak boleh kosong.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      const normalizedComponents = components.map((c, idx) => ({
        ...c,
        weight: Number(c.weight) || 0,
        sort_order: idx + 1,
      }));
      const normalizedRules = predicateRules.map((r) => ({
        min: Number(r.min),
        max: Number(r.max),
        grade: r.grade.trim().toUpperCase(),
        desc: r.desc.trim(),
      }));

      const normalizedRedThreshold = enableRedThreshold
        ? Math.max(0, Math.min(100, Number(redThreshold) || 0))
        : null;

      if (currentPeriodSetting) {
        await dataRepository.update('exam_settings', currentPeriodSetting.id, {
          calculation_mode: mode,
          components: normalizedComponents,
          predicate_rules: normalizedRules,
          show_components_in_transcript: showInTranscript,
          subject_display_mode: subjectDisplayMode,
          red_score_threshold: normalizedRedThreshold,
          enable_score_visibility_control: enableScoreVisibilityControl,
          hidden_score_color: hiddenScoreColor,
          hidden_score_display: hiddenScoreDisplay,
          hidden_score_calculation: hiddenScoreCalculation,
          show_exam_card_in_report: showExamCardInReport,
          taken_card_report_mode: takenCardReportMode,
          show_uncollected_card_label: showUncollectedCardLabel,
          uncollected_card_hidden_components: uncollectedHiddenComponents,
        });
      } else {
        await dataRepository.create('exam_settings', {
          period_id: activePeriod.id,
          calculation_mode: mode,
          components: normalizedComponents,
          predicate_rules: normalizedRules,
          show_components_in_transcript: showInTranscript,
          subject_display_mode: subjectDisplayMode,
          red_score_threshold: normalizedRedThreshold,
          enable_score_visibility_control: enableScoreVisibilityControl,
          hidden_score_color: hiddenScoreColor,
          hidden_score_display: hiddenScoreDisplay,
          hidden_score_calculation: hiddenScoreCalculation,
          show_exam_card_in_report: showExamCardInReport,
          taken_card_report_mode: takenCardReportMode,
          show_uncollected_card_label: showUncollectedCardLabel,
          uncollected_card_hidden_components: uncollectedHiddenComponents,
        });
      }

      // Simpan susunan & label Aspek Target ke layoutSettings hanya jika ada perubahan
      let layoutChanged = false;
      if (layoutSettings) {
        const normalizedTargets = targetAspects
          .filter((t) => t.label.trim().length > 0)
          .map((t, idx) => ({
            ...t,
            label: t.label.trim(),
            sort_order: idx + 1,
          }));
        if (JSON.stringify(normalizedTargets) !== JSON.stringify(layoutSettings.target_aspects_config ?? [])) {
          await dataRepository.update('layout_settings', layoutSettings.id, {
            target_aspects_config: normalizedTargets,
          });
          layoutChanged = true;
        }
      }

      // Hitung ulang nilai akhir yang sudah ada pada periode aktif, hanya simpan yang berubah secara batch
      const periodGrades = subjectGrades.filter((g) => g.period_id === activePeriod.id);
      const cardTakenSet = new Set(
        reportRecords
          .filter((r) => r.period_id === activePeriod.id && r.exam_card_taken === true)
          .map((r) => r.student_id)
      );
      const hideAllUncollected = uncollectedHiddenComponents.includes('ALL');
      const changedGrades: Array<{
        id: string;
        final_score: number | null;
        predicate: string | null;
        description: string | null;
      }> = [];
      for (const g of periodGrades) {
        const mergedHidden: Record<string, boolean> = { ...(g.hidden_components ?? {}) };
        if (!cardTakenSet.has(g.student_id) && uncollectedHiddenComponents.length > 0) {
          for (const comp of normalizedComponents) {
            if (hideAllUncollected || uncollectedHiddenComponents.includes(comp.code)) {
              mergedHidden[comp.code] = true;
            }
          }
        }
        const finalScore = calculateFinalScore(g.component_scores, normalizedComponents, mode, {
          hiddenComponents: mergedHidden,
          hiddenCalculation: hiddenScoreCalculation,
        });
        const { predicate, description } = resolvePredicate(finalScore, normalizedRules);
        if (
          g.final_score !== finalScore ||
          (g.predicate ?? null) !== (predicate ?? null) ||
          (g.description ?? null) !== (description ?? null)
        ) {
          changedGrades.push({
            id: g.id,
            final_score: finalScore,
            predicate,
            description,
          });
        }
      }

      if (changedGrades.length > 0) {
        await dataRepository.batchUpsert('subject_grades', changedGrades);
      }
      const recalculatedCount = changedGrades.length;

      await dataRepository.logActivity(
        'UPDATE_EXAM_SETTINGS',
        `Memperbarui pengaturan ujian (${mode}, ${activeComponents.length} komponen aktif) untuk TP ${activePeriod.academic_year} Smt ${activePeriod.semester}.`
      );

      setSuccessMsg(
        recalculatedCount > 0
          ? `Pengaturan ujian berhasil disimpan dan ${recalculatedCount} nilai santri telah dihitung ulang.`
          : 'Pengaturan ujian & predikat berhasil disimpan.'
      );
      const entitiesToRefresh: Array<'exam_settings' | 'layout_settings' | 'subject_grades'> = [
        'exam_settings',
      ];
      if (layoutChanged) entitiesToRefresh.push('layout_settings');
      if (recalculatedCount > 0) entitiesToRefresh.push('subject_grades');
      await refreshEntities(entitiesToRefresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan ujian.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings2 className="w-6 h-6 text-whi-primary" />
          <span>Pengaturan Komponen Ujian & Predikat</span>
        </h1>
        <p className="text-sm text-slate-500">
          Dapur pengolahan nilai untuk{' '}
          <strong className="text-whi-dark">
            TP {activePeriod?.academic_year} — Semester {activePeriod?.semester}
          </strong>
          .
        </p>
      </div>

      {!isSuperAdmin && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs sm:text-sm flex items-start gap-2.5">
          <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <span>
            Anda masuk sebagai <strong>Admin Kelas</strong>. Halaman ini bersifat{' '}
            <strong>hanya lihat (read-only)</strong> sebagai acuan rumus penilaian dan rentang predikat.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Skema Rumus Nilai Akhir */}
        <section className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900">1. Skema Rumus Nilai Akhir Mapel</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition-colors ${mode === 'AVERAGE'
                  ? 'border-whi-primary bg-whi-soft/60'
                  : 'border-slate-200 hover:border-slate-300'
                } ${!isSuperAdmin ? 'pointer-events-none opacity-90' : ''}`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="calcMode"
                  checked={mode === 'AVERAGE'}
                  onChange={() => setMode('AVERAGE')}
                  disabled={!isSuperAdmin}
                  className="accent-whi-primary"
                />
                <span className="font-bold text-sm text-slate-900">
                  Rata-Rata Semua Komponen Aktif
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 pl-6">
                Nilai akhir dihitung dari jumlah seluruh nilai komponen aktif dibagi jumlah komponen aktif (contoh default: (Musyafahah + Katabah) / 2).
              </p>
            </label>

            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition-colors ${mode === 'WEIGHTED'
                  ? 'border-whi-primary bg-whi-soft/60'
                  : 'border-slate-200 hover:border-slate-300'
                } ${!isSuperAdmin ? 'pointer-events-none opacity-90' : ''}`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="calcMode"
                  checked={mode === 'WEIGHTED'}
                  onChange={() => setMode('WEIGHTED')}
                  disabled={!isSuperAdmin}
                  className="accent-whi-primary"
                />
                <span className="font-bold text-sm text-slate-900">
                  Persentase / Bobot Kustom (%)
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 pl-6">
                Admin menentukan bobot (%) tiap komponen ujian aktif. Total bobot seluruh komponen aktif wajib tepat <strong>100%</strong>.
              </p>
            </label>
          </div>
        </section>

        {/* 2. Daftar Jenis Ujian */}
        <section className="eco-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">2. Jenis Ujian</h2>
              <p className="text-xs text-slate-500">
                Aktifkan jenis ujian yang digunakan pada periode ini (misal: Musyafahah, Katabah, UH).
              </p>
            </div>
            {mode === 'WEIGHTED' && (
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${Math.round(totalActiveWeight * 100) / 100 === 100
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
              >
                Total Bobot Aktif: {totalActiveWeight}% / 100%
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-20">Urut</th>
                  <th className="py-2.5 px-3">Aktif</th>
                  <th className="py-2.5 px-3">Kode</th>
                  <th className="py-2.5 px-3">Jenis Ujian</th>
                  {mode === 'WEIGHTED' && <th className="py-2.5 px-3 w-32">Bobot (%)</th>}
                  {isSuperAdmin && <th className="py-2.5 px-3 text-right">Hapus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {components.map((comp, idx) => (
                  <tr
                    key={comp.code}
                    className={comp.active ? 'bg-whi-soft/30' : 'opacity-65'}
                  >
                    <td className="py-2.5 px-3">
                      {isSuperAdmin ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveComponent(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveComponent(idx, 1)}
                            disabled={idx === components.length - 1}
                            className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        comp.sort_order
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={comp.active}
                        onChange={() => toggleComponentActive(comp.code)}
                        disabled={!isSuperAdmin}
                        className="w-4 h-4 accent-whi-primary"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-700">
                      {comp.code}
                    </td>
                    <td className="py-2.5 px-3">
                      {isSuperAdmin ? (
                        <input
                          type="text"
                          value={comp.label}
                          onChange={(e) =>
                            updateComponentField(comp.code, 'label', e.target.value)
                          }
                          className="w-full max-w-xs rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                        />
                      ) : (
                        <span className="font-medium text-slate-800">{comp.label}</span>
                      )}
                    </td>
                    {mode === 'WEIGHTED' && (
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={comp.weight}
                          onChange={(e) =>
                            updateComponentField(
                              comp.code,
                              'weight',
                              Number(e.target.value)
                            )
                          }
                          disabled={!isSuperAdmin || !comp.active}
                          className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
                        />
                      </td>
                    )}
                    {isSuperAdmin && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveComponent(comp.code)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus komponen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-2 space-y-3">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
              <input
                type="checkbox"
                checked={showInTranscript}
                onChange={(e) => setShowInTranscript(e.target.checked)}
                disabled={!isSuperAdmin}
                className="w-4 h-4 accent-[#0f4624] rounded"
              />
              <span className="text-xs font-medium text-slate-800">
                Tampilkan rincian nilai Jenis Ujian (Musyafahah, Katabah, UH, dll.) di Transkrip Rapor
              </span>
            </label>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-800">
                Tampilan Nama Pelajaran di Daftar Nilai Hasil Ujian (Rapor):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['BOTH', 'Mapel & Kitab (Keduanya)', 'Contoh: FIQIH - Fathul Qorib'],
                    ['SUBJECT_ONLY', 'Mapel Saja', 'Contoh: FIQIH'],
                    ['KITAB_ONLY', 'Kitab Saja', 'Contoh: Fathul Qorib'],
                  ] as Array<[SubjectDisplayMode, string, string]>
                ).map(([val, label, hint]) => (
                  <label
                    key={val}
                    className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${subjectDisplayMode === val
                        ? 'bg-whi-soft border-whi-primary text-whi-dark font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                  >
                    <input
                      type="radio"
                      name="subjectDisplayMode"
                      checked={subjectDisplayMode === val}
                      onChange={() => setSubjectDisplayMode(val)}
                      disabled={!isSuperAdmin}
                      className="mt-0.5 accent-whi-primary"
                    />
                    <span>
                      <span className="block">{label}</span>
                      <span className="block text-[10px] font-normal text-slate-500 mt-0.5">
                        {hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {isSuperAdmin && (
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2 sm:items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Kode Komponen Baru
                </label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Misal: UH4 / PRAKTIK"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono uppercase"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Label Tampil
                </label>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Misal: Ujian Praktik Ibadah"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleAddComponent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Komponen</span>
              </button>
            </div>
          )}
        </section>

        {/* 3. Pengaturan Rentang Predikat & Keterangan */}
        <section className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                3. Rentang Predikat & Keterangan Otomatis
              </h2>
              <p className="text-xs text-slate-500">
                Menentukan huruf predikat dan deskripsi otomatis pada tabel nilai rapor.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={addRule}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 text-whi-dark hover:bg-whi-soft text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Rentang</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-28">Nilai Min</th>
                  <th className="py-2.5 px-3 w-28">Nilai Max</th>
                  <th className="py-2.5 px-3 w-28">Predikat</th>
                  <th className="py-2.5 px-3">Keterangan Deskriptif</th>
                  {isSuperAdmin && <th className="py-2.5 px-3 text-right">Hapus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {predicateRules.map((rule, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={rule.min}
                        onChange={(e) => updateRule(idx, 'min', Number(e.target.value))}
                        disabled={!isSuperAdmin}
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-50"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={rule.max}
                        onChange={(e) => updateRule(idx, 'max', Number(e.target.value))}
                        disabled={!isSuperAdmin}
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-50"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={rule.grade}
                        onChange={(e) =>
                          updateRule(idx, 'grade', e.target.value.toUpperCase())
                        }
                        disabled={!isSuperAdmin}
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold text-center uppercase disabled:bg-slate-50"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={rule.desc}
                        onChange={(e) => updateRule(idx, 'desc', e.target.value)}
                        disabled={!isSuperAdmin}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-50"
                      />
                    </td>
                    {isSuperAdmin && (
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeRule(idx)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Pengaturan Aspek Nilai Target (Bisa Ditambah) */}
        <section className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-whi-primary" />
                <span>4. Aspek Nilai Target Rapor</span>
              </h2>
              <p className="text-xs text-slate-500">
                Tambah aspek target baru, atur urutan, tampilkan/sembunyikan, atau ubah label. Otomatis tampil di Input Aspek Target &amp; Transkrip Rapor.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setTargetAspects(DEFAULT_TARGET_ASPECTS_CONFIG)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Default</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-20">Urut</th>
                  <th className="py-2.5 px-3 w-24">Tampilkan</th>
                  <th className="py-2.5 px-3 w-36">Kode Aspek</th>
                  <th className="py-2.5 px-3">Label Aspek Target</th>
                  {isSuperAdmin && <th className="py-2.5 px-3 text-right w-16">Hapus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {targetAspects.map((aspect, idx) => (
                  <tr key={aspect.key} className={aspect.visible ? '' : 'opacity-60'}>
                    <td className="py-2 px-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTargetAspect(idx, -1)}
                          disabled={!isSuperAdmin || idx === 0}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTargetAspect(idx, 1)}
                          disabled={!isSuperAdmin || idx === targetAspects.length - 1}
                          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={aspect.visible}
                        disabled={!isSuperAdmin}
                        onChange={(e) =>
                          setTargetAspects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, visible: e.target.checked } : item
                            )
                          )
                        }
                        className="w-4 h-4 accent-whi-primary"
                      />
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-500">{aspect.key}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={aspect.label}
                        disabled={!isSuperAdmin}
                        onChange={(e) =>
                          setTargetAspects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:bg-slate-50"
                      />
                    </td>
                    {isSuperAdmin && (
                      <td className="py-2 px-3 text-right">
                        {!builtinTargetKeys.has(aspect.key) ? (
                          <button
                            type="button"
                            onClick={() =>
                              setTargetAspects((prev) =>
                                prev
                                  .filter((item) => item.key !== aspect.key)
                                  .map((item, i) => ({ ...item, sort_order: i + 1 }))
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Hapus aspek custom"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Bawaan</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isSuperAdmin && (
            <div className="pt-2 flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tambah Aspek Nilai Target Baru
                </label>
                <input
                  type="text"
                  value={newTargetLabel}
                  onChange={(e) => setNewTargetLabel(e.target.value)}
                  placeholder="Misal: Tahfidz Juz 30 / Sholat Berjamaah / Akhlak"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleAddTargetAspect}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Aspek Target</span>
              </button>
            </div>
          )}
        </section>

        {/* Batas Nilai Merah (Custom KKM) */}
        <section className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Penandaan Nilai Merah (Batas KKM)</h2>
              <p className="text-xs text-slate-500">
                Nilai di bawah batas yang ditentukan otomatis ditampilkan berwarna merah pada input nilai dan transkrip rapor.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={enableRedThreshold}
                disabled={!isSuperAdmin}
                onChange={(e) => setEnableRedThreshold(e.target.checked)}
                className="accent-whi-primary"
              />
              <span>Aktifkan Nilai Merah</span>
            </label>
          </div>

          {enableRedThreshold && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="text-xs font-semibold text-slate-700">
                Batas nilai merah (nilai &lt; angka ini akan merah):
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={redThreshold}
                disabled={!isSuperAdmin}
                onChange={(e) => setRedThreshold(Number(e.target.value))}
                className="w-24 rounded-lg border border-rose-300 bg-rose-50/40 px-3 py-1.5 text-sm font-bold text-rose-700 text-center disabled:opacity-60"
              />
              <span className="text-xs text-slate-500">
                Contoh: nilai <strong className="text-rose-600">{Math.max(0, redThreshold - 1)}</strong> tampil merah,{' '}
                <strong className="text-slate-800">{redThreshold}</strong> tampil normal.
              </span>
            </div>
          )}
        </section>

        {/* Visibilitas Nilai */}
        <section className="bg-white rounded-xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div>
            <h2 className="font-bold text-slate-900">Visibilitas Nilai</h2>
            <p className="text-xs text-slate-500">
              Nilai asli santri tidak pernah dihapus. Atur sumber penyembunyian nilai terlebih dahulu, lalu tentukan tampilan dan perhitungannya di bawah.
            </p>
          </div>

          {/* Alur Atas: Sumber & Aturan Penyembunyian */}
          <div className="space-y-3">
            {/* Kontrol Manual di Input Nilai */}
            <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-800">
                  Kontrol Manual di Input Nilai
                </p>
                <p className="text-[11px] text-slate-500">
                  Menampilkan ceklis tampil/sembunyi di sebelah kolom nilai ujian. Aturan yang sudah tersimpan tetap dihormati walau ceklis dimatikan.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer shrink-0 bg-white px-3 py-2 rounded-lg border border-slate-200">
                <input
                  type="checkbox"
                  checked={enableScoreVisibilityControl}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setEnableScoreVisibilityControl(e.target.checked)}
                  className="accent-whi-primary"
                />
                <span>Tampilkan Ceklis di Input Nilai</span>
              </label>
            </div>

            {/* Aturan Otomatis Kartu Ujian */}
            <div className="p-3.5 rounded-xl bg-amber-50/40 border border-amber-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Aturan Kartu Ujian (Prioritas Mengikat)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Jika santri belum mengambil kartu, blokir kartu ujian tidak dapat dibuka melalui ceklis manual dan otomatis terbuka saat kartu diambil.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showExamCardInReport}
                    disabled={!isSuperAdmin}
                    onChange={(e) => setShowExamCardInReport(e.target.checked)}
                    className="accent-whi-primary"
                  />
                  <span>Tampilkan status Pengambilan Kartu Ujian di rapor</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showUncollectedCardLabel}
                    disabled={!isSuperAdmin}
                    onChange={(e) => setShowUncollectedCardLabel(e.target.checked)}
                    className="accent-whi-primary"
                  />
                  <span>Tampilkan label &quot;Belum Ambil Kartu&quot; saat input nilai</span>
                </label>
              </div>

              {showExamCardInReport && (
                <div className="pt-2 border-t border-amber-200/60 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 mr-1">
                    Jika santri Sudah Mengambil Kartu (di Rapor):
                  </span>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs cursor-pointer ${
                      takenCardReportMode === 'SHOW_NUMBER'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="takenCardReportModeConfig"
                      checked={takenCardReportMode === 'SHOW_NUMBER'}
                      disabled={!isSuperAdmin}
                      onChange={() => setTakenCardReportMode('SHOW_NUMBER')}
                      className="accent-whi-primary"
                    />
                    <span>Tampilkan Nomor Ujian</span>
                  </label>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs cursor-pointer ${
                      takenCardReportMode === 'HIDE_STATUS'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="takenCardReportModeConfig"
                      checked={takenCardReportMode === 'HIDE_STATUS'}
                      disabled={!isSuperAdmin}
                      onChange={() => setTakenCardReportMode('HIDE_STATUS')}
                      className="accent-whi-primary"
                    />
                    <span>Tidak Tampilkan Status Kartu</span>
                  </label>
                </div>
              )}

              <div className="pt-2.5 border-t border-amber-200/60 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Bagi santri yang Belum Mengambil Kartu Ujian:
                </p>
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const activeCompCodes = components.filter((c) => c.active).map((c) => c.code);
                    const isAll = uncollectedHiddenComponents.includes('ALL');
                    return (
                      <>
                        {components
                          .filter((c) => c.active)
                          .map((comp) => {
                            const checked = isAll || uncollectedHiddenComponents.includes(comp.code);
                            return (
                              <label
                                key={comp.code}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                  checked
                                    ? 'bg-amber-100/80 border-amber-300 text-amber-900 font-semibold'
                                    : 'bg-white border-slate-200 text-slate-600'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!isSuperAdmin}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const nextCodes = Array.from(
                                        new Set([
                                          ...uncollectedHiddenComponents.filter((c) => c !== 'ALL'),
                                          comp.code,
                                        ])
                                      );
                                      const allChecked =
                                        activeCompCodes.length > 0 &&
                                        activeCompCodes.every((code) => nextCodes.includes(code));
                                      setUncollectedHiddenComponents(
                                        allChecked ? ['ALL', ...nextCodes] : nextCodes
                                      );
                                    } else {
                                      const base = isAll
                                        ? activeCompCodes
                                        : uncollectedHiddenComponents.filter((c) => c !== 'ALL');
                                      setUncollectedHiddenComponents(
                                        base.filter((c) => c !== comp.code)
                                      );
                                    }
                                  }}
                                  className="accent-amber-600"
                                />
                                <span>Tidak tampilkan nilai ujian {comp.label}</span>
                              </label>
                            );
                          })}
                        <label
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                            isAll
                              ? 'bg-rose-50 border-rose-300 text-rose-800 font-semibold'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isAll}
                            disabled={!isSuperAdmin}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setUncollectedHiddenComponents(['ALL', ...activeCompCodes]);
                              } else {
                                setUncollectedHiddenComponents([]);
                              }
                            }}
                            className="accent-rose-600"
                          />
                          <span>Tidak tampilkan semuanya</span>
                        </label>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Alur Bawah: Efek Saat Nilai Disembunyikan */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <p className="text-xs font-bold text-slate-700">
              Efek Saat Nilai Disembunyikan (Berlaku untuk Aturan Kartu Ujian &amp; Ceklis Manual)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Indikator di Input Nilai
                </p>
                <div className="flex flex-wrap gap-2">
                  <label
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      hiddenScoreColor === 'GRAY'
                        ? 'bg-slate-200/80 border-slate-400 text-slate-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hiddenScoreColor"
                      checked={hiddenScoreColor === 'GRAY'}
                      disabled={!isSuperAdmin}
                      onChange={() => setHiddenScoreColor('GRAY')}
                      className="accent-slate-600"
                    />
                    <span>Abu-abu</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      hiddenScoreColor === 'RED'
                        ? 'bg-rose-50 border-rose-400 text-rose-700 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hiddenScoreColor"
                      checked={hiddenScoreColor === 'RED'}
                      disabled={!isSuperAdmin}
                      onChange={() => setHiddenScoreColor('RED')}
                      className="accent-rose-600"
                    />
                    <span>Merah</span>
                  </label>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Tampilan di Rapor
                </p>
                <div className="flex flex-wrap gap-2">
                  <label
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      hiddenScoreDisplay === 'DASH'
                        ? 'bg-whi-soft border-whi-primary text-whi-dark font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hiddenScoreDisplay"
                      checked={hiddenScoreDisplay === 'DASH'}
                      disabled={!isSuperAdmin}
                      onChange={() => setHiddenScoreDisplay('DASH')}
                      className="accent-whi-primary"
                    />
                    <span>&quot;-&quot; (Strip)</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      hiddenScoreDisplay === 'ZERO'
                        ? 'bg-whi-soft border-whi-primary text-whi-dark font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hiddenScoreDisplay"
                      checked={hiddenScoreDisplay === 'ZERO'}
                      disabled={!isSuperAdmin}
                      onChange={() => setHiddenScoreDisplay('ZERO')}
                      className="accent-whi-primary"
                    />
                    <span>&quot;0&quot; (Nol)</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Perhitungan Nilai Akhir &amp; Leger
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['INCLUDE', 'Tetap Dihitung (Nilai Asli)'],
                    ['EXCLUDE', 'Tidak Dihitung (Abaikan)'],
                    ['ZERO', 'Dianggap 0 (Nol)'],
                  ] as const
                ).map(([val, label]) => (
                  <label
                    key={val}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      hiddenScoreCalculation === val
                        ? 'bg-whi-soft border-whi-primary text-whi-dark font-semibold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hiddenScoreCalculation"
                      checked={hiddenScoreCalculation === val}
                      disabled={!isSuperAdmin}
                      onChange={() => setHiddenScoreCalculation(val)}
                      className="accent-whi-primary"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold shadow-xs disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Ujian'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
