<?php

declare(strict_types=1);

namespace App\Service;

use App\Model\Setting;
use App\Model\Snapshot;
use DateTimeImmutable;
use DateTimeZone;

final class StatsService
{
    private DateTimeZone $utc;
    private DateTimeZone $local;

    public function __construct(
        private readonly Snapshot $snapshots,
        private readonly Setting $settings,
        private readonly int $goal,
        private readonly int $staleAfterMinutes,
        private readonly int $offlineAfterMinutes,
    ) {
        $this->utc = new DateTimeZone('UTC');
        $this->local = new DateTimeZone('Europe/Madrid');
    }

    /**
     * @return array<string, mixed>|null
     */
    public function publicStats(): ?array
    {
        $latest = $this->latestSnapshot();
        if ($latest === null) {
            return null;
        }

        $goal = max(1, $this->goal);
        $followers = (int) $latest->followers;
        $now = new DateTimeImmutable('now', $this->utc);
        $fetchedAt = new DateTimeImmutable((string) $latest->fetched_at, $this->utc);
        $ageSeconds = max(0, $now->getTimestamp() - $fetchedAt->getTimestamp());

        $staleAfterSeconds = max(60, $this->staleAfterMinutes * 60);
        $offlineAfterSeconds = max($staleAfterSeconds, $this->offlineAfterMinutes * 60);
        $level = $ageSeconds <= $staleAfterSeconds
            ? 'fresh'
            : ($ageSeconds <= $offlineAfterSeconds ? 'delayed' : 'offline');

        $reachedAt = $this->settings->getValue('reached_100k_at');
        if ($reachedAt === '') {
            $reachedAt = null;
        }
        $override = $this->settings->getValue('celebration_override', 'auto') ?? 'auto';
        $reached = $reachedAt !== null || $followers >= $goal;
        $celebrationActive = match ($override) {
            'on' => true,
            'off' => false,
            default => $reached,
        };

        $first = $this->firstSnapshot();
        $trackingSince = $first !== null ? (string) $first->fetched_at : (string) $latest->fetched_at;
        $trackingDays = $this->trackingDays($trackingSince, $now);

        return [
            'goal' => $goal,
            'reached' => $reached,
            'remaining' => max(0, $goal - $followers),
            'progress' => round(min(1, max(0, $followers / $goal)), 6),
            'profile' => [
                'username' => (string) $latest->username,
                'fullName' => $latest->full_name !== null ? (string) $latest->full_name : null,
                'biography' => $latest->biography !== null ? (string) $latest->biography : null,
                'followers' => $followers,
                'following' => $latest->following_count !== null ? (int) $latest->following_count : null,
                'posts' => $latest->posts !== null ? (int) $latest->posts : null,
                'profilePicUrl' => $latest->profile_pic_url !== null ? (string) $latest->profile_pic_url : null,
                'isVerified' => (bool) $latest->is_verified,
                'checkedAt' => (string) $latest->fetched_at,
            ],
            'celebration' => [
                'active' => $celebrationActive,
                'reachedAt' => $reachedAt,
            ],
            'stats' => [
                'today' => $this->growthToday($now, $followers),
                'last7Days' => $this->growthLast7Days($now, $followers),
                'trackingDays' => $trackingDays,
                'trackingSince' => $trackingSince,
                'daily' => $this->dailySeries(14, $now),
            ],
            'health' => [
                'level' => $level,
                'stale' => $level !== 'fresh',
                'lastSuccessAt' => (string) $latest->fetched_at,
                'ageSeconds' => $ageSeconds,
                'staleAfterSeconds' => $staleAfterSeconds,
                'offlineAfterSeconds' => $offlineAfterSeconds,
            ],
            'serverTime' => $now->format('Y-m-d\TH:i:s\Z'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function health(): array
    {
        $latest = $this->latestSnapshot();
        $now = new DateTimeImmutable('now', $this->utc);

        if ($latest === null) {
            return [
                'ok' => false,
                'level' => 'offline',
                'lastSuccessAt' => null,
                'ageSeconds' => null,
                'serverTime' => $now->format('Y-m-d\TH:i:s\Z'),
            ];
        }

        $fetchedAt = new DateTimeImmutable((string) $latest->fetched_at, $this->utc);
        $ageSeconds = max(0, $now->getTimestamp() - $fetchedAt->getTimestamp());
        $staleAfterSeconds = max(60, $this->staleAfterMinutes * 60);
        $offlineAfterSeconds = max($staleAfterSeconds, $this->offlineAfterMinutes * 60);
        $level = $ageSeconds <= $staleAfterSeconds
            ? 'fresh'
            : ($ageSeconds <= $offlineAfterSeconds ? 'delayed' : 'offline');

        return [
            'ok' => $level === 'fresh',
            'level' => $level,
            'lastSuccessAt' => (string) $latest->fetched_at,
            'ageSeconds' => $ageSeconds,
            'staleAfterSeconds' => $staleAfterSeconds,
            'offlineAfterSeconds' => $offlineAfterSeconds,
            'serverTime' => $now->format('Y-m-d\TH:i:s\Z'),
        ];
    }

    private function latestSnapshot(): ?Snapshot
    {
        /** @var Snapshot|null $snapshot */
        $snapshot = $this->snapshots->newQuery()
            ->orderByDesc('fetched_at')
            ->orderByDesc('id')
            ->first();
        return $snapshot;
    }

    private function firstSnapshot(): ?Snapshot
    {
        /** @var Snapshot|null $snapshot */
        $snapshot = $this->snapshots->newQuery()
            ->orderBy('fetched_at')
            ->orderBy('id')
            ->first();
        return $snapshot;
    }

    private function growthToday(DateTimeImmutable $now, int $currentFollowers): int
    {
        $localNow = $now->setTimezone($this->local);
        $startUtc = $localNow->setTime(0, 0, 0)->setTimezone($this->utc)->format('Y-m-d\TH:i:s\Z');

        $baseline = $this->snapshots->newQuery()
            ->where('fetched_at', '<', $startUtc)
            ->orderByDesc('fetched_at')
            ->orderByDesc('id')
            ->value('followers');

        if ($baseline === null) {
            $baseline = $this->snapshots->newQuery()
                ->where('fetched_at', '>=', $startUtc)
                ->orderBy('fetched_at')
                ->orderBy('id')
                ->value('followers');
        }

        return $baseline === null ? 0 : $currentFollowers - (int) $baseline;
    }

    private function growthLast7Days(DateTimeImmutable $now, int $currentFollowers): int
    {
        $threshold = $now->modify('-7 days')->format('Y-m-d\TH:i:s\Z');
        $baseline = $this->snapshots->newQuery()
            ->where('fetched_at', '<=', $threshold)
            ->orderByDesc('fetched_at')
            ->orderByDesc('id')
            ->value('followers');

        if ($baseline === null) {
            $first = $this->firstSnapshot();
            if ($first === null) {
                return 0;
            }
            $baseline = $first->followers;
        }

        return $currentFollowers - (int) $baseline;
    }

    private function trackingDays(string $trackingSince, DateTimeImmutable $now): int
    {
        $since = (new DateTimeImmutable($trackingSince, $this->utc))->setTimezone($this->local)->setTime(0, 0, 0);
        $today = $now->setTimezone($this->local)->setTime(0, 0, 0);
        return max(1, (int) $since->diff($today)->days + 1);
    }

    /**
     * @return list<array{date: string, followers: int, change: int}>
     */
    private function dailySeries(int $days, DateTimeImmutable $now): array
    {
        $days = max(1, $days);
        $localNow = $now->setTimezone($this->local);
        $startLocal = $localNow->setTime(0, 0, 0)->modify('-' . $days . ' days');
        $sinceUtc = $startLocal->setTimezone($this->utc)->format('Y-m-d\TH:i:s\Z');

        $rows = $this->snapshots->newQuery()
            ->where('fetched_at', '>=', $sinceUtc)
            ->orderBy('fetched_at')
            ->orderBy('id')
            ->get(['followers', 'fetched_at']);

        /** @var array<string, int> $byDate */
        $byDate = [];
        foreach ($rows as $row) {
            $date = (new DateTimeImmutable((string) $row->fetched_at, $this->utc))
                ->setTimezone($this->local)
                ->format('Y-m-d');
            $byDate[$date] = (int) $row->followers;
        }

        ksort($byDate);
        $series = [];
        $previous = null;
        foreach ($byDate as $date => $followers) {
            $series[] = [
                'date' => $date,
                'followers' => $followers,
                'change' => $previous === null ? 0 : $followers - $previous,
            ];
            $previous = $followers;
        }

        if (count($series) > $days) {
            $series = array_slice($series, -$days);
        }

        return $series;
    }
}
