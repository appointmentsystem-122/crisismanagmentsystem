-- Realistic baseline data (bilingual where supported)
-- Safe to run multiple times where INSERT IGNORE is used.

INSERT IGNORE INTO app_settings (setting_key, value_text) VALUES
('default_language', 'en'),
('default_theme', 'light'),
('maintenance_mode', '0'),
('map_center_lat', '31.95'),
('map_center_lng', '35.23'),
('incident_auto_verify', '0');

INSERT IGNORE INTO incident_types (code, name_en, name_ar, icon, color_hex, sort_order, is_active) VALUES
('fire', 'Fire', 'حريق', 'fa-fire', '#ef4444', 10, 1),
('flood', 'Flood', 'فيضان', 'fa-water', '#3b82f6', 20, 1),
('earthquake', 'Earthquake', 'زلزال', 'fa-house-crack', '#f59e0b', 30, 1),
('medical', 'Medical Emergency', 'طوارئ طبية', 'fa-truck-medical', '#10b981', 40, 1),
('accident', 'Accident', 'حادث', 'fa-car-burst', '#f97316', 50, 1),
('other', 'Other', 'أخرى', 'fa-circle-exclamation', '#6b7280', 99, 1);

-- Realistic active alerts (UTC-independent NOW)
INSERT INTO crisis_alerts (title_en, title_ar, body_en, body_ar, severity, starts_at, ends_at, created_by)
SELECT 'Heatwave Advisory', 'تحذير موجة حر',
       'Temperatures may exceed seasonal average. Stay hydrated and avoid peak sun hours.',
       'قد تتجاوز درجات الحرارة المعدل الموسمي. حافظ على شرب الماء وتجنب ساعات الذروة.',
       'warning', NOW() - INTERVAL 2 HOUR, NOW() + INTERVAL 10 HOUR, NULL
WHERE NOT EXISTS (
  SELECT 1 FROM crisis_alerts WHERE title_en = 'Heatwave Advisory' AND starts_at >= NOW() - INTERVAL 2 DAY
);

INSERT INTO crisis_alerts (title_en, title_ar, body_en, body_ar, severity, starts_at, ends_at, created_by)
SELECT 'Civil Defense Drill', 'تدريب الدفاع المدني',
       'Scheduled preparedness drill in central district. No immediate danger.',
       'تدريب جاهزية مجدول في المنطقة الوسطى. لا يوجد خطر فوري.',
       'info', NOW() - INTERVAL 1 HOUR, NOW() + INTERVAL 5 HOUR, NULL
WHERE NOT EXISTS (
  SELECT 1 FROM crisis_alerts WHERE title_en = 'Civil Defense Drill' AND starts_at >= NOW() - INTERVAL 2 DAY
);
