<?php

declare(strict_types=1);

use App\Controller\AdminController;
use App\Controller\RefreshController;
use App\Controller\SpaController;
use App\Controller\StatsController;
use App\Middleware\AdminAuthMiddleware;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\App;
use Slim\Routing\RouteCollectorProxy;

/** @var App $app */

$app->options('/api/{routes:.+}', function (Request $request, Response $response): Response {
    return $response;
});

$app->group('/api', function (RouteCollectorProxy $api): void {
    $api->get('/stats', [StatsController::class, 'index']);
    $api->get('/health', [StatsController::class, 'health']);
    $api->post('/refresh', [RefreshController::class, 'refresh']);

    $api->group('/admin', function (RouteCollectorProxy $admin): void {
        $admin->get('/session', [AdminController::class, 'session']);
        $admin->post('/login', [AdminController::class, 'login']);
        $admin->post('/logout', [AdminController::class, 'logout'])->add(AdminAuthMiddleware::class);
        $admin->get('/status', [AdminController::class, 'status'])->add(AdminAuthMiddleware::class);
        $admin->post('/refresh', [AdminController::class, 'refresh'])->add(AdminAuthMiddleware::class);
        $admin->post('/celebration', [AdminController::class, 'celebration'])->add(AdminAuthMiddleware::class);
    });
});

// Cualquier ruta /api no reconocida responde JSON 404
$app->any('/api/{routes:.*}', function (Request $request, Response $response): Response {
    $response->getBody()->write(json_encode([
        'ok' => false,
        'error' => 'Ruta no encontrada.',
    ], JSON_UNESCAPED_UNICODE));
    return $response
        ->withStatus(404)
        ->withHeader('Content-Type', 'application/json; charset=utf-8')
        ->withHeader('Cache-Control', 'no-store, max-age=0');
});

// Fallback SPA: /, /pantalla, /admin y rutas de React
$app->get('/[{routes:.+}]', SpaController::class);
