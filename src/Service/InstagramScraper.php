<?php

declare(strict_types=1);

namespace App\Service;

final class InstagramScraper
{
    private const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    private const MAX_HTML_BYTES = 4 * 1024 * 1024;
    private const DEFAULT_GRAPH_VERSION = 'v22.0';

    private string $lastEffectiveUrl = '';

    public function __construct(
        private readonly string $graphAccessToken = '',
        private readonly string $graphAccountId = '',
        private readonly string $graphApiVersion = self::DEFAULT_GRAPH_VERSION,
    ) {
    }

    public function usesGraphApi(): bool
    {
        return trim($this->graphAccessToken) !== '' && trim($this->graphAccountId) !== '';
    }

    public function sourceName(): string
    {
        return $this->usesGraphApi() ? 'instagram_graph_api' : 'instagram_html';
    }

    /**
     * @return array{
     *     username: string,
     *     full_name: ?string,
     *     biography: ?string,
     *     followers: int,
     *     following: ?int,
     *     posts: ?int,
     *     profile_pic_url: ?string,
     *     is_verified: ?bool,
     *     source: string
     * }
     */
    public function fetch(string $username): array
    {
        $username = ltrim(trim($username), '@');
        if ($username === '' || !preg_match('/^[A-Za-z0-9._]+$/', $username)) {
            throw new ScraperException('El usuario de Instagram configurado no es válido.');
        }

        if ($this->usesGraphApi()) {
            return $this->fetchFromGraphApi($username);
        }

        $html = $this->downloadProfileHtml($username);
        $profile = $this->extractProfile($html, $username);
        if ($profile === null) {
            $title = preg_match('#<title[^>]*>(.*?)</title>#is', $html, $m)
                ? trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8'))
                : 'sin título';
            $hasFollowers = str_contains($html, 'follower_count') ? 'sí' : 'no';
            $hasEdge = str_contains($html, 'edge_followed_by') ? 'sí' : 'no';
            throw new ScraperException(sprintf(
                'No se encontró el perfil en el HTML público de Instagram (url=%s, bytes=%d, title=%s, follower_count=%s, edge=%s).',
                $this->lastEffectiveUrl !== '' ? $this->lastEffectiveUrl : 'desconocida',
                strlen($html),
                mb_substr($title, 0, 60),
                $hasFollowers,
                $hasEdge
            ), 200);
        }

        $followersRaw = $profile['follower_count']
            ?? (is_array($profile['edge_followed_by'] ?? null) ? ($profile['edge_followed_by']['count'] ?? null) : null);
        if (!is_int($followersRaw) && !(is_string($followersRaw) && ctype_digit($followersRaw))) {
            throw new ScraperException('No se pudo leer follower_count.', 200);
        }
        $followers = (int) $followersRaw;
        if ($followers < 0 || $followers > 300_000_000) {
            throw new ScraperException('El número de seguidores recibido no es razonable.', 200);
        }

        $followingRaw = $profile['following_count']
            ?? (is_array($profile['edge_follow'] ?? null) ? ($profile['edge_follow']['count'] ?? null) : null);
        $following = is_int($followingRaw) || (is_string($followingRaw) && ctype_digit($followingRaw))
            ? (int) $followingRaw
            : null;

        $posts = $this->extractPostsCount($html);
        if ($posts === null && is_array($profile['edge_owner_to_timeline_media'] ?? null)) {
            $postsRaw = $profile['edge_owner_to_timeline_media']['count'] ?? null;
            if (is_int($postsRaw) || (is_string($postsRaw) && ctype_digit($postsRaw))) {
                $posts = (int) $postsRaw;
            }
        }

        $fullName = isset($profile['full_name']) && is_string($profile['full_name'])
            ? trim($profile['full_name'])
            : null;
        $biography = isset($profile['biography']) && is_string($profile['biography'])
            ? trim($profile['biography'])
            : null;
        $profilePic = isset($profile['profile_pic_url']) && is_string($profile['profile_pic_url'])
            ? $profile['profile_pic_url']
            : null;
        $isVerified = !empty($profile['is_verified']);

        return [
            'username' => $username,
            'full_name' => $fullName !== '' ? $fullName : null,
            'biography' => $biography !== '' ? $biography : null,
            'followers' => $followers,
            'following' => $following,
            'posts' => $posts,
            'profile_pic_url' => $profilePic,
            'is_verified' => $isVerified,
            'source' => 'instagram_html',
        ];
    }

    /**
     * @return array{
     *     username: string,
     *     full_name: ?string,
     *     biography: ?string,
     *     followers: int,
     *     following: ?int,
     *     posts: ?int,
     *     profile_pic_url: ?string,
     *     is_verified: ?bool,
     *     source: string
     * }
     */
    private function fetchFromGraphApi(string $fallbackUsername): array
    {
        if (!function_exists('curl_init')) {
            throw new ScraperException('La extensión cURL de PHP no está activada.');
        }

        $token = trim($this->graphAccessToken);
        $accountId = trim($this->graphAccountId);
        if (!preg_match('/^\d+$/', $accountId)) {
            throw new ScraperException('El IG_ACCOUNT_ID configurado no es numérico.');
        }

        $version = trim($this->graphApiVersion);
        if ($version === '' || !preg_match('/^v\d+\.\d+$/', $version)) {
            $version = self::DEFAULT_GRAPH_VERSION;
        }

        $fields = 'username,name,biography,followers_count,follows_count,media_count,profile_picture_url';
        $url = 'https://graph.facebook.com/' . $version . '/' . $accountId . '?fields=' . rawurlencode($fields);

        $ch = curl_init($url);
        if ($ch === false) {
            throw new ScraperException('No se pudo inicializar cURL.');
        }

        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $token,
                'Accept: application/json',
            ],
            CURLOPT_ENCODING => '',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $body = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($errno !== 0 || !is_string($body)) {
            throw new ScraperException('Fallo de red al consultar Meta Graph API: ' . ($error !== '' ? $error : 'error desconocido') . '.');
        }

        $data = json_decode($body, true);
        if (!is_array($data)) {
            throw new ScraperException('Meta Graph API devolvió una respuesta no JSON (HTTP ' . $status . ').', $status);
        }

        if ($status !== 200 || isset($data['error'])) {
            $apiError = is_array($data['error'] ?? null) ? $data['error'] : [];
            $apiMsg = isset($apiError['message']) && is_string($apiError['message']) ? $apiError['message'] : 'Error desconocido';
            $apiCode = isset($apiError['code']) ? ' (código ' . $apiError['code'] . ')' : '';
            throw new ScraperException('Meta Graph API respondió HTTP ' . $status . $apiCode . ': ' . $apiMsg, $status);
        }

        $followersRaw = $data['followers_count'] ?? null;
        if (!is_int($followersRaw) && !(is_string($followersRaw) && ctype_digit($followersRaw))) {
            throw new ScraperException('Meta Graph API no devolvió followers_count.', $status);
        }
        $followers = (int) $followersRaw;
        if ($followers < 0 || $followers > 300_000_000) {
            throw new ScraperException('El número de seguidores recibido no es razonable.', $status);
        }

        $followingRaw = $data['follows_count'] ?? null;
        $following = is_int($followingRaw) || (is_string($followingRaw) && ctype_digit($followingRaw))
            ? (int) $followingRaw
            : null;

        $postsRaw = $data['media_count'] ?? null;
        $posts = is_int($postsRaw) || (is_string($postsRaw) && ctype_digit($postsRaw))
            ? (int) $postsRaw
            : null;

        $apiUsername = isset($data['username']) && is_string($data['username'])
            ? trim($data['username'])
            : '';
        $fullName = isset($data['name']) && is_string($data['name'])
            ? trim($data['name'])
            : null;
        $biography = isset($data['biography']) && is_string($data['biography'])
            ? trim($data['biography'])
            : null;
        $profilePic = isset($data['profile_picture_url']) && is_string($data['profile_picture_url'])
            ? $data['profile_picture_url']
            : null;

        return [
            'username' => $apiUsername !== '' ? $apiUsername : $fallbackUsername,
            'full_name' => $fullName !== '' ? $fullName : null,
            'biography' => $biography !== '' ? $biography : null,
            'followers' => $followers,
            'following' => $following,
            'posts' => $posts,
            'profile_pic_url' => $profilePic,
            'is_verified' => null,
            'source' => 'instagram_graph_api',
        ];
    }

    private function downloadProfileHtml(string $username): string
    {
        if (!function_exists('curl_init')) {
            throw new ScraperException('La extensión cURL de PHP no está activada.');
        }

        $this->lastEffectiveUrl = '';
        $url = 'https://www.instagram.com/' . rawurlencode($username) . '/';
        $ch = curl_init($url);
        if ($ch === false) {
            throw new ScraperException('No se pudo inicializar cURL.');
        }

        $headers = [
            'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
            'Accept-Language: es-ES,es;q=0.9,en;q=0.8',
            'Upgrade-Insecure-Requests: 1',
            'Sec-Ch-Ua: "Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
            'Sec-Ch-Ua-Mobile: ?0',
            'Sec-Ch-Ua-Platform: "Windows"',
            'Sec-Fetch-Dest: document',
            'Sec-Fetch-Mode: navigate',
            'Sec-Fetch-Site: none',
            'Sec-Fetch-User: ?1',
            'Cache-Control: no-cache',
        ];

        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_USERAGENT => self::BROWSER_UA,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_ENCODING => '',
            CURLOPT_COOKIEFILE => '',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $body = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $contentType = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        $effectiveUrl = (string) curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
        curl_close($ch);

        $this->lastEffectiveUrl = $effectiveUrl;

        if ($errno !== 0 || !is_string($body)) {
            throw new ScraperException('Fallo de red al consultar Instagram: ' . ($error !== '' ? $error : 'error desconocido') . '.');
        }
        if ($status !== 200) {
            throw new ScraperException('Instagram respondió HTTP ' . $status . '.', $status);
        }
        if (str_contains(strtolower($effectiveUrl), '/accounts/login')) {
            throw new ScraperException('Instagram redirigió a login (' . $effectiveUrl . ').', $status);
        }
        if ($contentType !== '' && !str_contains(strtolower($contentType), 'text/html')) {
            throw new ScraperException('Instagram devolvió un contenido inesperado (' . $contentType . ').');
        }
        if (strlen($body) > self::MAX_HTML_BYTES) {
            throw new ScraperException('La respuesta de Instagram supera el tamaño máximo esperado.');
        }
        if (stripos($body, '<html') === false) {
            throw new ScraperException('La respuesta de Instagram no parece HTML.');
        }

        return $body;
    }

    /** @return array<string, mixed>|null */
    private function extractProfile(string $html, string $username): ?array
    {
        $offset = 0;

        while (($start = stripos($html, '<script', $offset)) !== false) {
            $tagEnd = strpos($html, '>', $start);
            if ($tagEnd === false) {
                break;
            }
            $closeStart = stripos($html, '</script>', $tagEnd + 1);
            if ($closeStart === false) {
                break;
            }
            $offset = $closeStart + 9;

            $openTag = substr($html, $start, $tagEnd - $start + 1);
            if (!preg_match('/\btype=["\']application\/json["\']/i', $openTag)) {
                continue;
            }

            $raw = substr($html, $tagEnd + 1, $closeStart - $tagEnd - 1);
            if ((!str_contains($raw, 'follower_count') && !str_contains($raw, 'edge_followed_by')) || stripos($raw, $username) === false) {
                continue;
            }
            $data = json_decode($raw, true);
            if (!is_array($data)) {
                continue;
            }
            $found = $this->findProfileNode($data, $username);
            if ($found !== null) {
                return $found;
            }
        }

        return null;
    }

    /**
     * @param array<mixed> $node
     * @return array<string, mixed>|null
     */
    private function findProfileNode(array $node, string $username): ?array
    {
        $target = strtolower($username);
        if (
            isset($node['username'])
            && is_string($node['username'])
            && strtolower($node['username']) === $target
        ) {
            $fc = $node['follower_count']
                ?? (is_array($node['edge_followed_by'] ?? null) ? ($node['edge_followed_by']['count'] ?? null) : null);
            if (is_int($fc) || (is_string($fc) && ctype_digit($fc))) {
                /** @var array<string, mixed> $node */
                return $node;
            }
        }

        foreach ($node as $value) {
            if (!is_array($value)) {
                continue;
            }
            $found = $this->findProfileNode($value, $username);
            if ($found !== null) {
                return $found;
            }
        }

        return null;
    }

    private function extractPostsCount(string $html): ?int
    {
        if (!preg_match('#<meta\b[^>]*\bproperty=["\']og:description["\'][^>]*>#i', $html, $metaMatch)) {
            return null;
        }
        if (!preg_match('#\bcontent=["\'](.*?)["\']#is', $metaMatch[0], $contentMatch)) {
            return null;
        }

        $description = html_entity_decode($contentMatch[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (!preg_match('/([\d.,\s]+)\s+(?:publicaciones|posts)\b/iu', $description, $postsMatch)) {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $postsMatch[1]);
        if ($digits === null || $digits === '') {
            return null;
        }

        $posts = (int) $digits;
        return $posts >= 0 ? $posts : null;
    }
}
