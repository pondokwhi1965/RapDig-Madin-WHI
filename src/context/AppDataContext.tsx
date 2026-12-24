import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { dataRepository } from '../repositories';
import type {
  AcademicPeriod,
  ActivityLog,
  AppSettings,
  ApprovalRequest,
  ClassRoom,
  EntityName,
  ExamSettings,
  GradeLock,
  HomeroomTeacher,
  Institution,
  LayoutSettings,
  QrSigner,
  ReportStatusMaster,
  RestorePoint,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
  User,
} from '../types';
import { useAuth } from './AuthContext';

interface AppDataContextValue {
  loading: boolean;
  institution: Institution | null;
  activePeriod: AcademicPeriod | null;
  periods: AcademicPeriod[];
  examSettings: ExamSettings | null;
  allExamSettings: ExamSettings[];
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
  homeroomTeachers: HomeroomTeacher[];
  users: User[];
  subjectGrades: SubjectGrade[];
  reportRecords: StudentReportRecord[];
  layoutSettings: LayoutSettings | null;
  qrSigners: QrSigner[];
  reportStatusMasters: ReportStatusMaster[];
  activityLogs: ActivityLog[];
  approvalRequests: ApprovalRequest[];
  gradeLocks: GradeLock[];
  restorePoints: RestorePoint[];
  appSettings: AppSettings | null;
  logoDataUrl: string | null;
  kopDataUrl: string | null;
  footerDataUrl: string | null;
  bgDataUrl: string | null;
  secretariatLogoDataUrl: string | null;
  refresh: () => Promise<void>;
  refreshEntities: (entities: EntityName[]) => Promise<void>;
  mergeSubjectGrades: (items: Array<Partial<SubjectGrade> & { period_id: string; student_id: string; subject_id: string }>) => void;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [allExamSettings, setAllExamSettings] = useState<ExamSettings[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [homeroomTeachers, setHomeroomTeachers] = useState<HomeroomTeacher[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [subjectGrades, setSubjectGrades] = useState<SubjectGrade[]>([]);
  const [reportRecords, setReportRecords] = useState<StudentReportRecord[]>([]);
  const [layoutSettings, setLayoutSettings] = useState<LayoutSettings | null>(null);
  const [qrSigners, setQrSigners] = useState<QrSigner[]>([]);
  const [reportStatusMasters, setReportStatusMasters] = useState<ReportStatusMaster[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<ApprovalRequest[]>([]);
  const [gradeLocks, setGradeLocks] = useState<GradeLock[]>([]);
  const [restorePoints, setRestorePoints] = useState<RestorePoint[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [kopDataUrl, setKopDataUrl] = useState<string | null>(null);
  const [footerDataUrl, setFooterDataUrl] = useState<string | null>(null);
  const [bgDataUrl, setBgDataUrl] = useState<string | null>(null);
  const [secretariatLogoDataUrl, setSecretariatLogoDataUrl] = useState<string | null>(null);

  const refreshInFlightRef = React.useRef<Promise<void> | null>(null);

  const refresh = useCallback(async (silent = false) => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }
    const run = (async () => {
      if (!silent) {
        setLoading(true);
      }
      try {
      await dataRepository.ensureSeeded();
      const [
        instList,
        periodList,
        classList,
        studentList,
        subjectList,
        homeroomList,
        userList,
        gradeList,
        recordList,
        layoutList,
        examSettingList,
        qrList,
        statusList,
        logList,
        approvalList,
        lockList,
        restoreList,
        appSettingList,
      ] = await Promise.all([
        dataRepository.list('institutions'),
        dataRepository.list('academic_periods'),
        dataRepository.list('classes'),
        dataRepository.list('students'),
        dataRepository.list('subjects'),
        dataRepository.list('homeroom_teachers'),
        dataRepository.list('users'),
        dataRepository.list('subject_grades'),
        dataRepository.list('student_report_records'),
        dataRepository.list('layout_settings'),
        dataRepository.list('exam_settings'),
        dataRepository.list('qr_signers'),
        dataRepository.list('report_status_masters'),
        dataRepository.list('activity_logs'),
        dataRepository.list('approval_requests'),
        dataRepository.list('grade_locks'),
        dataRepository.list('restore_points'),
        dataRepository.list('app_settings'),
      ]);

      const latestByUpdated = <T extends { updated_at?: string }>(items: T[]): T | null =>
        [...items].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0] ?? null;

      setInstitution(latestByUpdated(instList));
      setPeriods(periodList);
      setAllExamSettings(
        [...examSettingList].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
      );
      setClasses(classList.sort((a, b) => a.sort_order - b.sort_order));
      setStudents(studentList);
      setSubjects(subjectList.sort((a, b) => a.sort_order - b.sort_order));
      setHomeroomTeachers(homeroomList);
      setUsers(userList);
      setSubjectGrades(gradeList);
      setReportRecords(recordList);
      setQrSigners(qrList.sort((a, b) => a.sort_order - b.sort_order));
      setReportStatusMasters(statusList.sort((a, b) => a.sort_order - b.sort_order));
      setActivityLogs(
        [...logList].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
      setApprovalRequests(
        [...approvalList].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
      setGradeLocks(lockList);
      setRestorePoints(
        [...restoreList].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
      const currentAppSetting = latestByUpdated(appSettingList);
      setAppSettings(currentAppSetting);

      const layout = latestByUpdated(layoutList);
      setLayoutSettings(layout);
      const [logoImg, kopImg, footerImg, bgImg, secLogoImg] = await Promise.all([
        layout?.logo_image_ref ? dataRepository.getImageAsset(layout.logo_image_ref) : Promise.resolve(null),
        layout?.kop_image_ref ? dataRepository.getImageAsset(layout.kop_image_ref) : Promise.resolve(null),
        layout?.footer_image_ref ? dataRepository.getImageAsset(layout.footer_image_ref) : Promise.resolve(null),
        currentAppSetting?.bg_image_ref
          ? dataRepository.getImageAsset(currentAppSetting.bg_image_ref)
          : Promise.resolve(null),
        currentAppSetting?.secretariat_logo_ref
          ? dataRepository.getImageAsset(currentAppSetting.secretariat_logo_ref)
          : Promise.resolve(null),
      ]);
      setLogoDataUrl(logoImg);
      setKopDataUrl(kopImg);
      setFooterDataUrl(footerImg);
      setBgDataUrl(bgImg);
      setSecretariatLogoDataUrl(secLogoImg);
    } finally {
      if (!silent) {
        setLoading(false);
      }
      refreshInFlightRef.current = null;
    }
    })();
    refreshInFlightRef.current = run;
    return run;
  }, []);

  const refreshEntities = useCallback(async (entities: EntityName[]) => {
    const unique = Array.from(new Set(entities));
    if (unique.length === 0) return;
    const latestByUpdated = <T extends { updated_at?: string }>(items: T[]): T | null =>
      [...items].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0] ?? null;

    await Promise.all(
      unique.map(async (entity) => {
        switch (entity) {
          case 'institutions': {
            const list = await dataRepository.list('institutions');
            setInstitution(latestByUpdated(list));
            break;
          }
          case 'academic_periods': {
            setPeriods(await dataRepository.list('academic_periods'));
            break;
          }
          case 'exam_settings': {
            const list = await dataRepository.list('exam_settings');
            setAllExamSettings(
              [...list].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
            );
            break;
          }
          case 'layout_settings': {
            const list = await dataRepository.list('layout_settings');
            const layout = latestByUpdated(list);
            setLayoutSettings(layout);
            const [logoImg, kopImg, footerImg] = await Promise.all([
              layout?.logo_image_ref ? dataRepository.getImageAsset(layout.logo_image_ref) : Promise.resolve(null),
              layout?.kop_image_ref ? dataRepository.getImageAsset(layout.kop_image_ref) : Promise.resolve(null),
              layout?.footer_image_ref ? dataRepository.getImageAsset(layout.footer_image_ref) : Promise.resolve(null),
            ]);
            setLogoDataUrl(logoImg);
            setKopDataUrl(kopImg);
            setFooterDataUrl(footerImg);
            break;
          }
          case 'app_settings': {
            const list = await dataRepository.list('app_settings');
            const current = latestByUpdated(list);
            setAppSettings(current);
            const [bgImg, secLogoImg] = await Promise.all([
              current?.bg_image_ref ? dataRepository.getImageAsset(current.bg_image_ref) : Promise.resolve(null),
              current?.secretariat_logo_ref
                ? dataRepository.getImageAsset(current.secretariat_logo_ref)
                : Promise.resolve(null),
            ]);
            setBgDataUrl(bgImg);
            setSecretariatLogoDataUrl(secLogoImg);
            break;
          }
          case 'qr_signers': {
            const list = await dataRepository.list('qr_signers');
            setQrSigners(list.sort((a, b) => a.sort_order - b.sort_order));
            break;
          }
          case 'report_status_masters': {
            const list = await dataRepository.list('report_status_masters');
            setReportStatusMasters(list.sort((a, b) => a.sort_order - b.sort_order));
            break;
          }
          case 'classes': {
            const list = await dataRepository.list('classes');
            setClasses(list.sort((a, b) => a.sort_order - b.sort_order));
            break;
          }
          case 'subjects': {
            const list = await dataRepository.list('subjects');
            setSubjects(list.sort((a, b) => a.sort_order - b.sort_order));
            break;
          }
          case 'students': {
            setStudents(await dataRepository.list('students'));
            break;
          }
          case 'student_report_records': {
            setReportRecords(await dataRepository.list('student_report_records'));
            break;
          }
          case 'subject_grades': {
            setSubjectGrades(await dataRepository.list('subject_grades'));
            break;
          }
          case 'activity_logs': {
            const list = await dataRepository.list('activity_logs');
            setActivityLogs(
              [...list].sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )
            );
            break;
          }
          case 'homeroom_teachers': {
            setHomeroomTeachers(await dataRepository.list('homeroom_teachers'));
            break;
          }
          case 'users': {
            setUsers(await dataRepository.list('users'));
            break;
          }
          case 'approval_requests': {
            const list = await dataRepository.list('approval_requests');
            setApprovalRequests(
              [...list].sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )
            );
            break;
          }
          case 'grade_locks': {
            setGradeLocks(await dataRepository.list('grade_locks'));
            break;
          }
          case 'restore_points': {
            const list = await dataRepository.list('restore_points');
            setRestorePoints(
              [...list].sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )
            );
            break;
          }
          default:
            break;
        }
      })
    );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, user?.id, user?.role]);

  // Auto-sinkronisasi data terbaru dari Firebase saat tab/aplikasi dibuka kembali
  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refresh(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refresh]);

  const mergeSubjectGrades = useCallback(
    (
      items: Array<
        Partial<SubjectGrade> & { period_id: string; student_id: string; subject_id: string }
      >
    ) => {
      if (items.length === 0) return;
      const nowIso = new Date().toISOString();
      setSubjectGrades((prev) => {
        const next = [...prev];
        for (const inc of items) {
          const idx = next.findIndex(
            (ex) =>
              (inc.id && ex.id === inc.id) ||
              (ex.period_id === inc.period_id &&
                ex.student_id === inc.student_id &&
                ex.subject_id === inc.subject_id)
          );
          if (idx >= 0) {
            next[idx] = { ...next[idx], ...inc, updated_at: nowIso };
          } else {
            next.push({
              id: inc.id ?? `${inc.period_id}_${inc.student_id}_${inc.subject_id}`,
              class_id: inc.class_id ?? '',
              component_scores: inc.component_scores ?? {},
              final_score: inc.final_score ?? null,
              predicate: inc.predicate ?? null,
              description: inc.description ?? null,
              updated_by: inc.updated_by ?? null,
              created_at: nowIso,
              updated_at: nowIso,
              ...inc,
            } as SubjectGrade);
          }
        }
        return next;
      });
    },
    []
  );

  const activePeriod = periods.find((p) => p.is_active) ?? periods[0] ?? null;
  const examSettings =
    allExamSettings.find((e) => e.period_id === activePeriod?.id) ?? allExamSettings[0] ?? null;

  return (
    <AppDataContext.Provider
      value={{
        loading,
        institution,
        activePeriod,
        periods,
        examSettings,
        allExamSettings,
        classes,
        students,
        subjects,
        homeroomTeachers,
        users,
        subjectGrades,
        reportRecords,
        layoutSettings,
        qrSigners,
        reportStatusMasters,
        activityLogs,
        approvalRequests,
        gradeLocks,
        restorePoints,
        appSettings,
        logoDataUrl,
        kopDataUrl,
        footerDataUrl,
        bgDataUrl,
        secretariatLogoDataUrl,
        refresh: () => refresh(false),
        refreshEntities,
        mergeSubjectGrades,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData harus digunakan di dalam AppDataProvider.');
  return ctx;
}
