<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\RefreshService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class RefreshController extends BaseController
{
    public function __construct(
        private readonly RefreshService $refresh,
        private readonly string $cronToken,
    ) {
    }

    public function refresh(Request $request, Response $response): Response
    {
        $expected = trim($this->cronToken);
        if ($expected === '') {
            return $this->jsonError($response, 'El endpoint de actualización no está configurado.', 503);
        }

        $provided = trim($request->getHeaderLine('X-Cron-Token'));
        if ($provided === '') {
            $authorization = $request->getHeaderLine('Authorization');
            if (stripos($authorization, 'Bearer ') === 0) {
                $provided = trim(substr($authorization, 7));
            }
        }
        if ($provided === '') {
            $query = $request->getQueryParams();
            if (isset($query['token']) && is_string($query['token'])) {
                $provided = trim($query['token']);
            }
        }

        if ($provided === '' || !hash_equals($expected, $provided)) {
            return $this->jsonError($response, 'Token no válido.', 403);
        }

        $result = $this->refresh->refresh(false);
        if (empty($result['ok'])) {
            return $this->jsonError($response, (string) ($result['error'] ?? 'No se pudo actualizar.'), 502);
        }
        if (!empty($result['skipped']) && ($result['reason'] ?? '') === 'locked') {
            return $this->json($response, $result, 202);
        }
        return $this->json($response, $result, 200);
    }
}
