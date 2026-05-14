<?php

/**
 * CrisisControl API – single entry (enterprise-style routing)
 *
 * Query: GET/POST api/index.php?path=auth/login
 */
declare(strict_types=1);

use CrisisControl\Http\Request;
use CrisisControl\Http\Response;
use CrisisControl\Services\AdminService;
use CrisisControl\Services\AuthService;
use CrisisControl\Services\MedicalTeamService;
use CrisisControl\Services\ContactService;
use CrisisControl\Services\ExternalFeedService;
use CrisisControl\Services\NewsletterService;
use CrisisControl\Services\PublicDataService;
use CrisisControl\Services\ReportService;
use CrisisControl\Util\RateLimiter;

require __DIR__ . '/bootstrap.php';

$config = CrisisControl\loadConfig();
CrisisControl\initApp($config);

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    Response::cors();
    Response::handleOptions();
}

Response::cors();

$method = Request::method();
$path = Request::path();
$segments = $path === '' ? [] : explode('/', $path);

if (($segments[0] ?? '') === 'health' && $method === 'GET') {
    Response::success(['status' => 'ok', 'time' => date('c')]);
}

try {
    $pdo = CrisisControl\createPdo($config);
} catch (Throwable $e) {
    CrisisControl\handleFatal($e, $config);
}

$appCfg = $config['app'];
$sessionTtl = (int) ($appCfg['session_ttl_seconds'] ?? 2592000);
$defaultLat = (float) ($appCfg['default_map_lat'] ?? 31.95);
$defaultLng = (float) ($appCfg['default_map_lng'] ?? 35.23);

$auth = new AuthService($pdo, $sessionTtl);
$publicData = new PublicDataService($pdo, $defaultLat, $defaultLng);
$reports = new ReportService($pdo);
$newsletter = new NewsletterService($pdo);
$contact = new ContactService($pdo);
$admin = new AdminService($pdo);
$medicalTeam = new MedicalTeamService($pdo);
$externalFeed = new ExternalFeedService($pdo);

try {
    dispatch(
        $method,
        $segments,
        $auth,
        $publicData,
        $reports,
        $newsletter,
        $contact,
        $admin,
        $medicalTeam,
        $externalFeed
    );
} catch (Throwable $e) {
    CrisisControl\handleFatal($e, $config);
}

/**
 * @param list<string> $segments
 */
function dispatch(
    string $method,
    array $segments,
    AuthService $auth,
    PublicDataService $publicData,
    ReportService $reports,
    NewsletterService $newsletter,
    ContactService $contact,
    AdminService $admin,
    MedicalTeamService $medicalTeam,
    ExternalFeedService $externalFeed
): void {
    $a0 = $segments[0] ?? '';
    $a1 = $segments[1] ?? '';
    $a2 = $segments[2] ?? '';
    $a3 = $segments[3] ?? '';

    // --- Auth ---
    if ($a0 === 'auth') {
        $ip = Request::clientIp();
        if ($a1 === 'login' && $method === 'POST' && !RateLimiter::allow('auth_login:' . $ip, 25, 300)) {
            Response::error('Too many requests', 429, 'RATE_LIMIT');
        }
        if ($a1 === 'register' && $method === 'POST' && !RateLimiter::allow('auth_register:' . $ip, 15, 300)) {
            Response::error('Too many requests', 429, 'RATE_LIMIT');
        }
        if ($a1 === 'forgot-password' && $method === 'POST' && !RateLimiter::allow('auth_forgot:' . $ip, 8, 300)) {
            Response::error('Too many requests', 429, 'RATE_LIMIT');
        }
        if ($a1 === 'login' && $method === 'POST') {
            $body = Request::json();
            $out = $auth->login(
                (string) ($body['email'] ?? ''),
                (string) ($body['password'] ?? '')
            );
            Response::success($out);
        }
        if ($a1 === 'register' && $method === 'POST') {
            $body = Request::json();
            $out = $auth->register(
                (string) ($body['full_name'] ?? ''),
                (string) ($body['email'] ?? ''),
                (string) ($body['password'] ?? '')
            );
            Response::success($out, 201);
        }
        if ($a1 === 'logout' && $method === 'POST') {
            $auth->logout(Request::bearerToken());
        }
        if ($a1 === 'me' && $method === 'GET') {
            $user = $auth->requireAuth();
            Response::success($auth->publicUser($user));
        }
        if ($a1 === 'me' && $method === 'PATCH') {
            $user = $auth->requireAuth();
            $body = Request::json();
            Response::success($auth->updateMe((int) $user['id'], $body));
        }
        if ($a1 === 'forgot-password' && $method === 'POST') {
            $body = Request::json();
            Response::success($auth->requestPasswordReset((string) ($body['email'] ?? '')));
        }
        if ($a1 === 'reset-password' && $method === 'POST') {
            $body = Request::json();
            Response::success(
                $auth->resetPassword(
                    (string) ($body['token'] ?? ''),
                    (string) ($body['new_password'] ?? '')
                )
            );
        }
        if ($a1 === 'change-password' && $method === 'POST') {
            $user = $auth->requireAuth();
            $body = Request::json();
            Response::success(
                $auth->changePassword(
                    (int) $user['id'],
                    (string) ($body['current_password'] ?? ''),
                    (string) ($body['new_password'] ?? '')
                )
            );
        }
        if ($a1 === 'sessions' && $method === 'GET') {
            $user = $auth->requireAuth();
            Response::success($auth->listSessions((int) $user['id']));
        }
        if ($a1 === 'sessions' && $a2 !== '' && ctype_digit($a2) && $method === 'DELETE') {
            $user = $auth->requireAuth();
            Response::success($auth->revokeSession((int) $user['id'], (int) $a2));
        }
        Response::error('Not found', 404, 'NOT_FOUND');
    }

    // --- Public data ---
    if ($a0 === 'map' && $method === 'GET') {
        Response::success($publicData->mapBundle());
    }
    if ($a0 === 'hospitals' && $method === 'GET') {
        Response::success($publicData->hospitalsList());
    }
    if ($a0 === 'shelters' && $method === 'GET') {
        Response::success($publicData->sheltersList());
    }
    if ($a0 === 'emergency-services' && $method === 'GET') {
        Response::success($publicData->emergencyServices());
    }
    if ($a0 === 'evacuation-plans' && $method === 'GET') {
        Response::success($publicData->evacuationPlans());
    }
    if ($a0 === 'crisis-alerts' && $method === 'GET') {
        Response::success($publicData->crisisAlerts());
    }
    if ($a0 === 'app-settings' && $method === 'GET') {
        Response::success($publicData->appSettingsPublic());
    }
    if ($a0 === 'news' && $method === 'GET') {
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 20;
        Response::success($publicData->newsList($limit));
    }
    if ($a0 === 'search' && $method === 'GET') {
        $q = isset($_GET['q']) ? (string) $_GET['q'] : '';
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 20;
        Response::success($publicData->search($q, $limit));
    }
    if ($a0 === 'live' && $a1 === 'overview' && $method === 'GET') {
        $lat = isset($_GET['lat']) ? (float) $_GET['lat'] : 31.95;
        $lng = isset($_GET['lng']) ? (float) $_GET['lng'] : 35.23;
        Response::success($externalFeed->liveOverview($lat, $lng));
    }

    // --- Reports (optional auth: citizen token attaches user) ---
    if ($a0 === 'reports' && $a1 === 'mine' && $method === 'GET') {
        $user = $auth->requireAuth();
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
        $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
        Response::success($reports->listReportsByUser((int) $user['id'], $limit, $offset));
    }
    if ($a0 === 'reports' && $a1 !== '' && ctype_digit($a1) && $a2 === '' && $method === 'GET') {
        $user = $auth->requireAuth();
        Response::success($reports->getReportForActor((int) $a1, (int) $user['id'], (string) ($user['role_code'] ?? 'citizen')));
    }
    if ($a0 === 'reports' && $a1 !== '' && ctype_digit($a1) && $a2 === '' && $method === 'DELETE') {
        $user = $auth->requireAuth();
        Response::success($reports->deleteReportForActor((int) $a1, (int) $user['id'], (string) ($user['role_code'] ?? 'citizen')));
    }
    // (moved below) privileged report lookup handled by getReportForActor()
    if ($a0 === 'reports' && $a1 !== '' && ctype_digit($a1) && $a2 === 'timeline' && $method === 'GET') {
        $auth->requireRoles(['admin', 'operator', 'medical']);
        Response::success($reports->getReportTimeline((int) $a1));
    }
    if ($a0 === 'reports' && $method === 'POST') {
        if (!RateLimiter::allow('reports_create:' . Request::clientIp(), 30, 300)) {
            Response::error('Too many requests', 429, 'RATE_LIMIT');
        }
        $body = Request::json();
        $user = $auth->authenticateBearer(Request::bearerToken());
        $uid = $user ? (int) $user['id'] : null;
        Response::success($reports->createCitizenReport($body, $uid), 201);
    }

    if ($a0 === 'newsletter' && $method === 'POST') {
        $body = Request::json();
        Response::success($newsletter->subscribe((string) ($body['email'] ?? '')));
    }

    if ($a0 === 'contact' && $method === 'POST') {
        if (!RateLimiter::allow('contact_submit:' . Request::clientIp(), 10, 300)) {
            Response::error('Too many requests', 429, 'RATE_LIMIT');
        }
        Response::success($contact->submit(Request::json()));
    }

    // --- User notifications (citizen/any authenticated role) ---
    if ($a0 === 'notifications' && $method === 'GET' && $a1 === '') {
        $user = $auth->requireAuth();
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 20;
        Response::success(
            $admin->listNotificationsForActor((int) $user['id'], (string) ($user['role_code'] ?? ''), $limit)
        );
    }
    if ($a0 === 'notifications' && $a1 === 'unread-count' && $method === 'GET') {
        $user = $auth->requireAuth();
        Response::success([
            'count' => $admin->unreadNotificationCountForActor(
                (string) ($user['role_code'] ?? ''),
                (int) $user['id']
            ),
        ]);
    }
    if ($a0 === 'notifications' && $a1 !== '' && ctype_digit($a1) && $a2 === 'read' && $method === 'PATCH') {
        $user = $auth->requireAuth();
        Response::success(
            $admin->markNotificationRead(
                (int) $a1,
                (string) ($user['role_code'] ?? ''),
                (int) $user['id']
            )
        );
    }
    if ($a0 === 'notifications' && $a1 === 'read-all' && $method === 'PATCH') {
        $user = $auth->requireAuth();
        Response::success(
            $admin->markAllNotificationsReadForActor(
                (string) ($user['role_code'] ?? ''),
                (int) $user['id']
            )
        );
    }

    // --- Admin / operator API ---
    if ($a0 === 'admin') {
        $actor = $auth->requireRoles(['admin', 'operator']);
        $actorId = (int) $actor['id'];
        $isAdmin = (($actor['role_code'] ?? '') === 'admin');

        if ($a1 === 'dashboard' && $a2 === 'stats' && $method === 'GET') {
            Response::success($admin->dashboardStats());
        }
        if ($a1 === 'health' && $a2 === 'ops' && $method === 'GET') {
            Response::success($admin->opsHealthSnapshot());
        }
        if ($a1 === 'reports' && $method === 'POST' && $a2 === '') {
            Response::success($reports->createStaffReport(Request::json(), $actorId), 201);
        }
        if ($a1 === 'hospitals' && $method === 'GET' && $a2 === '') {
            Response::success($admin->listHospitalsForAdmin());
        }
        if ($a1 === 'shelters' && $method === 'GET' && $a2 === '') {
            Response::success($admin->listSheltersForAdmin());
        }
        if ($a1 === 'crisis-alerts' && $method === 'GET' && $a2 === '') {
            Response::success($admin->listCrisisAlertsForAdmin());
        }
        if ($a1 === 'users' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            Response::success($admin->listUsers($limit, $offset));
        }
        if ($a1 === 'audit-log' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 200;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            $action = isset($_GET['action']) ? trim((string) $_GET['action']) : null;
            $actor = isset($_GET['actor']) ? trim((string) $_GET['actor']) : null;
            $from = isset($_GET['from']) ? trim((string) $_GET['from']) : null;
            $to = isset($_GET['to']) ? trim((string) $_GET['to']) : null;
            Response::success($admin->listAuditLog($limit, $offset, $action, $actor, $from, $to));
        }
        if ($a1 === 'audit-log' && $a2 === 'export.csv' && $method === 'GET') {
            $action = isset($_GET['action']) ? trim((string) $_GET['action']) : null;
            $actor = isset($_GET['actor']) ? trim((string) $_GET['actor']) : null;
            $from = isset($_GET['from']) ? trim((string) $_GET['from']) : null;
            $to = isset($_GET['to']) ? trim((string) $_GET['to']) : null;
            Response::csv('audit-log-export.csv', $admin->exportAuditCsv($action, $actor, $from, $to));
        }
        if ($a1 === 'permissions' && $method === 'GET' && $a2 === 'matrix') {
            Response::success($admin->rolePermissionMatrix());
        }
        if ($a1 === 'users' && $a2 === 'export.csv' && $method === 'GET') {
            Response::csv('users-export.csv', $admin->exportUsersCsv());
        }
        if ($a1 === 'users' && $method === 'POST' && $a2 === '') {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->createUser(Request::json(), $actorId), 201);
        }
        if ($a1 === 'users' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->updateUser((int) $a2, Request::json(), $actorId));
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $method === 'GET') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            Response::success($admin->listIncidentReports($limit, $offset));
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $a3 === 'export.csv' && $method === 'GET') {
            Response::csv('reports-export.csv', $admin->exportReportsCsv());
        }
        if ($a1 === 'hospitals' && $a2 === 'export.csv' && $method === 'GET') {
            Response::csv('hospitals-export.csv', $admin->exportHospitalsCsv());
        }
        if ($a1 === 'shelters' && $a2 === 'export.csv' && $method === 'GET') {
            Response::csv('shelters-export.csv', $admin->exportSheltersCsv());
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $method === 'PATCH' && $a3 !== '' && ctype_digit($a3)) {
            $body = Request::json();
            $status = (string) ($body['status'] ?? '');
            Response::success($admin->updateReportStatus((int) $a3, $status, $actorId));
        }
        if ($a1 === 'hospitals' && $method === 'POST' && $a2 === '') {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->createHospital(Request::json(), $actorId), 201);
        }
        if ($a1 === 'hospitals' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->updateHospital((int) $a2, Request::json(), $actorId));
        }
        if ($a1 === 'hospitals' && $method === 'DELETE' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->archiveHospital((int) $a2, $actorId));
        }
        if ($a1 === 'shelters' && $method === 'POST' && $a2 === '') {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->createShelter(Request::json(), $actorId), 201);
        }
        if ($a1 === 'shelters' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->updateShelter((int) $a2, Request::json(), $actorId));
        }
        if ($a1 === 'shelters' && $method === 'DELETE' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->archiveShelter((int) $a2, $actorId));
        }
        if ($a1 === 'crisis-alerts' && $method === 'POST' && $a2 === '') {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->createCrisisAlert(Request::json(), $actorId), 201);
        }
        if ($a1 === 'crisis-alerts' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->updateCrisisAlert((int) $a2, Request::json(), $actorId));
        }
        if ($a1 === 'crisis-alerts' && $method === 'DELETE' && $a2 !== '' && ctype_digit($a2)) {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            Response::success($admin->deleteCrisisAlert((int) $a2, $actorId));
        }
        if ($a1 === 'contact-submissions' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            Response::success($admin->listContactSubmissions($limit, $offset));
        }
        if ($a1 === 'newsletter-subscribers' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            Response::success($admin->listNewsletterSubscribers($limit, $offset));
        }
        if ($a1 === 'app-settings' && $method === 'PUT' && $a2 === '') {
            if (!$isAdmin) {
                Response::error('Forbidden', 403, 'FORBIDDEN');
            }
            $body = Request::json();
            if (!is_array($body)) {
                Response::error('Invalid body', 422, 'VALIDATION');
            }
            /** @var array<string,string> $settings */
            $settings = [];
            foreach ($body as $k => $v) {
                $settings[(string) $k] = (string) $v;
            }
            Response::success($admin->updateAppSettings($settings, $actorId));
        }
        if ($a1 === 'meta' && $a2 === 'cities' && $method === 'GET') {
            Response::success($admin->listCities());
        }
        if ($a1 === 'notifications' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 30;
            Response::success($admin->listNotificationsForActor($actorId, (string) $actor['role_code'], $limit));
        }
        if ($a1 === 'notifications' && $method === 'GET' && $a2 === 'unread-count') {
            Response::success(['count' => $admin->unreadNotificationCountForActor((string) $actor['role_code'], $actorId)]);
        }
        if ($a1 === 'notifications' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2) && $a3 === 'read') {
            Response::success($admin->markNotificationRead((int) $a2, (string) $actor['role_code'], $actorId));
        }
        if ($a1 === 'notifications' && $method === 'PATCH' && $a2 === 'read-all') {
            Response::success($admin->markAllNotificationsReadForActor((string) $actor['role_code'], $actorId));
        }

        Response::error('Not found', 404, 'NOT_FOUND');
    }

    // --- Medical team API ---
    if ($a0 === 'medical') {
        $actor = $auth->requireRoles(['medical']);
        $actorId = (int) $actor['id'];
        if ($a1 === 'dashboard' && $a2 === 'stats' && $method === 'GET') {
            Response::success($admin->dashboardStats());
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $method === 'GET') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
            $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
            Response::success($admin->listIncidentReports($limit, $offset));
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $method === 'POST' && $a3 === '') {
            $body = Request::json();
            Response::success($medicalTeam->createIncidentReport($actorId, is_array($body) ? $body : []), 201);
        }
        if ($a1 === 'incidents' && $a2 === 'reports' && $method === 'PATCH' && $a3 !== '' && ctype_digit($a3)) {
            $body = Request::json();
            $status = (string) ($body['status'] ?? '');
            if (!in_array($status, ['verified', 'in_progress', 'resolved'], true)) {
                Response::error('Forbidden status for medical role', 403, 'FORBIDDEN');
            }
            Response::success($admin->updateReportStatus((int) $a3, $status, $actorId));
        }
        if ($a1 === 'notifications' && $method === 'GET' && $a2 === '') {
            $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 30;
            Response::success($admin->listNotificationsForActor($actorId, 'medical', $limit));
        }
        if ($a1 === 'notifications' && $method === 'GET' && $a2 === 'unread-count') {
            Response::success(['count' => $admin->unreadNotificationCountForActor('medical', $actorId)]);
        }
        if ($a1 === 'notifications' && $method === 'PATCH' && $a2 !== '' && ctype_digit($a2) && $a3 === 'read') {
            Response::success($admin->markNotificationRead((int) $a2, 'medical', $actorId));
        }
        if ($a1 === 'notifications' && $method === 'PATCH' && $a2 === 'read-all') {
            Response::success($admin->markAllNotificationsReadForActor('medical', $actorId));
        }

        if ($a1 === 'portal' && $a2 === 'state' && $method === 'GET') {
            Response::success($medicalTeam->getPortalState($actorId));
        }
        if ($a1 === 'portal' && $a2 === 'checklist' && $method === 'GET' && $a3 === '') {
            Response::success($medicalTeam->listChecklistItems());
        }
        if ($a1 === 'portal' && $a2 === 'checklist' && $method === 'POST' && $a3 === '') {
            $body = Request::json();
            if (!is_array($body)) {
                $body = [];
            }
            if (!empty($body['mark_all_complete'])) {
                $medicalTeam->markAllChecklistComplete();
                Response::success(['checklist' => $medicalTeam->listChecklistItems()]);
            }
            Response::success($medicalTeam->createChecklistItem($actorId, $body));
        }
        if ($a1 === 'portal' && $a2 === 'checklist' && $method === 'PATCH' && $a3 !== '' && ctype_digit($a3)) {
            $patch = Request::json();
            Response::success($medicalTeam->updateChecklistItem((int) $a3, is_array($patch) ? $patch : []));
        }
        if ($a1 === 'portal' && $a2 === 'checklist' && $method === 'DELETE' && $a3 !== '' && ctype_digit($a3)) {
            $medicalTeam->deleteChecklistItem((int) $a3);
            Response::success(['deleted' => true]);
        }
        if ($a1 === 'portal' && $a2 === 'units' && $method === 'GET' && $a3 === '') {
            Response::success($medicalTeam->listDispatchUnits());
        }
        if ($a1 === 'portal' && $a2 === 'units' && $method === 'PATCH' && $a3 !== '' && ctype_digit($a3)) {
            $patch = Request::json();
            Response::success($medicalTeam->updateDispatchUnit((int) $a3, is_array($patch) ? $patch : []));
        }
        if ($a1 === 'portal' && $a2 === 'activity' && $method === 'GET') {
            $lim = isset($_GET['limit']) ? (int) $_GET['limit'] : 80;
            Response::success($medicalTeam->listActivity($lim));
        }
        if ($a1 === 'portal' && $a2 === 'activity' && $method === 'POST') {
            $b = Request::json();
            if (!is_array($b)) {
                $b = [];
            }
            $meta = null;
            if (isset($b['meta']) && is_array($b['meta'])) {
                $meta = $b['meta'];
            }
            Response::success($medicalTeam->appendActivity(
                $actorId,
                (string) ($b['category'] ?? ''),
                (string) ($b['message'] ?? ''),
                $meta
            ));
        }
        if ($a1 === 'portal' && $a2 === 'settings' && $method === 'GET') {
            Response::success($medicalTeam->getMergedConsoleSettings($actorId));
        }
        if ($a1 === 'portal' && $a2 === 'settings' && $method === 'PUT') {
            $put = Request::json();
            Response::success($medicalTeam->putConsoleSettings($actorId, is_array($put) ? $put : []));
        }

        Response::error('Not found', 404, 'NOT_FOUND');
    }

    Response::error('Not found', 404, 'NOT_FOUND');
}
