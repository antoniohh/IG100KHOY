<?php

declare(strict_types=1);

use App\Controller\AdminController;
use App\Controller\RefreshController;
use App\Controller\SpaController;
use App\Controller\StatsController;
use App\Middleware\AdminAuthMiddleware;
use App\Middleware\CorsMiddleware;
use App\Model\FetchLog;
use App\Model\Setting;
use App\Model\Snapshot;
use App\Service\AdminAuthService;
use App\Service\InstagramScraper;
use App\Service\RefreshService;
use App\Service\StatsService;
use Illuminate\Database\Capsule\Manager as Capsule;
use Monolog\Handler\RotatingFileHandler;
use Monolog\Logger;
use Psr\Container\ContainerInterface;

return [
    // Database Eloquent (SQLite)
    Capsule::class => function () {
        $dbPath = __DIR__ . '/../' . ($_ENV['DB_PATH'] ?? 'db/database.sqlite');
        $dbDir = dirname($dbPath);
        if (!is_dir($dbDir)) {
            mkdir($dbDir, 0775, true);
        }
        if (!file_exists($dbPath)) {
            touch($dbPath);
        }

        $capsule = new Capsule();
        $capsule->addConnection([
            'driver'   => 'sqlite',
            'database' => $dbPath,
            'prefix'   => '',
        ]);
        $capsule->setAsGlobal();
        $capsule->bootEloquent();

        try {
            $pdo = $capsule->getConnection()->getPdo();
            $pdo->exec('PRAGMA busy_timeout = 5000');
            $pdo->exec('PRAGMA synchronous = NORMAL');
            $pdo->query('PRAGMA journal_mode = WAL');
        } catch (Throwable) {
            // La base de datos se inicializa con db:migrate; si aún no existe, se creará al migrar.
        }

        return $capsule;
    },

    // Logger
    Logger::class => function () {
        $logPath = __DIR__ . '/../' . ($_ENV['LOG_PATH'] ?? 'var/logs');
        if (!is_dir($logPath)) {
            mkdir($logPath, 0775, true);
        }

        $logger = new Logger('ig100khoy');
        $logger->pushHandler(new RotatingFileHandler($logPath . '/app.log', 7, Logger::INFO));
        return $logger;
    },

    // Models Eloquent
    Snapshot::class => fn() => new Snapshot(),
    FetchLog::class => fn() => new FetchLog(),
    Setting::class => fn() => new Setting(),

    // Services
    InstagramScraper::class => fn() => new InstagramScraper(
        (string) ($_ENV['IG_ACCESS_TOKEN'] ?? ''),
        (string) ($_ENV['IG_ACCOUNT_ID'] ?? ''),
        (string) ($_ENV['IG_GRAPH_API_VERSION'] ?? 'v22.0'),
    ),

    RefreshService::class => fn(ContainerInterface $c) => new RefreshService(
        $c->get(InstagramScraper::class),
        $c->get(Snapshot::class),
        $c->get(FetchLog::class),
        $c->get(Setting::class),
        $c->get(Logger::class),
        dirname(__DIR__) . '/var/locks/refresh.lock',
        (string) ($_ENV['IG_USERNAME'] ?? 'hoy_extremadura'),
        max(1, (int) ($_ENV['GOAL'] ?? 100000)),
        max(1, (int) ($_ENV['FETCH_INTERVAL_MINUTES'] ?? 8)),
    ),

    StatsService::class => fn(ContainerInterface $c) => new StatsService(
        $c->get(Snapshot::class),
        $c->get(Setting::class),
        max(1, (int) ($_ENV['GOAL'] ?? 100000)),
        max(1, (int) ($_ENV['STALE_AFTER_MINUTES'] ?? 20)),
        max(1, (int) ($_ENV['OFFLINE_AFTER_MINUTES'] ?? 40)),
    ),

    AdminAuthService::class => fn() => new AdminAuthService(
        (string) ($_ENV['ADMIN_PASSWORD_HASH'] ?? ''),
    ),

    // Middlewares
    CorsMiddleware::class => fn() => new CorsMiddleware(),
    AdminAuthMiddleware::class => fn(ContainerInterface $c) => new AdminAuthMiddleware(
        $c->get(AdminAuthService::class),
    ),

    // Controllers
    StatsController::class => fn(ContainerInterface $c) => new StatsController(
        $c->get(StatsService::class),
    ),

    RefreshController::class => fn(ContainerInterface $c) => new RefreshController(
        $c->get(RefreshService::class),
        (string) ($_ENV['CRON_TOKEN'] ?? ''),
    ),

    AdminController::class => fn(ContainerInterface $c) => new AdminController(
        $c->get(AdminAuthService::class),
        $c->get(StatsService::class),
        $c->get(RefreshService::class),
        $c->get(FetchLog::class),
        $c->get(Snapshot::class),
        $c->get(Setting::class),
        [
            'username' => (string) ($_ENV['IG_USERNAME'] ?? 'hoy_extremadura'),
            'goal' => max(1, (int) ($_ENV['GOAL'] ?? 100000)),
            'fetchIntervalMinutes' => max(1, (int) ($_ENV['FETCH_INTERVAL_MINUTES'] ?? 8)),
            'staleAfterMinutes' => max(1, (int) ($_ENV['STALE_AFTER_MINUTES'] ?? 20)),
            'offlineAfterMinutes' => max(1, (int) ($_ENV['OFFLINE_AFTER_MINUTES'] ?? 40)),
            'cronTokenConfigured' => trim((string) ($_ENV['CRON_TOKEN'] ?? '')) !== '',
            'adminConfigured' => trim((string) ($_ENV['ADMIN_PASSWORD_HASH'] ?? '')) !== '',
        ],
    ),

    SpaController::class => fn() => new SpaController(),
];
