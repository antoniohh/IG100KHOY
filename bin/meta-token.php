<?php

declare(strict_types=1);

/**
 * Convierte un token temporal de usuario de Meta Graph API (1-2 h) en un
 * token de Página sin fecha de caducidad para consultar seguidores de Instagram.
 *
 * Uso:
 *   php bin/meta-token.php <APP_ID> <APP_SECRET> <SHORT_LIVED_USER_TOKEN> [IG_ACCOUNT_ID]
 */

if (($argc ?? 0) < 4) {
    fwrite(STDERR, "Uso: php bin/meta-token.php <APP_ID> <APP_SECRET> <SHORT_LIVED_USER_TOKEN> [IG_ACCOUNT_ID]\n");
    exit(1);
}

$appId = trim((string) $argv[1]);
$appSecret = trim((string) $argv[2]);
$shortToken = trim((string) $argv[3]);
$targetIgId = isset($argv[4]) ? trim((string) $argv[4]) : '';
$version = 'v22.0';

/**
 * @return array<string, mixed>
 */
function graphGet(string $url, ?string $bearer = null): array
{
    $ch = curl_init($url);
    if ($ch === false) {
        throw new RuntimeException('No se pudo inicializar cURL.');
    }

    $headers = ['Accept: application/json'];
    if ($bearer !== null) {
        $headers[] = 'Authorization: Bearer ' . $bearer;
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);

    $body = curl_exec($ch);
    $errno = curl_errno($ch);
    $error = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($errno !== 0 || !is_string($body)) {
        throw new RuntimeException('Error de red: ' . $error);
    }

    $data = json_decode($body, true);
    if (!is_array($data)) {
        throw new RuntimeException("Respuesta no JSON (HTTP {$status}): {$body}");
    }
    if ($status !== 200 || isset($data['error'])) {
        $msg = is_array($data['error'] ?? null) ? ($data['error']['message'] ?? 'Error desconocido') : 'Error desconocido';
        throw new RuntimeException("Meta Graph API HTTP {$status}: {$msg}");
    }

    return $data;
}

try {
    // 1. Intercambiar token corto (1-2 h) por token largo de usuario (60 días)
    $exchangeUrl = sprintf(
        'https://graph.facebook.com/%s/oauth/access_token?%s',
        $version,
        http_build_query([
            'grant_type' => 'fb_exchange_token',
            'client_id' => $appId,
            'client_secret' => $appSecret,
            'fb_exchange_token' => $shortToken,
        ])
    );
    $exchange = graphGet($exchangeUrl);
    $longUserToken = (string) ($exchange['access_token'] ?? '');
    if ($longUserToken === '') {
        throw new RuntimeException('Meta no devolvió access_token en el intercambio.');
    }

    // 2. Obtener el token de Página asociado (sin caducidad temporal)
    $accountsUrl = sprintf(
        'https://graph.facebook.com/%s/me/accounts?fields=id,name,access_token,instagram_business_account',
        $version
    );
    $accounts = graphGet($accountsUrl, $longUserToken);
    $pages = is_array($accounts['data'] ?? null) ? $accounts['data'] : [];

    // Si me/accounts viene vacío (página en Business Portfolio), usar los IDs autorizados de debug_token
    if ($pages === []) {
        $userDebugUrl = sprintf(
            'https://graph.facebook.com/%s/debug_token?%s',
            $version,
            http_build_query(['input_token' => $longUserToken])
        );
        $userDebug = graphGet($userDebugUrl, $appId . '|' . $appSecret);
        $granular = is_array($userDebug['data']['granular_scopes'] ?? null) ? $userDebug['data']['granular_scopes'] : [];
        $pageIds = [];
        foreach ($granular as $scopeItem) {
            if (!is_array($scopeItem)) {
                continue;
            }
            $scopeName = (string) ($scopeItem['scope'] ?? '');
            if (!in_array($scopeName, ['pages_show_list', 'pages_read_engagement'], true)) {
                continue;
            }
            foreach (($scopeItem['target_ids'] ?? []) as $pid) {
                if (is_string($pid) && ctype_digit($pid)) {
                    $pageIds[$pid] = true;
                }
            }
        }
        foreach (array_keys($pageIds) as $pid) {
            $pageUrl = sprintf(
                'https://graph.facebook.com/%s/%s?fields=id,name,access_token,instagram_business_account',
                $version,
                $pid
            );
            $pages[] = graphGet($pageUrl, $longUserToken);
        }
    }

    $selectedPage = null;
    foreach ($pages as $page) {
        if (!is_array($page)) {
            continue;
        }
        $igId = (string) ($page['instagram_business_account']['id'] ?? '');
        if ($igId === '') {
            continue;
        }
        if ($targetIgId === '' || $igId === $targetIgId) {
            $selectedPage = $page;
            break;
        }
    }

    if ($selectedPage === null) {
        throw new RuntimeException('No se encontró ninguna página de Facebook con cuenta de Instagram vinculada.');
    }

    $pageToken = (string) ($selectedPage['access_token'] ?? '');
    $igAccountId = (string) ($selectedPage['instagram_business_account']['id'] ?? '');
    if ($pageToken === '' || $igAccountId === '') {
        throw new RuntimeException('La página encontrada no incluye access_token o instagram_business_account.');
    }

    // 3. Comprobar caducidad real con debug_token
    $debugUrl = sprintf(
        'https://graph.facebook.com/%s/debug_token?%s',
        $version,
        http_build_query(['input_token' => $pageToken])
    );
    $debug = graphGet($debugUrl, $appId . '|' . $appSecret);
    $expiresAt = (int) ($debug['data']['expires_at'] ?? -1);
    $dataExpiresAt = (int) ($debug['data']['data_access_expires_at'] ?? 0);

    // 4. Probar lectura real del perfil de Instagram
    $profileUrl = sprintf(
        'https://graph.facebook.com/%s/%s?fields=username,name,followers_count,follows_count,media_count',
        $version,
        $igAccountId
    );
    $profile = graphGet($profileUrl, $pageToken);

    echo "OK · Página: " . ($selectedPage['name'] ?? '') . " (ID " . ($selectedPage['id'] ?? '') . ")\n";
    echo "OK · Instagram: @" . ($profile['username'] ?? '') . " · " . ($profile['followers_count'] ?? '?') . " seguidores\n";
    echo "OK · Caducidad del token: " . ($expiresAt === 0 ? 'NUNCA (expires_at=0)' : gmdate('Y-m-d H:i:s', $expiresAt) . ' UTC') . "\n";
    if ($dataExpiresAt > 0) {
        echo "Info · data_access_expires_at: " . gmdate('Y-m-d H:i:s', $dataExpiresAt) . " UTC\n";
    }
    echo "\nPega estas 3 líneas en el .env de IONOS:\n\n";
    echo "IG_ACCESS_TOKEN={$pageToken}\n";
    echo "IG_ACCOUNT_ID={$igAccountId}\n";
    echo "IG_GRAPH_API_VERSION={$version}\n";
} catch (Throwable $e) {
    fwrite(STDERR, 'Error: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
