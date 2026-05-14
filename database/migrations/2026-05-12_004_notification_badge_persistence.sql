-- Notification persistence hardening for existing databases.
-- Run this once after importing the updated project if your database was created before the notification fixes.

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
    read_at           TIMESTAMP     NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE system_notifications
    ADD COLUMN IF NOT EXISTS recipient_role VARCHAR(30) NULL AFTER id,
    ADD COLUMN IF NOT EXISTS recipient_user_id BIGINT NULL AFTER recipient_role,
    ADD COLUMN IF NOT EXISTS body TEXT NULL AFTER title,
    ADD COLUMN IF NOT EXISTS severity VARCHAR(20) NOT NULL DEFAULT 'info' AFTER body,
    ADD COLUMN IF NOT EXISTS entity_type VARCHAR(40) NULL AFTER severity,
    ADD COLUMN IF NOT EXISTS entity_id BIGINT NULL AFTER entity_type,
    ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE AFTER entity_id,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER is_read,
    ADD COLUMN IF NOT EXISTS read_at TIMESTAMP NULL AFTER created_at;

CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id BIGINT NOT NULL,
    user_id         BIGINT NOT NULL,
    read_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id, user_id),
    CONSTRAINT fk_notification_reads_notification FOREIGN KEY (notification_id) REFERENCES system_notifications(id) ON DELETE CASCADE,
    CONSTRAINT fk_notification_reads_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notification_reads_user (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
