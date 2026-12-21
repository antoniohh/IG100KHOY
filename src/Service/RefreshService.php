<?php

declare(strict_types=1);

namespace App\Service;

use App\Model\FetchLog;
use App\Model\Setting;
use App\Model\Snapshot;
use DateTimeImmutable;
use DateTimeZone;
use Monolog\Logger;
use Throwable;

final class RefreshService
{
    public function __construct(
        private readonly InstagramScraper $scraper,
        private readonly Snapshot $snapshots,
        private readonly FetchLog $fetchLogs,
        private readonly Setting $settings,
        private readonly Logger $logger,
        private readonly string $lockPath,
        private readonly string $username,
        private readonly int $goal,
        private readonly int $intervalMinutes,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function refresh(bool $force = false): array
    {
        $lockDir = dirname($this->lockPath);
        if (!is_dir($lockDir)) {
            mkdir($lockDir, 0775, true);
        }

        $lock = fopen($this->lockPath, 'c');
        if ($lock === false) {
            return ['ok' => false, 'skipped' => false, 'error' => 'No se pudo abrir el lock de actualización.'];
        }

        if (!flock($lock, LOCK_EX | LOCK_NB)) {
            fclose($lock);
            return [
                'ok' => true,
                'skipped' => true,
                'reason' => 'locked',
                'message' => 'Ya hay una actualización en curso.',
            ];
        }

        try {
            if (!$force) {
                $latest = $this->snapshots->newQuery()
                    ->orderByDesc('fetched_at')
                    ->orderByDesc('id')
                    ->first();

                if ($latest !== null) {
                    $lastTs = strtotime((string) $latest->fetched_at);
                    if ($lastTs !== false && (time() - $lastTs) < ($this->intervalMinutes * 60)) {
                        return [
                            'ok' => true,
                            'skipped' => true,
                            'reason' => 'recent',
                            'last_success_at' => $latest->fetched_at,
                            'followers' => (int) $latest->followers,
                        ];
                    }
                }
            }

            $startedAt = $this->nowIso();
            $started = microtime(true);

            try {
                $data = $this->scraper->fetch($this->username);
                $fetchedAt = $this->nowIso();

                $isVerified = $data['is_verified'];
                if ($isVerified === null) {
                    $prev = $this->snapshots->newQuery()
                        ->orderByDesc('fetched_at')
                        ->orderByDesc('id')
                        ->value('is_verified');
                    $isVerified = $prev !== null ? (bool) $prev : true;
                }

                $snapshotId = $this->snapshots->getConnection()->transaction(function () use ($data, $fetchedAt, $startedAt, $started, $isVerified): int {
                    $snapshot = $this->snapshots->newQuery()->create([
                        'followers'       => (int) $data['followers'],
                        'following_count' => $data['following'] !== null ? (int) $data['following'] : null,
                        'posts'           => $data['posts'] !== null ? (int) $data['posts'] : null,
                        'username'        => (string) $data['username'],
                        'full_name'       => $data['full_name'],
                        'biography'       => $data['biography'],
                        'profile_pic_url' => $data['profile_pic_url'],
                        'is_verified'     => $isVerified,
                        'source'          => (string) ($data['source'] ?? $this->scraper->sourceName()),
                        'fetched_at'      => $fetchedAt,
                    ]);

                    if ((int) $data['followers'] >= $this->goal) {
                        $this->settings->setIfMissing('reached_100k_at', $fetchedAt, $fetchedAt);
                    }

                    $this->fetchLogs->newQuery()->create([
                        'started_at'  => $startedAt,
                        'finished_at' => $this->nowIso(),
                        'ok'          => true,
                        'source'      => (string) $data['source'],
                        'http_status' => 200,
                        'error'       => null,
                        'duration_ms' => (int) round((microtime(true) - $started) * 1000),
                    ]);

                    return (int) $snapshot->getKey();
                });

                return [
                    'ok'          => true,
                    'skipped'     => false,
                    'snapshot_id' => $snapshotId,
                    'fetched_at'  => $fetchedAt,
                    'followers'   => (int) $data['followers'],
                    'following'   => $data['following'],
                    'posts'       => $data['posts'],
                    'username'    => $data['username'],
                    'source'      => $data['source'],
                ];
            } catch (Throwable $e) {
                $this->logger->error('Fallo actualizando Instagram: ' . $e->getMessage(), ['exception' => $e]);

                $this->fetchLogs->newQuery()->create([
                    'started_at'  => $startedAt,
                    'finished_at' => $this->nowIso(),
                    'ok'          => false,
                    'source'      => $this->scraper->sourceName(),
                    'http_status' => $e instanceof ScraperException ? $e->httpStatus() : null,
                    'error'       => mb_substr($e->getMessage(), 0, 500),
                    'duration_ms' => (int) round((microtime(true) - $started) * 1000),
                ]);

                return [
                    'ok'      => false,
                    'skipped' => false,
                    'error'   => $e->getMessage(),
                ];
            }
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    private function nowIso(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z');
    }
}
