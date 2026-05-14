# CrisisControl – قاعدة البيانات

ملف واحد لجميع الجداول والبيانات الأولية: `schema.sql`

## التشغيل

### MySQL / MariaDB
```bash
mysql -u root -p your_database_name < schema.sql
```
أو من داخل عميل MySQL:
```sql
SOURCE /path/to/database/schema.sql;
```

### إنشاء قاعدة بيانات جديدة
```sql
CREATE DATABASE crisiscontrol CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE crisiscontrol;
SOURCE schema.sql;
```

## محتويات الملف

| القسم | الجداول | الوصف |
|--------|---------|--------|
| **المناطق والجغرافيا** | `regions`, `cities` | قطاع غزة، الضفة، المدن |
| **الأدوار والصلاحيات** | `roles`, `permissions`, `role_permissions` | RBAC |
| **المستخدمون** | `users`, `user_sessions`, `user_preferences` | تسجيل دخول، جلسات، تفضيلات |
| **التقارير والحوادث** | `incident_types`, `incident_reports`, `incident_report_attachments`, `incident_report_updates`, `map_incidents` | تقارير المواطنين، الخريطة الحية |
| **المستشفيات** | `hospitals`, `hospital_status_log` | المستشفيات وسجل الحالة |
| **الملاجئ** | `shelters`, `shelter_status_log` | الملاجئ وسجل الحالة |
| **أرقام الطوارئ** | `emergency_service_categories`, `emergency_services` | 100، 101، 102 |
| **خطط الإخلاء** | `evacuation_plan_types`, `evacuation_plan_steps` | حريق، فيضان، زلزال، إعصار |
| **الأخبار والتنبيهات** | `news_sources`, `news_items`, `crisis_alerts` | RSS، تنبيهات الأزمة |
| **البحث** | `search_index` | فهرس الصفحات + FULLTEXT |
| **التواصل** | `contact_submissions`, `newsletter_subscribers` | نموذج اتصل بنا، النشرة البريدية |
| **التدقيق والإعدادات** | `audit_log`, `app_settings` | سجل التغييرات، إعدادات التطبيق |
| **الإشعارات** | `notification_templates`, `notifications` | قوالب وإشعارات المستخدمين |

## ملاحظات للاستخدام مع PostgreSQL

إذا استخدمت PostgreSQL بدل MySQL:
- استبدل `AUTO_INCREMENT` بـ `SERIAL` أو `BIGSERIAL`.
- استبدل `ON UPDATE CURRENT_TIMESTAMP` ب trigger أو احذفه.
- استبدل `ON DUPLICATE KEY UPDATE` بـ `ON CONFLICT ... DO UPDATE`.
- نوع `BOOLEAN` و `TEXT` و `TIMESTAMP` متوافقة.

## الترميز

الجدول والعمود: `utf8mb4_unicode_ci` لدعم العربية والإنجليزية بشكل كامل.
