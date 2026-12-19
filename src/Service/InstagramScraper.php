<?php

declare(strict_types=1);

namespace App\Service;

final class InstagramScraper
{
    private const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    private const MAX_HTML_BYTES = 4 * 1024 * 1024;

    /**
     * @return array{
     *     username: string,
     *     full_name: ?string,
     *     biography: ?string,
     *     followers: int,
     *     following: ?int,
     *     posts: ?int,
     *     profile_pic_url: ?string,
     *     is_verified: bool,
     *     source: string
     * }
     */
    public function fetch(string $username): array
    {
        $username = ltrim(trim($username), '@');
        if ($username === '' || !preg_match('/^[A-Za-z0-9._]+$/', $username)) {
            throw new ScraperException('El usuario de Instagram configurado no es válido.');
        }

        $html = $this->downloadProfileHtml($username);
        $profile = $this->extractProfile($html, $username);
        if ($profile === null) {
            throw new ScraperException('No se encontró el perfil en el HTML público de Instagram.');
        }

        $followersRaw = $profile['follower_count'] ?? null;
        if (!is_int($followersRaw) && !(is_string($followersRaw) && ctype_digit($followersRaw))) {
            throw new ScraperException('No se pudo leer follower_count.');
        }
        $followers = (int) $followersRaw;
        if ($followers < 0 || $followers > 300_000_000) {
            throw new ScraperException('El número de seguidores recibido no es razonable.');
        }

        $followingRaw = $profile['following_count'] ?? null;
        $following = is_int($followingRaw) || (is_string($followingRaw) && ctype_digit($followingRaw))
            ? (int) $followingRaw
            : null;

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
            'posts' => $this->extractPostsCount($html),
            'profile_pic_url' => $profilePic,
            'is_verified' => $isVerified,
            'source' => 'instagram_html',
        ];
    }

    private function downloadProfileHtml(string $username): string
    {
        if (!function_exists('curl_init')) {
            throw new ScraperException('La extensión cURL de PHP no está activada.');
        }

        $url = 'https://www.instagram.com/' . rawurlencode($username) . '/';
        $ch = curl_init($url);
        if ($ch === false) {
            throw new ScraperException('No se pudo inicializar cURL.');
        }

        $headers = [
            'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
            'Accept-Language: es-ES,es;q=0.9,en;q=0.8',
            'Upgrade-Insecure-Requests: 1',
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
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $body = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $contentType = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        curl_close($ch);

        if ($errno !== 0 || !is_string($body)) {
            throw new ScraperException('Fallo de red al consultar Instagram: ' . ($error !== '' ? $error : 'error desconocido') . '.');
        }
        if ($status !== 200) {
            throw new ScraperException('Instagram respondió HTTP ' . $status . '.');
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
        if (!preg_match_all('#<script\b[^>]*\btype=["\']application/json["\'][^>]*>(.*?)</script>#is', $html, $matches)) {
            return null;
        }

        foreach ($matches[1] as $raw) {
            if (!str_contains($raw, 'follower_count') || stripos($raw, $username) === false) {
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
            isset($node['username'], $node['follower_count'])
            && is_string($node['username'])
            && strtolower($node['username']) === $target
            && (is_int($node['follower_count']) || (is_string($node['follower_count']) && ctype_digit($node['follower_count'])))
        ) {
            /** @var array<string, mixed> $node */
            return $node;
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
