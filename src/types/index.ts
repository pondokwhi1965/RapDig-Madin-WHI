export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN_UNIT'
  | 'ADMIN_UNIT_PUTRA'
  | 'ADMIN_UNIT_PUTRI'
  | 'ADMIN_CLASS';
export type Gender = 'L' | 'P';
export type ClassGenderCategory = 'PUTRA' | 'PUTRI' | 'CAMPUR';
export type ActiveStatus = 'AKTIF' | 'MUTASI' | 'LULUS';
export type ValidationStatus = 'VALID' | 'RESIDU';
export type Semester = '1' | '2';
export type CalculationMode = 'AVERAGE' | 'WEIGHTED';
export type PaperSize = 'A4' | 'F4';

export interface BaseTimestamps {
  created_at: string;
  updated_at: string;
}

export interface Institution extends BaseTimestamps {
  id: string;
  foundation_name: string;
  foundation_sk: string;
  school_name: string;
  address: string;
  footer_signature_text: string;
}

export interface AcademicPeriod extends BaseTimestamps {
  id: string;
  academic_year: string;
  semester: Semester;
  exam_title_label: string;
  is_active: boolean;
}

export interface User extends BaseTimestamps {
  id: string;
  username: string;
  password_hash: string;
  plain_password?: string | null;
  full_name: string;
  role: UserRole;
  assigned_class_ids: string[] | null;
  is_active: boolean;
  must_change_password?: boolean;
}

export interface ClassRoom extends BaseTimestamps {
  id: string;
  name: string;
  level_group: string;
  grade_number: number;
  gender_category: ClassGenderCategory;
  is_final_grade: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface HomeroomTeacher extends BaseTimestamps {
  id: string;
  class_id: string;
  teacher_name: string;
  period_id: string;
  is_active: boolean;
}

export interface Student extends BaseTimestamps {
  id: string;
  e_id: string | null;
  nis: string;
  nik: string | null;
  kk_number: string | null;
  nisn: string | null;
  full_name: string;
  gender: Gender;
  birth_place: string | null;
  birth_date: string | null;
  child_order: number | null;
  siblings_count: number | null;
  entry_date: string | null;
  asrama: string | null;
  previous_school: string | null;
  previous_school_npsn: string | null;
  previous_school_address: string | null;
  formal_education_level: string | null;
  formal_class: string | null;
  address_street: string | null;
  address_rt: string | null;
  address_rw: string | null;
  address_village: string | null;
  address_district: string | null;
  address_city: string | null;
  address_province: string | null;
  address_postal_code: string | null;
  father_name: string | null;
  father_nik: string | null;
  father_status: string | null;
  father_birth_place: string | null;
  father_birth_date: string | null;
  father_education: string | null;
  father_occupation: string | null;
  father_income: string | null;
  father_phone: string | null;
  mother_name: string | null;
  mother_nik: string | null;
  mother_status: string | null;
  mother_birth_place: string | null;
  mother_birth_date: string | null;
  mother_education: string | null;
  mother_occupation: string | null;
  mother_income: string | null;
  mother_phone: string | null;
  guardian_name: string | null;
  guardian_nik: string | null;
  guardian_birth_place: string | null;
  guardian_birth_date: string | null;
  guardian_education: string | null;
  guardian_occupation: string | null;
  guardian_income: string | null;
  guardian_phone: string | null;
  guardian_wa: string | null;
  email: string | null;
  class_id: string;
  active_status: ActiveStatus;
  validation_status: ValidationStatus;
  document_verified: boolean;
}

export interface Subject extends BaseTimestamps {
  id: string;
  class_id: string;
  subject_name: string;
  kitab_name: string | null;
  teacher_name: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface ExamComponentConfig {
  code: string;
  label: string;
  weight: number;
  active: boolean;
  sort_order: number;
}

export interface PredicateRule {
  min: number;
  max: number;
  grade: string;
  desc: string;
}

export type SubjectDisplayMode = 'BOTH' | 'SUBJECT_ONLY' | 'KITAB_ONLY';

export interface ExamSettings extends BaseTimestamps {
  id: string;
  period_id: string;
  calculation_mode: CalculationMode;
  components: ExamComponentConfig[];
  predicate_rules: PredicateRule[];
  show_components_in_transcript?: boolean;
  subject_display_mode?: SubjectDisplayMode;
  red_score_threshold?: number | null;
  show_exam_card_in_report?: boolean;
  taken_card_report_mode?: 'SHOW_NUMBER' | 'HIDE_STATUS';
  show_uncollected_card_label?: boolean;
  enable_score_visibility_control?: boolean;
  hidden_score_color?: 'GRAY' | 'RED';
  hidden_score_display?: 'DASH' | 'ZERO';
  hidden_score_calculation?: 'INCLUDE' | 'EXCLUDE' | 'ZERO';
  uncollected_card_hidden_components?: string[];
}

export interface SubjectGrade extends BaseTimestamps {
  id: string;
  period_id: string;
  class_id: string;
  student_id: string;
  subject_id: string;
  component_scores: Record<string, number | null>;
  hidden_components?: Record<string, boolean>;
  final_score: number | null;
  predicate: string | null;
  description: string | null;
  updated_by: string | null;
}

export interface StudentReportRecord extends BaseTimestamps {
  id: string;
  period_id: string;
  class_id: string;
  student_id: string;
  target_kitab_status: string | null;
  target_kitab_note: string | null;
  target_hafalan_score?: string | null;
  target_hafalan_progress: string | null;
  target_hafalan_note: string | null;
  target_security_has_violation: boolean;
  target_security_resolved: boolean;
  target_security_note: string | null;
  target_attendance_sakit: number;
  target_attendance_izin: number;
  target_attendance_alpa: number;
  target_discipline_note: string | null;
  target_tashih_score?: string | null;
  target_tashih_note?: string | null;
  custom_target_values?: Record<string, string>;
  homeroom_note: string | null;
  homeroom_note_color?: string | null;
  homeroom_note_bold?: boolean;
  homeroom_note_italic?: boolean;
  promotion_decision: string | null;
  is_validated: boolean;
  exam_card_taken?: boolean;
  exam_card_number?: string | null;
  release_status_code: string;
  wa_sent_at: string | null;
}

export interface ReportStatusMaster extends BaseTimestamps {
  id: string;
  code: string;
  title: string;
  message_body: string;
  action_instruction: string | null;
  is_published: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface QrSigner extends BaseTimestamps {
  id: string;
  full_name: string;
  position_title: string;
  identity_number: string | null;
  custom_slug: string;
  show_on_identity_page: boolean;
  show_on_transcript_page: boolean;
  use_electronic_signature?: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface FooterPlacement {
  cover: boolean;
  identity: boolean;
  transcript: boolean;
  portal: boolean;
}

export interface IdentityFieldConfig {
  key: string;
  label: string;
  visible: boolean;
  sort_order: number;
}

export interface TargetAspectConfig {
  key: string;
  label: string;
  visible: boolean;
  sort_order: number;
}

export type ReportDesignTheme = 'GREEN' | 'MONOCHROME' | 'NAVY' | 'GOLD';
export type ReportFontFamily =
  | 'MODERN'
  | 'TIMES'
  | 'CAMBRIA'
  | 'BOOK_ANTIQUE'
  | 'VERDANA'
  | 'MONTSERRAT'
  | 'POPPINS';
export type FooterTextAlign = 'left' | 'center' | 'right';

export interface FooterTextStyle {
  bold: boolean;
  italic: boolean;
  font_size_px: number;
  align: FooterTextAlign;
}

export interface TextStyleConfig {
  font_size_px: number;
  bold: boolean;
  italic?: boolean;
}

export interface ReportTypographyConfig {
  cover_title: TextStyleConfig;
  cover_subtitle: TextStyleConfig;
  cover_institution_main: TextStyleConfig;
  cover_institution_sub: TextStyleConfig;
  cover_address: TextStyleConfig;
  cover_student_name: TextStyleConfig;
  cover_foundation_name: TextStyleConfig;
  cover_foundation_sk: TextStyleConfig;
  kop_foundation: TextStyleConfig;
  kop_school: TextStyleConfig;
  kop_address: TextStyleConfig;
  identity_title: TextStyleConfig;
  identity_body: TextStyleConfig;
  transcript_title: TextStyleConfig;
  transcript_subtitle: TextStyleConfig;
  transcript_biodata: TextStyleConfig;
  transcript_section_title: TextStyleConfig;
  transcript_table_header: TextStyleConfig;
  transcript_table_body: TextStyleConfig;
  signature_position: TextStyleConfig;
  signature_name: TextStyleConfig;
  signature_niy: TextStyleConfig;
}

export interface LayoutSettings extends BaseTimestamps {
  id: string;
  kop_image_ref: string | null;
  logo_image_ref: string | null;
  footer_image_ref: string | null;
  footer_placement: FooterPlacement;
  footer_text_style?: FooterTextStyle;
  report_typography?: Partial<ReportTypographyConfig>;
  paper_size: PaperSize;
  print_margin_mm: number;
  report_theme?: ReportDesignTheme;
  report_font?: ReportFontFamily;
  show_kop_border?: boolean;
  show_class_ledger_in_portal: boolean;
  show_cover_in_portal?: boolean;
  show_identity_in_portal?: boolean;
  show_transcript_in_portal?: boolean;
  identity_fields_config: IdentityFieldConfig[];
  target_aspects_config: TargetAspectConfig[];
}

export interface ActivitySecurityLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  label?: string;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  actor_name: string;
  action_type: string;
  description: string;
  security_location?: ActivitySecurityLocation | null;
  security_photo_data_url?: string | null;
  public_nis?: string | null;
  public_student_name?: string | null;
  public_class_name?: string | null;
  created_at: string;
  updated_at: string;
}

export type ApprovalRequestType =
  | 'MUTASI_STUDENT'
  | 'EDIT_STUDENT'
  | 'UNLOCK_GRADE_EDIT'
  | 'PARENT_DATA_CORRECTION'
  | 'PASSWORD_RESET_REQUEST'
  | 'ROLE_CHANGE_REQUEST'
  | 'SUSPICIOUS_ACTIVITY_REPORT';
export type ApprovalRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApprovalRequest extends BaseTimestamps {
  id: string;
  request_type: ApprovalRequestType;
  status: ApprovalRequestStatus;
  requested_by_user_id: string;
  requested_by_name: string;
  class_id: string;
  student_id: string | null;
  subject_id: string | null;
  period_id: string | null;
  title: string;
  description: string;
  payload_json: string;
  reviewed_by_user_id: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string | null;
}

export interface GradeLock extends BaseTimestamps {
  id: string;
  period_id: string;
  class_id: string;
  subject_id: string;
  is_locked: boolean;
  locked_by_user_id: string | null;
  locked_by_name: string | null;
  locked_at: string | null;
}

export interface RestorePoint extends BaseTimestamps {
  id: string;
  label: string;
  created_by_name: string;
  snapshot_json: string;
}

export type BgTarget = 'NONE' | 'PORTAL' | 'LOGIN' | 'BOTH';

export type FooterPlacementMode = 'BELOW_CARD' | 'BOTTOM_PAGE';
export type FooterLogoLayout = 'AUTO' | 'ROW' | 'STACK';

export type GlobalPortalReleaseStatus = 'TAYANG' | 'TIDAK_TAYANG';
export type GlobalPortalUnpublishedReason = string;

export interface PortalUnpublishedStatusItem {
  code: string;
  shortLabel: string;
  title: string;
  message: string;
}

export interface AppSettings extends BaseTimestamps {
  id: string;
  app_name: string;
  app_subtitle: string;
  secretariat_wa: string;
  bg_image_ref: string | null;
  bg_target: BgTarget;
  secretariat_logo_ref?: string | null;
  logo_size_px?: number;
  footer_placement?: FooterPlacementMode;
  footer_logo_layout?: FooterLogoLayout;
  footer_logo_size_px?: number;
  show_footer_text?: boolean;
  portal_release_status?: GlobalPortalReleaseStatus;
  portal_unpublished_reason?: GlobalPortalUnpublishedReason;
  portal_unpublished_statuses?: PortalUnpublishedStatusItem[];
  portal_unpublished_title?: string | null;
  portal_unpublished_message?: string | null;
  portal_unpublished_note?: string | null;
  enable_portal_manual?: boolean;
  enable_portal_qr_scan?: boolean;
  portal_skip_nis?: boolean;
  cutoff_locked?: boolean;
  cutoff_deadline_at?: string | null;
  login_max_attempts?: number;
  login_lock_seconds?: number;
  login_require_security_capture?: boolean;
  idle_logout_minutes?: number;
  login_history_retention_days?: number;
  wa_message_template?: string | null;
}

export type EntityName =
  | 'institutions'
  | 'academic_periods'
  | 'users'
  | 'classes'
  | 'homeroom_teachers'
  | 'students'
  | 'subjects'
  | 'exam_settings'
  | 'subject_grades'
  | 'student_report_records'
  | 'report_status_masters'
  | 'qr_signers'
  | 'layout_settings'
  | 'activity_logs'
  | 'approval_requests'
  | 'grade_locks'
  | 'restore_points'
  | 'app_settings';

export interface EntityMap {
  institutions: Institution;
  academic_periods: AcademicPeriod;
  users: User;
  classes: ClassRoom;
  homeroom_teachers: HomeroomTeacher;
  students: Student;
  subjects: Subject;
  exam_settings: ExamSettings;
  subject_grades: SubjectGrade;
  student_report_records: StudentReportRecord;
  report_status_masters: ReportStatusMaster;
  qr_signers: QrSigner;
  layout_settings: LayoutSettings;
  activity_logs: ActivityLog;
  approval_requests: ApprovalRequest;
  grade_locks: GradeLock;
  restore_points: RestorePoint;
  app_settings: AppSettings;
}

export type BackupCategory = 'MASTER_DATA' | 'GRADES_AND_TARGETS' | 'SYSTEM_SETTINGS';
