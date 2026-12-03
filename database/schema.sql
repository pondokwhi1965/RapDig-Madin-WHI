-- ============================================================================
-- SKEMA BASIS DATA MYSQL — RAPDIG (RAPOR DIGITAL) MADIN MYWHI
-- Pondok Pesantren Wahyu Hidayatul Islam (Siap Migrasi Fase 3)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS rapdig_whi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rapdig_whi;

-- 1. IDENTITAS LEMBAGA & YAYASAN
CREATE TABLE institutions (
    id VARCHAR(36) PRIMARY KEY,
    foundation_name VARCHAR(150) NOT NULL,
    foundation_sk VARCHAR(150) NOT NULL,
    school_name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    footer_signature_text VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. TAHUN PELAJARAN & SEMESTER (DIGABUNG)
CREATE TABLE academic_periods (
    id VARCHAR(36) PRIMARY KEY,
    academic_year VARCHAR(20) NOT NULL,
    semester ENUM('1', '2') NOT NULL,
    exam_title_label VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 3. PENGGUNA ADMIN & ADMIN KELAS
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role ENUM('SUPER_ADMIN', 'ADMIN_CLASS') NOT NULL,
    assigned_class_ids JSON NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 4. DATA KELAS (MENYATU DENGAN ROMBONGAN BELAJAR)
CREATE TABLE classes (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    level_group VARCHAR(50) NOT NULL,
    grade_number INT NOT NULL,
    gender_category ENUM('PUTRA', 'PUTRI', 'CAMPUR') NOT NULL DEFAULT 'CAMPUR',
    is_final_grade BOOLEAN DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 5. DATA WALI KELAS (OPSIONAL AKTIF/NONAKTIF)
CREATE TABLE homeroom_teachers (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    teacher_name VARCHAR(150) NOT NULL,
    period_id VARCHAR(36) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (period_id) REFERENCES academic_periods(id) ON DELETE CASCADE
);

-- 7. DATA SISWA / SANTRI (STANDAR MYWHI + IDENTITAS LENGKAP)
CREATE TABLE students (
    id VARCHAR(36) PRIMARY KEY,
    e_id VARCHAR(50) NULL,
    nis VARCHAR(8) UNIQUE NOT NULL,
    nik VARCHAR(16) NULL,
    kk_number VARCHAR(16) NULL,
    nisn VARCHAR(10) NULL,
    full_name VARCHAR(150) NOT NULL,
    gender ENUM('L', 'P') NOT NULL,
    birth_place VARCHAR(100) NULL,
    birth_date DATE NULL,
    child_order INT NULL,
    siblings_count INT NULL,
    entry_date DATE NULL,
    asrama VARCHAR(100) NULL,
    previous_school VARCHAR(150) NULL,
    previous_school_npsn VARCHAR(30) NULL,
    previous_school_address VARCHAR(200) NULL,
    formal_education_level VARCHAR(50) NULL,
    formal_class VARCHAR(50) NULL,
    address_street VARCHAR(200) NULL,
    address_rt VARCHAR(5) NULL,
    address_rw VARCHAR(5) NULL,
    address_village VARCHAR(100) NULL,
    address_district VARCHAR(100) NULL,
    address_city VARCHAR(100) NULL,
    address_province VARCHAR(100) NULL,
    address_postal_code VARCHAR(10) NULL,
    father_name VARCHAR(150) NULL,
    father_nik VARCHAR(20) NULL,
    father_status VARCHAR(50) NULL,
    father_birth_place VARCHAR(100) NULL,
    father_birth_date DATE NULL,
    father_education VARCHAR(50) NULL,
    father_occupation VARCHAR(100) NULL,
    father_income VARCHAR(100) NULL,
    father_phone VARCHAR(30) NULL,
    mother_name VARCHAR(150) NULL,
    mother_nik VARCHAR(20) NULL,
    mother_status VARCHAR(50) NULL,
    mother_birth_place VARCHAR(100) NULL,
    mother_birth_date DATE NULL,
    mother_education VARCHAR(50) NULL,
    mother_occupation VARCHAR(100) NULL,
    mother_income VARCHAR(100) NULL,
    mother_phone VARCHAR(30) NULL,
    guardian_name VARCHAR(150) NULL,
    guardian_nik VARCHAR(20) NULL,
    guardian_birth_place VARCHAR(100) NULL,
    guardian_birth_date DATE NULL,
    guardian_education VARCHAR(50) NULL,
    guardian_occupation VARCHAR(100) NULL,
    guardian_income VARCHAR(100) NULL,
    guardian_phone VARCHAR(30) NULL,
    guardian_wa VARCHAR(20) NULL,
    email VARCHAR(150) NULL,
    class_id VARCHAR(36) NOT NULL,
    active_status ENUM('AKTIF', 'MUTASI', 'LULUS') DEFAULT 'AKTIF',
    validation_status ENUM('VALID', 'RESIDU') DEFAULT 'RESIDU',
    document_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- 8. DATA MATA PELAJARAN & KITAB PER KELAS
CREATE TABLE subjects (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    subject_name VARCHAR(120) NOT NULL,
    kitab_name VARCHAR(120) NULL,
    teacher_name VARCHAR(150) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- 9. PENGATURAN KOMPONEN UJIAN & SKEMA PERHITUNGAN
CREATE TABLE exam_settings (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    calculation_mode ENUM('AVERAGE', 'WEIGHTED') NOT NULL DEFAULT 'AVERAGE',
    components JSON NOT NULL,
    predicate_rules JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (period_id) REFERENCES academic_periods(id) ON DELETE CASCADE
);

-- 10. NILAI UJIAN & NILAI AKHIR MATA PELAJARAN
CREATE TABLE subject_grades (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    subject_id VARCHAR(36) NOT NULL,
    component_scores JSON NOT NULL,
    final_score DECIMAL(5,2) NULL,
    predicate VARCHAR(5) NULL,
    description VARCHAR(150) NULL,
    updated_by VARCHAR(36) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_subject_period (period_id, student_id, subject_id),
    INDEX idx_grades_period_class (period_id, class_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- 11. ASPEK NILAI TARGET, CATATAN WALI KELAS, KEPUTUSAN & STATUS RAPOR
CREATE TABLE student_report_records (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    target_kitab_status VARCHAR(50) NULL,
    target_kitab_note TEXT NULL,
    target_hafalan_progress VARCHAR(100) NULL,
    target_hafalan_note TEXT NULL,
    target_security_has_violation BOOLEAN DEFAULT FALSE,
    target_security_resolved BOOLEAN DEFAULT TRUE,
    target_security_note TEXT NULL,
    target_attendance_sakit INT DEFAULT 0,
    target_attendance_izin INT DEFAULT 0,
    target_attendance_alpa INT DEFAULT 0,
    target_discipline_note TEXT NULL,
    homeroom_note TEXT NULL,
    promotion_decision VARCHAR(100) NULL,
    is_validated BOOLEAN DEFAULT FALSE,
    release_status_code VARCHAR(50) DEFAULT 'TERBIT',
    wa_sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_report_student_period (period_id, student_id),
    INDEX idx_report_period_class (period_id, class_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 12. MASTER STATUS TAYANG RAPOR (KUSTOMISASI ADMIN)
CREATE TABLE report_status_masters (
    id VARCHAR(50) NOT NULL,
    code VARCHAR(50) PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    message_body TEXT NOT NULL,
    action_instruction TEXT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 13. PENANDATANGAN DIGITAL QR CODE (CUSTOM VALIDATION LINK)
CREATE TABLE qr_signers (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    position_title VARCHAR(120) NOT NULL,
    identity_number VARCHAR(50) NULL,
    custom_slug VARCHAR(80) UNIQUE NOT NULL,
    show_on_identity_page BOOLEAN DEFAULT FALSE,
    show_on_transcript_page BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 14. LAYOUT SETTING & ASET VISUAL
CREATE TABLE layout_settings (
    id VARCHAR(36) PRIMARY KEY,
    kop_image_ref VARCHAR(255) NULL,
    logo_image_ref VARCHAR(255) NULL,
    footer_image_ref VARCHAR(255) NULL,
    footer_placement JSON NOT NULL,
    paper_size ENUM('A4', 'F4') DEFAULT 'A4',
    print_margin_mm INT DEFAULT 12,
    show_class_ledger_in_portal BOOLEAN DEFAULT TRUE,
    identity_fields_config JSON NOT NULL,
    target_aspects_config JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 15. LOG AKTIVITAS (AUDIT TRAIL)
CREATE TABLE activity_logs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NULL,
    actor_name VARCHAR(150) NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
