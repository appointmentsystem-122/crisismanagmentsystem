-- Fix Emergency Team incident persistence support.
-- Run after the base schema if your database already exists:
-- mysql -u root -p crisiscontrol < database/migrations/2026-05-12_002_medical_incident_persistence.sql

INSERT INTO incident_types (code, name_en, name_ar, icon, sort_order, is_active)
VALUES ('gas', 'Gas Leak', 'تسرب غاز', '⚠', 5, TRUE)
ON DUPLICATE KEY UPDATE
    name_en = VALUES(name_en),
    name_ar = VALUES(name_ar),
    icon = VALUES(icon),
    sort_order = VALUES(sort_order),
    is_active = TRUE;
