-- Fix MySQL 8 strict mode issue on TIMESTAMP defaults.
ALTER TABLE external_feed_cache
    MODIFY COLUMN expires_at DATETIME NOT NULL;

CREATE INDEX idx_external_feed_cache_expires_at
    ON external_feed_cache (expires_at);
