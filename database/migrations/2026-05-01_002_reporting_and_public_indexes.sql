-- Improve admin/public endpoint performance.
CREATE INDEX idx_incident_reports_status_created
    ON incident_reports (status, created_at);

CREATE INDEX idx_news_items_source_published
    ON news_items (source_id, published_at);

CREATE INDEX idx_contact_submissions_created
    ON contact_submissions (created_at);

CREATE INDEX idx_newsletter_subscribers_subscribed
    ON newsletter_subscribers (subscribed_at);
