<?php

declare(strict_types=1);

namespace App\Controller;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

abstract class BaseController
{
    /**
     * @param array<string, mixed> $payload
     */
    protected function json(Response $response, array $payload, int $status = 200): Response
    {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withHeader('Cache-Control', 'no-store, max-age=0')
            ->withHeader('X-Content-Type-Options', 'nosniff')
            ->withStatus($status);
    }

    /**
     * @param array<string, mixed> $data
     */
    protected function jsonSuccess(Response $response, array $data = [], int $status = 200): Response
    {
        return $this->json($response, ['ok' => true] + $data, $status);
    }

    protected function jsonError(Response $response, string $message, int $status): Response
    {
        return $this->json($response, ['ok' => false, 'error' => $message], $status);
    }

    /**
     * @return array<string, mixed>
     */
    protected function jsonBody(Request $request): array
    {
        $raw = (string) $request->getBody();
        if (trim($raw) === '') {
            return [];
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }
}
