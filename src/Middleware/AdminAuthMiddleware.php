<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Service\AdminAuthService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Psr7\Response as SlimResponse;

class AdminAuthMiddleware implements MiddlewareInterface
{
    public function __construct(private readonly AdminAuthService $auth)
    {
    }

    public function process(Request $request, RequestHandlerInterface $handler): Response
    {
        if (!$this->auth->isAuthenticated()) {
            $response = new SlimResponse();
            $response->getBody()->write(json_encode([
                'ok' => false,
                'error' => 'No autenticado.',
            ], JSON_UNESCAPED_UNICODE));
            return $response
                ->withStatus(401)
                ->withHeader('Content-Type', 'application/json; charset=utf-8')
                ->withHeader('Cache-Control', 'no-store, max-age=0');
        }

        return $handler->handle($request);
    }
}
