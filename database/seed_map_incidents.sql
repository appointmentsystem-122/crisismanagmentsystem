-- Optional: demo points for the home map (map_incidents table)
-- Run after schema.sql: mysql ... < seed_map_incidents.sql

INSERT INTO map_incidents (incident_type_id, name, lat, lng, description, is_active)
SELECT id, 'Flood Warning - North District', 31.960, 35.230, 'Demo / seeded', 1 FROM incident_types WHERE code = 'flood' LIMIT 1;
INSERT INTO map_incidents (incident_type_id, name, lat, lng, description, is_active)
SELECT id, 'Electrical Fire - Market Area', 31.950, 35.240, 'Demo / seeded', 1 FROM incident_types WHERE code = 'fire' LIMIT 1;
