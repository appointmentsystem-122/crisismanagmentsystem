-- Extra roles
INSERT INTO roles (code, name_en, name_ar, is_system) VALUES
('medical', 'Medical Team', 'فريق طبي', TRUE)
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_ar = VALUES(name_ar);

