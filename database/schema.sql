-- =============================================================================
-- CrisisControl – Enterprise Crisis Management Database Schema
-- نظام إدارة الأزمات – قاعدة بيانات احترافية شاملة
-- =============================================================================
-- Compatible: MySQL 8+ / MariaDB 10.3+ / PostgreSQL 12+
-- Single-file schema: tables, indexes, constraints, seed data
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. SETTINGS (optional – uncomment per DB engine)
-- -----------------------------------------------------------------------------
-- MySQL:
-- SET NAMES utf8mb4;
-- SET CHARACTER SET utf8mb4;
-- SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- 1. REGIONS & GEOGRAPHY (المناطق والجغرافيا)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS regions (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name_en     VARCHAR(100) NOT NULL,
    name_ar     VARCHAR(100) NOT NULL,
    country_code VARCHAR(3)  NOT NULL DEFAULT 'PSE',
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cities (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    region_id   BIGINT       NOT NULL,
    code        VARCHAR(30)  NOT NULL,
    name_en     VARCHAR(100) NOT NULL,
    name_ar     VARCHAR(100) NOT NULL,
    lat         DECIMAL(10, 7) NULL,
    lng         DECIMAL(10, 7) NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cities_region FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE RESTRICT,
    UNIQUE INDEX uq_cities_region_code (region_id, code),
    INDEX idx_cities_region (region_id),
    INDEX idx_cities_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. ROLES & PERMISSIONS (الأدوار والصلاحيات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(30)  NOT NULL UNIQUE,
    name_en     VARCHAR(80)  NOT NULL,
    name_ar     VARCHAR(80)  NOT NULL,
    description TEXT         NULL,
    is_system   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(60)  NOT NULL UNIQUE,
    name_en     VARCHAR(100) NOT NULL,
    name_ar     VARCHAR(100) NOT NULL,
    module      VARCHAR(40)  NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id       BIGINT NOT NULL,
    permission_id BIGINT NOT NULL,
    granted_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    granted_by    BIGINT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    INDEX idx_rp_permission (permission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. USERS & AUTH (المستخدمون والمصادقة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    role_id           BIGINT       NOT NULL,
    email             VARCHAR(255) NOT NULL UNIQUE,
    password_hash     VARCHAR(255) NULL,
    full_name_en      VARCHAR(120) NOT NULL,
    full_name_ar      VARCHAR(120) NULL,
    phone             VARCHAR(30)  NULL,
    preferred_lang    VARCHAR(5)   NOT NULL DEFAULT 'en',
    preferred_theme   VARCHAR(10)  NOT NULL DEFAULT 'light',
    email_verified_at TIMESTAMP    NULL,
    last_login_at     TIMESTAMP    NULL,
    is_active         BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at        TIMESTAMP    NULL,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
    INDEX idx_users_email (email),
    INDEX idx_users_role (role_id),
    INDEX idx_users_deleted (deleted_at),
    INDEX idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
    id           BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT       NOT NULL,
    token_hash   VARCHAR(64)  NOT NULL,
    ip_address   VARCHAR(45)  NULL,
    user_agent   VARCHAR(500) NULL,
    expires_at   TIMESTAMP    NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE INDEX idx_sessions_token (token_hash),
    INDEX idx_sessions_user (user_id),
    INDEX idx_sessions_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
    id           BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT       NOT NULL,
    email        VARCHAR(255) NOT NULL,
    token_hash   VARCHAR(64)  NOT NULL,
    ip_address   VARCHAR(45)  NULL,
    user_agent   VARCHAR(500) NULL,
    expires_at   TIMESTAMP    NOT NULL,
    used_at      TIMESTAMP    NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE INDEX idx_password_resets_token (token_hash),
    INDEX idx_password_resets_user (user_id),
    INDEX idx_password_resets_expires (expires_at),
    INDEX idx_password_resets_used (used_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_preferences (
    id         BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    pref_key   VARCHAR(60)  NOT NULL,
    pref_value TEXT         NULL,
    updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE INDEX idx_user_pref (user_id, pref_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. INCIDENT TYPES & REPORTS (أنواع الحوادث والتقارير)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS incident_types (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(30)  NOT NULL UNIQUE,
    name_en     VARCHAR(80)  NOT NULL,
    name_ar     VARCHAR(80)  NOT NULL,
    icon        VARCHAR(50)  NULL,
    color_hex   VARCHAR(7)  NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_reports (
    id               BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    incident_type_id BIGINT        NOT NULL,
    title            VARCHAR(255)  NOT NULL,
    description      TEXT          NULL,
    location_text    VARCHAR(500)  NULL,
    lat              DECIMAL(10, 7) NULL,
    lng              DECIMAL(10, 7) NULL,
    city_id          BIGINT        NULL,
    status           VARCHAR(30)  NOT NULL DEFAULT 'pending',
    priority         VARCHAR(20)  NOT NULL DEFAULT 'medium',
    source           VARCHAR(20)  NOT NULL DEFAULT 'citizen',
    created_by_user_id BIGINT     NULL,
    verified_by_user_id BIGINT    NULL,
    verified_at      TIMESTAMP    NULL,
    resolved_at      TIMESTAMP    NULL,
    created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at       TIMESTAMP    NULL,
    CONSTRAINT fk_report_type FOREIGN KEY (incident_type_id) REFERENCES incident_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_report_city FOREIGN KEY (city_id) REFERENCES cities(id) ON DELETE SET NULL,
    CONSTRAINT fk_report_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_report_verified_by FOREIGN KEY (verified_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_reports_type (incident_type_id),
    INDEX idx_reports_status (status),
    INDEX idx_reports_created (created_at),
    INDEX idx_reports_location (lat, lng),
    INDEX idx_reports_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_report_attachments (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    report_id   BIGINT       NOT NULL,
    file_path   VARCHAR(500) NOT NULL,
    file_name   VARCHAR(255) NOT NULL,
    mime_type   VARCHAR(100) NOT NULL,
    file_size   INT          NOT NULL DEFAULT 0,
    uploaded_by BIGINT       NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_att_report FOREIGN KEY (report_id) REFERENCES incident_reports(id) ON DELETE CASCADE,
    CONSTRAINT fk_att_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_att_report (report_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_report_updates (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    report_id   BIGINT       NOT NULL,
    user_id     BIGINT       NULL,
    note        TEXT         NULL,
    status_old  VARCHAR(30)  NULL,
    status_new  VARCHAR(30)  NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_upd_report FOREIGN KEY (report_id) REFERENCES incident_reports(id) ON DELETE CASCADE,
    CONSTRAINT fk_upd_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_upd_report (report_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_notifications (
    id                BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    recipient_role    VARCHAR(30)   NULL,
    recipient_user_id BIGINT        NULL,
    title             VARCHAR(255)  NOT NULL,
    body              TEXT          NULL,
    severity          VARCHAR(20)   NOT NULL DEFAULT 'info',
    entity_type       VARCHAR(40)   NULL,
    entity_id         BIGINT        NULL,
    is_read           BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at           TIMESTAMP     NULL,
    CONSTRAINT fk_system_notif_user FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notif_role_read (recipient_role, is_read, created_at),
    INDEX idx_notif_user_read (recipient_user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id BIGINT NOT NULL,
    user_id         BIGINT NOT NULL,
    read_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id, user_id),
    CONSTRAINT fk_notification_reads_notification FOREIGN KEY (notification_id) REFERENCES system_notifications(id) ON DELETE CASCADE,
    CONSTRAINT fk_notification_reads_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notification_reads_user (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS external_feed_cache (
    id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    feed_key      VARCHAR(80)  NOT NULL UNIQUE,
    payload_json  LONGTEXT     NOT NULL,
    fetched_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at    DATETIME     NOT NULL,
    INDEX idx_feed_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Live map incidents (can link to report or be standalone)
CREATE TABLE IF NOT EXISTS map_incidents (
    id               BIGINT         NOT NULL AUTO_INCREMENT PRIMARY KEY,
    incident_type_id BIGINT         NOT NULL,
    report_id        BIGINT         NULL,
    name             VARCHAR(255)   NOT NULL,
    lat              DECIMAL(10, 7) NOT NULL,
    lng              DECIMAL(10, 7) NOT NULL,
    description      TEXT           NULL,
    is_active        BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_mapinc_type FOREIGN KEY (incident_type_id) REFERENCES incident_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_mapinc_report FOREIGN KEY (report_id) REFERENCES incident_reports(id) ON DELETE SET NULL,
    INDEX idx_mapinc_location (lat, lng),
    INDEX idx_mapinc_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. HOSPITALS (المستشفيات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hospitals (
    id            BIGINT         NOT NULL AUTO_INCREMENT PRIMARY KEY,
    city_id       BIGINT         NOT NULL,
    name_en       VARCHAR(200)   NOT NULL,
    name_ar       VARCHAR(200)   NULL,
    phone         VARCHAR(50)    NOT NULL,
    lat           DECIMAL(10, 7) NOT NULL,
    lng           DECIMAL(10, 7) NOT NULL,
    address       VARCHAR(500)   NULL,
    status        VARCHAR(20)   NOT NULL DEFAULT 'available',
    capacity_beds INT            NULL,
    is_active     BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_hospital_city FOREIGN KEY (city_id) REFERENCES cities(id) ON DELETE RESTRICT,
    UNIQUE INDEX uq_hospital_city_name (city_id, name_en(100)),
    INDEX idx_hospitals_city (city_id),
    INDEX idx_hospitals_status (status),
    INDEX idx_hospitals_location (lat, lng)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hospital_status_log (
    id          BIGINT    NOT NULL AUTO_INCREMENT PRIMARY KEY,
    hospital_id BIGINT    NOT NULL,
    status_old  VARCHAR(20) NULL,
    status_new  VARCHAR(20) NOT NULL,
    changed_by  BIGINT    NULL,
    changed_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hlog_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_hlog_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_hlog_hospital (hospital_id),
    INDEX idx_hlog_date (changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. SHELTERS (الملاجئ)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shelters (
    id                BIGINT         NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name_en           VARCHAR(200)   NOT NULL,
    name_ar           VARCHAR(200)   NULL,
    lat               DECIMAL(10, 7) NOT NULL,
    lng               DECIMAL(10, 7) NOT NULL,
    address           VARCHAR(500)   NULL,
    status            VARCHAR(20)   NOT NULL DEFAULT 'open',
    medical_available BOOLEAN        NOT NULL DEFAULT FALSE,
    capacity          INT            NULL,
    current_occupancy INT            NULL,
    is_active         BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_shelters_status (status),
    INDEX idx_shelters_location (lat, lng)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shelter_status_log (
    id          BIGINT    NOT NULL AUTO_INCREMENT PRIMARY KEY,
    shelter_id  BIGINT    NOT NULL,
    status_old  VARCHAR(20) NULL,
    status_new  VARCHAR(20) NOT NULL,
    changed_by  BIGINT    NULL,
    changed_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_slog_shelter FOREIGN KEY (shelter_id) REFERENCES shelters(id) ON DELETE CASCADE,
    CONSTRAINT fk_slog_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_slog_shelter (shelter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. EMERGENCY SERVICES (أرقام الطوارئ)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emergency_service_categories (
    id        BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code      VARCHAR(30) NOT NULL UNIQUE,
    name_en   VARCHAR(80) NOT NULL,
    name_ar   VARCHAR(80) NOT NULL,
    icon      VARCHAR(50) NULL,
    sort_order INT        NOT NULL DEFAULT 0,
    created_at TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS emergency_services (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT       NOT NULL,
    region_id   BIGINT       NULL,
    name_en     VARCHAR(120) NOT NULL,
    name_ar     VARCHAR(120) NULL,
    phone_number VARCHAR(30) NOT NULL,
    description TEXT         NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_es_category FOREIGN KEY (category_id) REFERENCES emergency_service_categories(id) ON DELETE RESTRICT,
    CONSTRAINT fk_es_region FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE SET NULL,
    UNIQUE INDEX uq_es_category_phone (category_id, phone_number),
    INDEX idx_es_category (category_id),
    INDEX idx_es_region (region_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. EVACUATION PLANS (خطط الإخلاء)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evacuation_plan_types (
    id                      BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code                    VARCHAR(30)  NOT NULL UNIQUE,
    name_en                 VARCHAR(80)  NOT NULL,
    name_ar                 VARCHAR(80)  NOT NULL,
    default_duration_seconds INT         NOT NULL DEFAULT 180,
    icon                    VARCHAR(50)  NULL,
    sort_order              INT          NOT NULL DEFAULT 0,
    is_active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evacuation_plan_steps (
    id              BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    plan_type_id    BIGINT       NOT NULL,
    step_order      INT          NOT NULL,
    title_en        VARCHAR(200) NOT NULL,
    title_ar        VARCHAR(200) NULL,
    description_en  TEXT         NULL,
    description_ar  TEXT         NULL,
    duration_seconds INT        NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_evac_plan FOREIGN KEY (plan_type_id) REFERENCES evacuation_plan_types(id) ON DELETE CASCADE,
    UNIQUE INDEX uq_evac_plan_step (plan_type_id, step_order),
    INDEX idx_evac_plan_order (plan_type_id, step_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. NEWS & ALERTS (الأخبار والتنبيهات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS news_sources (
    id             BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    rss_url        VARCHAR(500) NOT NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    last_fetched_at TIMESTAMP   NULL,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_news_source_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS news_items (
    id           BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    source_id    BIGINT       NOT NULL,
    external_id  VARCHAR(255) NULL,
    title        VARCHAR(500) NOT NULL,
    link         VARCHAR(1000) NOT NULL,
    description  TEXT         NULL,
    published_at TIMESTAMP    NULL,
    fetched_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_news_source FOREIGN KEY (source_id) REFERENCES news_sources(id) ON DELETE CASCADE,
    INDEX idx_news_published (published_at),
    INDEX idx_news_source (source_id),
    UNIQUE INDEX idx_news_external (source_id, external_id(100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crisis_alerts (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title_en    VARCHAR(255) NOT NULL,
    title_ar    VARCHAR(255) NULL,
    body_en     TEXT         NULL,
    body_ar     TEXT         NULL,
    severity    VARCHAR(20)  NOT NULL DEFAULT 'info',
    starts_at   TIMESTAMP    NOT NULL,
    ends_at     TIMESTAMP    NULL,
    created_by  BIGINT       NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_alert_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_alerts_dates (starts_at, ends_at),
    INDEX idx_alerts_severity (severity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 10. SEARCH INDEX (فهرس البحث)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS search_index (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title_en    VARCHAR(200) NOT NULL,
    title_ar    VARCHAR(200) NULL,
    url         VARCHAR(500) NOT NULL,
    keywords_en VARCHAR(500) NULL,
    keywords_ar VARCHAR(500) NULL,
    category    VARCHAR(40)  NOT NULL,
    icon        VARCHAR(50)  NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE INDEX uq_search_url (url(255)),
    FULLTEXT INDEX ft_search (title_en, title_ar, keywords_en, keywords_ar)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 11. CONTACT & FEEDBACK (التواصل والملاحظات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_submissions (
    id         BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    email      VARCHAR(255) NOT NULL,
    subject    VARCHAR(255) NULL,
    message    TEXT         NOT NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'new',
    replied_at TIMESTAMP    NULL,
    replied_by BIGINT       NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_contact_replied_by FOREIGN KEY (replied_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_contact_status (status),
    INDEX idx_contact_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id             BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email          VARCHAR(255) NOT NULL UNIQUE,
    subscribed_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unsubscribed_at TIMESTAMP   NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    INDEX idx_nl_email (email),
    INDEX idx_nl_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 12. AUDIT LOG (سجل التدقيق)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NULL,
    action      VARCHAR(60)  NOT NULL,
    entity_type VARCHAR(60)  NOT NULL,
    entity_id   BIGINT       NULL,
    old_value   TEXT         NULL,
    new_value   TEXT         NULL,
    ip_address  VARCHAR(45)  NULL,
    user_agent  VARCHAR(500) NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 13. APP SETTINGS (إعدادات التطبيق)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(80)  NOT NULL UNIQUE,
    value_text  TEXT         NULL,
    value_json  TEXT         NULL,
    description VARCHAR(255) NULL,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_settings_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. NOTIFICATIONS (الإشعارات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_templates (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(40)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    channel     VARCHAR(20)  NOT NULL,
    subject     VARCHAR(255) NULL,
    body_html   TEXT         NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    template_id BIGINT       NULL,
    channel     VARCHAR(20)  NOT NULL,
    subject     VARCHAR(255) NULL,
    body        TEXT         NULL,
    read_at     TIMESTAMP    NULL,
    sent_at     TIMESTAMP    NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_template FOREIGN KEY (template_id) REFERENCES notification_templates(id) ON DELETE SET NULL,
    INDEX idx_notif_user (user_id),
    INDEX idx_notif_read (read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 15. EMERGENCY TEAM PORTAL (بوابة فريق الطوارئ – دور medical)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emergency_team_dispatch_units (
    id                   BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name                 VARCHAR(200) NOT NULL,
    unit_kind            VARCHAR(80)  NOT NULL,
    status               VARCHAR(20)  NOT NULL DEFAULT 'Available',
    eta_minutes          INT          NULL,
    assigned_report_id   BIGINT       NULL,
    sort_order           INT          NOT NULL DEFAULT 0,
    created_at           TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_etunit_report FOREIGN KEY (assigned_report_id) REFERENCES incident_reports(id) ON DELETE SET NULL,
    INDEX idx_etunit_status (status),
    INDEX idx_etunit_assigned (assigned_report_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS emergency_team_checklist_items (
    id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(500) NOT NULL,
    priority      VARCHAR(10)  NOT NULL DEFAULT 'medium',
    is_completed  BOOLEAN      NOT NULL DEFAULT FALSE,
    sort_order    INT          NOT NULL DEFAULT 0,
    created_by    BIGINT       NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at    TIMESTAMP    NULL,
    CONSTRAINT fk_etcheck_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_etcheck_done (is_completed),
    INDEX idx_etcheck_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS emergency_team_activity_log (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NULL,
    category    VARCHAR(40)  NOT NULL,
    message     VARCHAR(500) NOT NULL,
    meta_json   LONGTEXT     NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_etact_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_etact_created (created_at),
    INDEX idx_etact_cat (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS emergency_team_console_settings (
    user_id       BIGINT       NOT NULL PRIMARY KEY,
    settings_json LONGTEXT     NOT NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_etsettings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SEED DATA – بيانات أولية
-- =============================================================================

-- Regions
INSERT INTO regions (code, name_en, name_ar) VALUES
('gaza', 'Gaza Strip', 'قطاع غزة'),
('westbank', 'West Bank', 'الضفة الغربية')
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

-- Cities (West Bank + Gaza reference)
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'nablus', 'Nablus', 'نابلس', 32.2211, 35.2544 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'ramallah', 'Ramallah', 'رام الله', 31.9038, 35.2040 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'hebron', 'Hebron', 'الخليل', 31.5326, 35.0998 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'jerusalem', 'Jerusalem', 'القدس', 31.7683, 35.2137 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'bethlehem', 'Bethlehem', 'بيت لحم', 31.7054, 35.2024 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'tulkarm', 'Tulkarm', 'طولكرم', 32.3101, 35.0284 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);
INSERT INTO cities (region_id, code, name_en, name_ar, lat, lng)
SELECT r.id, 'jenin', 'Jenin', 'جنين', 32.4577, 35.2997 FROM regions r WHERE r.code = 'westbank' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar), lat = VALUES(lat), lng = VALUES(lng);

-- Roles
INSERT INTO roles (code, name_en, name_ar, is_system) VALUES
('admin', 'Administrator', 'مدير النظام', TRUE),
('operator', 'Operator', 'مشغل', TRUE),
('medical', 'Medical Team', 'فريق طبي', TRUE),
('citizen', 'Citizen', 'مواطن', TRUE),
('guest', 'Guest', 'زائر', TRUE)
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

-- Incident types (matching Breakingnews.html)
INSERT INTO incident_types (code, name_en, name_ar, icon, sort_order) VALUES
('fire', 'Fire', 'حريق', '🔥', 1),
('explosion', 'Explosion', 'انفجار', '💥', 2),
('flood', 'Flood', 'فيضان', '🌊', 3),
('accident', 'Accident', 'حادث', '🚗', 4),
('gas', 'Gas Leak', 'تسرب غاز', '⚠', 5),
('other', 'Other', 'أخرى', '⚠', 6)
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

-- Emergency service categories
INSERT INTO emergency_service_categories (code, name_en, name_ar, icon, sort_order) VALUES
('police', 'Police', 'الشرطة', 'fa-shield', 1),
('fire', 'Fire Department', 'الإطفاء', 'fa-fire', 2),
('medical', 'Ambulance / Medical', 'الإسعاف', 'fa-truck-medical', 3)
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

-- Emergency services (Palestine 100, 101, 102)
INSERT INTO emergency_services (category_id, name_en, name_ar, phone_number, sort_order)
SELECT id, 'Police', 'الشرطة', '100', 1 FROM emergency_service_categories WHERE code = 'police' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);
INSERT INTO emergency_services (category_id, name_en, name_ar, phone_number, sort_order)
SELECT id, 'Fire Department', 'الإطفاء', '102', 1 FROM emergency_service_categories WHERE code = 'fire' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);
INSERT INTO emergency_services (category_id, name_en, name_ar, phone_number, sort_order)
SELECT id, 'Ambulance', 'الإسعاف', '101', 1 FROM emergency_service_categories WHERE code = 'medical' LIMIT 1
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

-- Evacuation plan types
INSERT INTO evacuation_plan_types (code, name_en, name_ar, default_duration_seconds, sort_order) VALUES
('fire', 'Fire', 'حريق', 180, 1),
('flood', 'Flood', 'فيضان', 300, 2),
('earthquake', 'Earthquake', 'زلزال', 120, 3),
('hurricane', 'Hurricane', 'إعصار', 240, 4)
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), default_duration_seconds = VALUES(default_duration_seconds);

-- Evacuation steps (fire)
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 1, 'Stay low and avoid smoke', 'ابق منخفضاً وتجنب الدخان', 'Stay low and avoid smoke' FROM evacuation_plan_types WHERE code = 'fire' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 2, 'Turn off gas if safe', 'أغلق الغاز إن أمكن', 'Turn off gas if safe' FROM evacuation_plan_types WHERE code = 'fire' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 3, 'Exit using emergency stairs', 'اخرج باستخدام السلالم الطارئة', 'Exit using emergency stairs' FROM evacuation_plan_types WHERE code = 'fire' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 4, 'Move to open area', 'انتقل إلى منطقة مفتوحة', 'Move to open area' FROM evacuation_plan_types WHERE code = 'fire' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);

-- Evacuation steps (flood)
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 1, 'Move to higher ground', 'انتقل إلى أرض مرتفعة', 'Move to higher ground' FROM evacuation_plan_types WHERE code = 'flood' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 2, 'Avoid bridges', 'تجنب الجسور', 'Avoid bridges' FROM evacuation_plan_types WHERE code = 'flood' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 3, 'Carry emergency kit', 'احمل حقيبة الطوارئ', 'Carry emergency kit' FROM evacuation_plan_types WHERE code = 'flood' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 4, 'Follow evacuation signs', 'اتبع لافتات الإخلاء', 'Follow evacuation signs' FROM evacuation_plan_types WHERE code = 'flood' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);

-- Evacuation steps (earthquake)
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 1, 'Drop, Cover, Hold', 'انبطح، غطّ، تمسك', 'Drop, Cover, Hold' FROM evacuation_plan_types WHERE code = 'earthquake' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 2, 'Exit after shaking', 'اخرج بعد توقف الاهتزاز', 'Exit after shaking' FROM evacuation_plan_types WHERE code = 'earthquake' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 3, 'Avoid buildings', 'تجنب المباني', 'Avoid buildings' FROM evacuation_plan_types WHERE code = 'earthquake' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 4, 'Go to assembly point', 'اذهب إلى نقطة التجمع', 'Go to assembly point' FROM evacuation_plan_types WHERE code = 'earthquake' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);

-- Evacuation steps (hurricane)
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 1, 'Secure windows', 'أمّن النوافذ', 'Secure windows' FROM evacuation_plan_types WHERE code = 'hurricane' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 2, 'Disconnect utilities', 'افصل المرافق', 'Disconnect utilities' FROM evacuation_plan_types WHERE code = 'hurricane' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 3, 'Evacuate coastal areas', 'أخلِ المناطق الساحلية', 'Evacuate coastal areas' FROM evacuation_plan_types WHERE code = 'hurricane' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);
INSERT INTO evacuation_plan_steps (plan_type_id, step_order, title_en, title_ar, description_en)
SELECT id, 4, 'Follow official route', 'اتبع المسار الرسمي', 'Follow official route' FROM evacuation_plan_types WHERE code = 'hurricane' LIMIT 1
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en);

-- Search index (from search.js SEARCH_INDEX)
INSERT INTO search_index (title_en, title_ar, url, keywords_en, keywords_ar, category, icon, sort_order) VALUES
('Emergency Numbers', 'أرقام الطوارئ', 'emergencynumber.html', 'emergency, police, ambulance, fire, 100, 101, 102', 'طوارئ، شرطة، إسعاف، إطفاء', 'emergency', 'fa-phone', 1),
('Evacuation Plans', 'خطط الإخلاء', 'evacuation-side.html', 'evacuation, disaster, safety, route', 'إخلاء، كارثة، سلامة، مسار', 'safety', 'fa-route', 2),
('Shelters', 'الملاجئ', 'shelters.html', 'shelter, refuge, emergency shelter', 'ملجأ، ملاجئ طوارئ', 'safety', 'fa-house', 3),
('Hospitals', 'المستشفيات', 'hospital.html', 'hospital, medical, health, ambulance', 'مستشفى، طب، صحة، إسعاف', 'emergency', 'fa-hospital', 4),
('Breaking News', 'الأخبار العاجلة', 'Breakingnews.html', 'news, breaking, alert, update', 'أخبار، عاجل، تنبيه', 'news', 'fa-bolt', 5),
('News & Updates', 'الأخبار والتحديثات', 'news.html', 'news, updates, weather, flood', 'أخبار، تحديثات، طقس، فيضان', 'news', 'fa-newspaper', 6),
('Resources', 'المصادر', 'resources.html', 'resources, guides, help', 'مصادر، أدلة، مساعدة', 'info', 'fa-book', 7),
('Contact Us', 'اتصل بنا', 'contact-us.html', 'contact, support, help', 'تواصل، دعم، مساعدة', 'info', 'fa-envelope', 8),
('Social Media', 'وسائل التواصل', 'socialmedia.html', 'social, twitter, facebook', 'تواصل، تويتر، فيسبوك', 'info', 'fa-share-nodes', 9),
('Home', 'الرئيسية', 'index.html', 'home, dashboard, map', 'رئيسية، خريطة', 'general', 'fa-home', 10)
ON DUPLICATE KEY UPDATE title_en = VALUES(title_en), title_ar = VALUES(title_ar), url = VALUES(url), keywords_en = VALUES(keywords_en), keywords_ar = VALUES(keywords_ar), category = VALUES(category), icon = VALUES(icon), sort_order = VALUES(sort_order);

-- News source (Google News RSS)
INSERT INTO news_sources (name, rss_url, is_active) VALUES
('Palestine Disaster News', 'https://news.google.com/rss/search?q=(earthquake+OR+flood+OR+fire+OR+explosion+OR+disaster)+AND+(Palestine+OR+Gaza+OR+West+Bank)&hl=en-US&gl=US&ceid=US:en', TRUE)
ON DUPLICATE KEY UPDATE rss_url = VALUES(rss_url);

-- Default app settings
INSERT INTO app_settings (setting_key, value_text, description) VALUES
('default_language', 'en', 'Default UI language'),
('default_theme', 'light', 'Default theme: light | dark'),
('maintenance_mode', '0', '1 = maintenance mode'),
('map_center_lat', '31.95', 'Default map center latitude'),
('map_center_lng', '35.23', 'Default map center longitude'),
('incident_auto_verify', '0', 'Auto-verify citizen reports: 0 | 1')
ON DUPLICATE KEY UPDATE value_text = VALUES(value_text);

-- =============================================================================
-- HOSPITALS SEED (from hospitals.js)
-- =============================================================================
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'An-Najah National University Hospital', '+970 9 233 1471', 32.239261, 35.245666, 'available' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Rafidia Hospital', '+970 9 239 0390', 32.2253, 35.2414, 'busy' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'National Hospital', '+970 9 238 3599', 32.2274, 35.2621, 'available' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Arab Specialized Hospital', '+970 9 235 3000', 32.2270, 35.2395, 'available' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Arab Evangelical Hospital', '+970 9 238 3818', 32.2272, 35.2591, 'busy' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Martyrs Medical Complex', '+970 9 232 1589', 32.2272, 35.2231, 'busy' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Nablus Specialty Hospital', '+970 9 234 1501', 32.2285, 35.2443, 'available' FROM cities c WHERE c.code = 'nablus' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Palestine Medical Complex', '+970 2 298 2222', 31.8994, 35.2081, 'available' FROM cities c WHERE c.code = 'ramallah' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Istishari Arab Hospital', '+970 2 294 4444', 31.9337, 35.1634, 'available' FROM cities c WHERE c.code = 'ramallah' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Princess Alia Governmental Hospital', '+970 2 222 8127', 31.5304, 35.0999, 'busy' FROM cities c WHERE c.code = 'hebron' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Al-Ahli Hospital', '+970 2 222 9247', 31.5565, 35.0830, 'available' FROM cities c WHERE c.code = 'hebron' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Makassed Hospital', '+972 2 627 0222', 31.7809, 35.2459, 'available' FROM cities c WHERE c.code = 'jerusalem' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Augusta Victoria Hospital (Al-Muttala)', '+972 2 627 9911', 31.7867, 35.2492, 'available' FROM cities c WHERE c.code = 'jerusalem' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Beit Jala Governmental Hospital', '+970 2 274 1161', 31.7111, 35.1975, 'available' FROM cities c WHERE c.code = 'bethlehem' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Thabet Thabet Hospital', '+970 9 267 1021', 32.3162, 35.0288, 'busy' FROM cities c WHERE c.code = 'tulkarm' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);
INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status)
SELECT c.id, 'Jenin Governmental Hospital', '+970 4 250 1021', 32.4646, 35.2938, 'busy' FROM cities c WHERE c.code = 'jenin' LIMIT 1
ON DUPLICATE KEY UPDATE phone = VALUES(phone), lat = VALUES(lat), lng = VALUES(lng), status = VALUES(status);

-- Shelters seed (from shelters.js)
INSERT INTO shelters (name_en, lat, lng, status, medical_available, capacity, current_occupancy) VALUES
('Central School Shelter', 31.952, 35.231, 'open', TRUE, 200, 80),
('Mall Underground Shelter', 31.947, 35.227, 'full', FALSE, 150, 150),
('City Stadium Shelter', 31.956, 35.235, 'open', TRUE, 300, 120),
('Community Center Shelter', 31.949, 35.238, 'open', FALSE, 100, 45);

-- Emergency team portal (default units + checklist when tables are empty)
INSERT INTO emergency_team_dispatch_units (name, unit_kind, status, eta_minutes, assigned_report_id, sort_order)
SELECT v.name, v.unit_kind, v.status, v.eta, v.rid, v.ord FROM (
    SELECT 'Fire Response Team A' AS name, 'Firefighters' AS unit_kind, 'Available' AS status, NULL AS eta, NULL AS rid, 1 AS ord
    UNION ALL SELECT 'Medical Unit 3', 'Paramedics', 'Available', NULL, NULL, 2
    UNION ALL SELECT 'Rescue Squad B', 'Search & Rescue', 'On Route', 7, NULL, 3
    UNION ALL SELECT 'Civil Support Unit', 'Volunteers', 'Available', NULL, NULL, 4
) v
WHERE (SELECT COUNT(*) FROM emergency_team_dispatch_units) = 0;

INSERT INTO emergency_team_checklist_items (title, priority, is_completed, sort_order, created_by)
SELECT v.title, v.pri, v.done, v.ord, NULL FROM (
    SELECT 'Verify radio channels and emergency contact list.' AS title, 'high' AS pri, FALSE AS done, 1 AS ord
    UNION ALL SELECT 'Confirm nearest hospital availability for incoming cases.', 'medium', FALSE, 2
    UNION ALL SELECT 'Prepare evacuation guidance checklist for residents.', 'low', TRUE, 3
    UNION ALL SELECT 'Coordinate with shelter admin for intake readiness.', 'medium', FALSE, 4
) v
WHERE (SELECT COUNT(*) FROM emergency_team_checklist_items WHERE deleted_at IS NULL) = 0;

-- =============================================================================
-- END OF SCHEMA
-- =============================================================================
-- MySQL: SET FOREIGN_KEY_CHECKS = 1;
