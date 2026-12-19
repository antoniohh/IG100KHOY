<?php

declare(strict_types=1);

namespace App\Model;

use Illuminate\Database\Eloquent\Model;

class Snapshot extends Model
{
    public $timestamps = false;

    protected $table = 'snapshots';

    protected $fillable = [
        'followers',
        'following_count',
        'posts',
        'username',
        'full_name',
        'biography',
        'profile_pic_url',
        'is_verified',
        'source',
        'fetched_at',
    ];

    protected $casts = [
        'followers'       => 'integer',
        'following_count' => 'integer',
        'posts'           => 'integer',
        'is_verified'     => 'boolean',
    ];
}
