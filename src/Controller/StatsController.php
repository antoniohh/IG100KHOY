<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\StatsService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class StatsController extends BaseController
{
    public function __construct(private readonly StatsService $stats)
    {
    }

    public function index(Request $request, Response $response): Response
    {
        return $this->jsonSuccess($response, ['data' => $this->stats->publicStats()]);
    }

    public function health(Request $request, Response $response): Response
    {
        $health = $this->stats->health();
        return $this->json($response, $health, !empty($health['ok']) ? 200 : 503);
    }
}
