<?php

declare(strict_types=1);

namespace App\Model;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    public $incrementing = false;

    protected $primaryKey = 'key';

    protected $keyType = 'string';

    public $timestamps = false;

    protected $table = 'settings';

    protected $fillable = [
        'key',
        'value',
        'updated_at',
    ];

    public function getValue(string $key, ?string $default = null): ?string
    {
        $value = static::query()->where('key', $key)->value('value');
        if ($value === null) {
            return $default;
        }
        return (string) $value;
    }

    public function setValue(string $key, string $value, ?string $updatedAt = null): void
    {
        static::query()->updateOrCreate(
            ['key' => $key],
            ['value' => $value, 'updated_at' => $updatedAt ?? gmdate('Y-m-d\TH:i:s\Z')],
        );
    }

    public function setIfMissing(string $key, string $value, string $updatedAt): void
    {
        static::query()->firstOrCreate(
            ['key' => $key],
            ['value' => $value, 'updated_at' => $updatedAt],
        );
    }
}
