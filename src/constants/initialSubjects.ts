import type { Subject } from '../types';

interface SubjectTemplateItem {
  subject_name: string;
  kitab_name: string;
  teacher_name: string;
}

const MTS_1_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'NAHWU', kitab_name: 'Roudothul Atfal', teacher_name: 'UST. WIJI' },
  { subject_name: 'AHLAK', kitab_name: 'Alala', teacher_name: 'UST. SUTAMAT' },
  { subject_name: 'AHLAK', kitab_name: 'Birul Walidain', teacher_name: 'UST. SUTAMAT' },
  { subject_name: 'FIQIH', kitab_name: 'Mabadi Fiqih Juz 1', teacher_name: 'UST. MUSTAJAB' },
  { subject_name: 'SOROF', kitab_name: 'Tibyanu Sorfi', teacher_name: 'UST. SUYADI' },
  { subject_name: 'TAUHID', kitab_name: 'Akidatul Awam', teacher_name: 'UST. MAJID' },
  { subject_name: 'TAJWID', kitab_name: "Sifa'ul Jinan", teacher_name: 'UST. NUR CHOLIS' },
  { subject_name: 'BHS ARAB', kitab_name: 'Bhs Arab', teacher_name: 'UMI ANTIK' },
  { subject_name: 'HADIST', kitab_name: 'Budi Luhur', teacher_name: 'UST. ANJAS' },
  { subject_name: 'FASHOLATAN', kitab_name: 'Fasholatan', teacher_name: 'UST. TIO' },
];

const MTS_2_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'BHS ARAB', kitab_name: 'Bhs Arab', teacher_name: 'NING DANIS' },
  { subject_name: 'NAHWU', kitab_name: 'Jurumiyah', teacher_name: "UST. NA'AM EFENDI" },
  { subject_name: 'AKHLAK', kitab_name: 'Wasoya', teacher_name: 'UST. ABDUL MUJIB' },
  { subject_name: 'TAJWID', kitab_name: 'Hidayatul Mustafid', teacher_name: "UST. SAFI'UDIN" },
  { subject_name: 'TAUHID', kitab_name: 'Akidatul Islamiyah', teacher_name: 'UST. CHAMIM' },
  { subject_name: 'FIQIH', kitab_name: 'Mabadi Fiqih Juz 2', teacher_name: 'UST. SUTAMAT' },
  { subject_name: 'KHULASOH 1', kitab_name: 'Tarekh', teacher_name: 'UST. AFIF' },
  { subject_name: 'HADIST', kitab_name: 'Arbainawawi', teacher_name: "UST. MA'SUM" },
  { subject_name: "I'LAL", kitab_name: "Kowaidul I'Lal", teacher_name: 'UST. RENDI' },
  { subject_name: 'SOROF', kitab_name: 'Amsilatut Tasrifiyah', teacher_name: 'UST. WIJI' },
];

const MTS_3_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'TAJWID', kitab_name: 'Jazariyah', teacher_name: 'UST. ZAUINUL' },
  { subject_name: 'BHS ARAB', kitab_name: 'Bhs Arab', teacher_name: 'UST. FATONI' },
  { subject_name: 'NAHWU', kitab_name: 'Imrithi', teacher_name: 'UST. NOER SHOLEH' },
  { subject_name: 'HADIST', kitab_name: 'Mukhtarul Hadist', teacher_name: 'UST. SUWITO' },
  { subject_name: "I'LAL", kitab_name: 'Maufud', teacher_name: 'UST. SYAIFUL ANWAR' },
  { subject_name: 'TAUHID', kitab_name: 'Jawahirul Kalamiyah', teacher_name: 'UST. MAJID' },
  { subject_name: "I'LAL", kitab_name: "I'Lal Lusorfi", teacher_name: 'UST. MIFTAHUL HUDA' },
  { subject_name: 'SOHROF', kitab_name: "Kowaidul I'Rob", teacher_name: 'UST. TOHA' },
  { subject_name: 'FIQIH', kitab_name: 'Mabadi Fiqih Juz 3&4', teacher_name: 'UST. ASSASUL' },
  { subject_name: 'TAREKH', kitab_name: 'Khulasoh 2', teacher_name: 'UST. HARUN' },
];

const ALIYAH_1_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'NAHWU', kitab_name: 'Aalfiyah Ibnu Malik', teacher_name: 'UST. AMIRUDIN' },
  { subject_name: 'TAREKH', kitab_name: 'Khulasoh 3', teacher_name: 'UST. MAJID' },
  { subject_name: 'TAUHID', kitab_name: 'Kifayatul Awam', teacher_name: 'UST. MUNIR' },
  { subject_name: 'FIQIH', kitab_name: 'Fathul Korib', teacher_name: 'UST. NOER KHOLIS' },
  { subject_name: 'AKHLAK', kitab_name: "Ta'Lim Mutaalim", teacher_name: 'UST. IMRON' },
  { subject_name: 'HADIST', kitab_name: 'Mukhtarul Hadist', teacher_name: 'UST. SUYADI' },
];

const ALIYAH_2_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'NAHWU', kitab_name: 'Alfiyah Ibnu Malik', teacher_name: 'UST. SYAIFUL BAHRI' },
  { subject_name: 'HADIST', kitab_name: 'Mustola', teacher_name: 'UST. ALI ROSADI' },
  { subject_name: 'TAUHID', kitab_name: 'Fathul Majid', teacher_name: 'UST. ZAINURI' },
  { subject_name: 'USUL FIQIH', kitab_name: 'Waroqot', teacher_name: 'UST. SYAMSUDIN ALI' },
  { subject_name: "IDHOTUNASI'IN", kitab_name: "Idhotunasi'In", teacher_name: "GUS A'AM" },
  { subject_name: 'FIQIH', kitab_name: "Fathul Mu'In", teacher_name: 'UST. KHOLIDUL AZIZ' },
];

const ALIYAH_3_SUBJECTS: SubjectTemplateItem[] = [
  { subject_name: 'NAHWU', kitab_name: 'Alfiyah Ibnu Malik', teacher_name: 'UST. SLAMET' },
  { subject_name: 'TAUHID', kitab_name: 'Khumaidiyah', teacher_name: 'UST. MUSTOFA' },
  { subject_name: "I'ANATUNISA", kitab_name: "I'Anatunisa", teacher_name: 'UST. NOER SHOLEH' },
  { subject_name: 'AS-SULAM', kitab_name: 'As-Sulam', teacher_name: 'UST. NUR HUDA' },
  { subject_name: 'BALAGHOH', kitab_name: 'Balaghoh', teacher_name: 'KH. ABDUL HALIM' },
  { subject_name: 'FIQIH', kitab_name: "Fathul Mu'In", teacher_name: 'G2' },
];

const CLASS_SUBJECT_GROUPS: Array<{ classIds: string[]; items: SubjectTemplateItem[] }> = [
  { classIds: ['cls-1-tsanawiyah-pa', 'cls-1-tsanawiyah-pi'], items: MTS_1_SUBJECTS },
  { classIds: ['cls-2-tsanawiyah-pa', 'cls-2-tsanawiyah-pi'], items: MTS_2_SUBJECTS },
  { classIds: ['cls-3-tsanawiyah-pa', 'cls-3-tsanawiyah-pi'], items: MTS_3_SUBJECTS },
  { classIds: ['cls-1-aliyah'], items: ALIYAH_1_SUBJECTS },
  { classIds: ['cls-2-aliyah'], items: ALIYAH_2_SUBJECTS },
  { classIds: ['cls-3-aliyah-a', 'cls-3-aliyah-b'], items: ALIYAH_3_SUBJECTS },
];

export const DEFAULT_SUBJECTS: Array<Omit<Subject, 'created_at' | 'updated_at'>> =
  CLASS_SUBJECT_GROUPS.flatMap(({ classIds, items }) =>
    classIds.flatMap((classId) =>
      items.map((item, idx) => ({
        id: `sub-${classId}-${idx + 1}`,
        class_id: classId,
        subject_name: item.subject_name,
        kitab_name: item.kitab_name,
        teacher_name: item.teacher_name,
        sort_order: idx + 1,
        is_active: true,
      }))
    )
  );
