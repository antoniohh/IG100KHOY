<?php

declare(strict_types=1);

namespace App\Controller;

use App\Model\FetchLog;
use App\Model\Setting;
use App\Model\Snapshot;
use App\Service\AdminAuthService;
use App\Service\RefreshService;
use App\Service\StatsService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class AdminController extends BaseController
{
    /**
     * @param array<string, mixed> $config
     */
    public function __construct(
        private readonly AdminAuthService $auth,
        private readonly StatsService $stats,
        private readonly RefreshService $refresh,
        private readonly FetchLog $fetchLogs,
        private readonly Snapshot $snapshots,
        private readonly Setting $settings,
        private readonly array $config,
    ) {
    }

    public function session(Request $request, Response $response): Response
    {
        $authenticated = $this->auth->isAuthenticated();
        return $this->jsonSuccess($response, [
            'authenticated' => $authenticated,
            'csrfToken' => $authenticated ? $this->auth->csrfToken() : null,
        ]);
    }

    public function login(Request $request, Response $response): Response
    {
        $data = $this->jsonBody($request);
        $password = isset($data['password']) && is_string($data['password']) ? $data['password'] : '';
        if ($password === '') {
            return $this->jsonError($response, 'Introduce la clave.', 400);
        }

        $result = $this->auth->login($password);
        if (!$result['ok']) {
            return $this->jsonError($response, $result['error'] ?? 'No se pudo iniciar sesión.', $result['status']);
        }

        return $this->jsonSuccess($response, [
            'authenticated' => true,
            'csrfToken' => $result['csrfToken'],
        ]);
    }

    public function logout(Request $request, Response $response): Response
    {
        if ($error = $this->requireCsrf($request, $response)) {
            return $error;
        }
        $this->auth->logout();
        return $this->jsonSuccess($response);
    }

    public function status(Request $request, Response $response): Response
    {
        return $this->jsonSuccess($response, ['data' => $this->adminStatus()]);
    }

    public function refresh(Request $request, Response $response): Response
    {
        if ($error = $this->requireCsrf($request, $response)) {
            return $error;
        }

        $result = $this->refresh->refresh(true);
        if (empty($result['ok'])) {
            return $this->jsonError($response, (string) ($result['error'] ?? 'No se pudo actualizar.'), 502);
        }

        return $this->jsonSuccess($response, [
            'result' => $result,
            'data' => $this->adminStatus(),
        ]);
    }

    public function celebration(Request $request, Response $response): Response
    {
        if ($error = $this->requireCsrf($request, $response)) {
            return $error;
        }

        $data = $this->jsonBody($request);
        $mode = isset($data['mode']) && is_string($data['mode']) ? $data['mode'] : '';
        if (!in_array($mode, ['auto', 'on', 'off'], true)) {
            return $this->jsonError($response, 'Modo de celebración no válido.', 400);
        }

        $this->settings->setValue('celebration_override', $mode);

        return $this->jsonSuccess($response, [
            'mode' => $mode,
            'data' => $this->adminStatus(),
        ]);
    }

    private function requireCsrf(Request $request, Response $response): ?Response
    {
        $token = $request->getHeaderLine('X-CSRF-Token');
        if (!$this->auth->validateCsrf($token)) {
            return $this->jsonError($response, 'Token CSRF no válido.', 403);
        }
        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function adminStatus(): array
    {
        $public = $this->stats->publicStats();
        $override = $this->settings->getValue('celebration_override', 'auto') ?? 'auto';
        $reachedAt = $this->settings->getValue('reached_100k_at');
        if ($reachedAt === '') {
            $reachedAt = null;
        }

        $logs = $this->fetchLogs->newQuery()
            ->orderByDesc('id')
            ->limit(20)
            ->get()
            ->map(static function (FetchLog $entry): array {
                return [
                    'id' => (int) $entry->id,
                    'started_at' => (string) $entry->started_at,
                    'finished_at' => (string) $entry->finished_at,
                    'ok' => (bool) $entry->ok,
                    'source' => $entry->source,
                    'http_status' => $entry->http_status !== null ? (int) $entry->http_status : null,
                    'error' => $entry->error,
                    'duration_ms' => (int) $entry->duration_ms,
                ];
            })
            ->all();

        return [
            'stats' => $public,
            'settings' => [
                'celebrationOverride' => $override,
                'reachedAt' => $reachedAt,
                'celebrationActive' => (bool) ($public['celebration']['active'] ?? false),
            ],
            'fetchLog' => $logs,
            'snapshotsCount' => $this->snapshots->newQuery()->count(),
            'config' => $this->config,
        ];
    }
}
