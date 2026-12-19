<?php

declare(strict_types=1);

namespace App\Model;

use Illuminate\Database\Eloquent\Model;

class FetchLog extends Model
{
    public $timestamps = false;

    protected $table = 'fetch_log';

    protected $fillable = [
        'started_at',
        'finished_at',
        'ok',
        'source',
        'http_status',
        'error',
        'duration_ms',
    ];

    protected $casts = [
        'ok'          => 'boolean',
        'http_status' => 'integer',
        'duration_ms' => 'integer',
    ];
}
