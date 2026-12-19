<?php

declare(strict_types=1);

/**
 * IG100K HOY - Contador de Instagram de HOY Extremadura
 * Entrypoint Backend Slim 4
 */

use DI\ContainerBuilder;
use Illuminate\Database\Capsule\Manager as Capsule;
use Slim\Factory\AppFactory;

require __DIR__ . '/../vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(__DIR__ . '/..');
$dotenv->safeLoad();

$containerBuilder = new ContainerBuilder();
$containerBuilder->addDefinitions(__DIR__ . '/../config/container.php');
$container = $containerBuilder->build();

// Boot Eloquent inmediatamente
$container->get(Capsule::class);

AppFactory::setContainer($container);
$app = AppFactory::create();

$app->add(\App\Middleware\CorsMiddleware::class);
$app->addRoutingMiddleware();
$app->addErrorMiddleware(
    filter_var($_ENV['APP_DEBUG'] ?? false, FILTER_VALIDATE_BOOLEAN),
    true,
    false
);

require __DIR__ . '/../config/routes.php';

$app->run();
