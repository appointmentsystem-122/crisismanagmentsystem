-- Emergency Team (medical role) portal tables: units, checklist, activity, console settings
-- Run after base schema: mysql -u root -p crisiscontrol < database/migrations/2026-05-12_001_emergency_team_portal.sql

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
