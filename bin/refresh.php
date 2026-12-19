<?php

declare(strict_types=1);

use App\Service\RefreshService;
use DI\ContainerBuilder;
use Illuminate\Database\Capsule\Manager as Capsule;

require dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

$force = in_array('--force', $argv ?? [], true);

try {
    $containerBuilder = new ContainerBuilder();
    $containerBuilder->addDefinitions(dirname(__DIR__) . '/config/container.php');
    $container = $containerBuilder->build();
    $container->get(Capsule::class);

    /** @var RefreshService $service */
    $service = $container->get(RefreshService::class);
    $result = $service->refresh($force);

    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
    exit(!empty($result['ok']) ? 0 : 1);
} catch (Throwable $e) {
    fwrite(STDERR, 'Error: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
