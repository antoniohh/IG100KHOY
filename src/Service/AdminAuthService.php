<?php

declare(strict_types=1);

namespace App\Service;

final class AdminAuthService
{
    public function __construct(private readonly string $adminPasswordHash)
    {
    }

    private function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        session_name('ig100khoy_admin');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $https,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }

    public function isAuthenticated(): bool
    {
        $this->startSession();
        return !empty($_SESSION['admin']);
    }

    public function csrfToken(): ?string
    {
        $this->startSession();
        return isset($_SESSION['csrf']) && is_string($_SESSION['csrf']) ? $_SESSION['csrf'] : null;
    }

    /**
     * @return array{ok: bool, status: int, error?: string, csrfToken?: string}
     */
    public function login(string $password): array
    {
        $this->startSession();
        $hash = trim($this->adminPasswordHash);
        if ($hash === '') {
            return ['ok' => false, 'status' => 503, 'error' => 'El acceso al panel no está configurado.'];
        }
        if (!password_verify($password, $hash)) {
            usleep(250_000);
            return ['ok' => false, 'status' => 401, 'error' => 'Clave incorrecta.'];
        }

        session_regenerate_id(true);
        $_SESSION['admin'] = true;
        $_SESSION['csrf'] = bin2hex(random_bytes(32));

        return ['ok' => true, 'status' => 200, 'csrfToken' => $_SESSION['csrf']];
    }

    public function logout(): void
    {
        $this->startSession();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'secure' => (bool) $params['secure'],
                'httponly' => (bool) $params['httponly'],
                'samesite' => $params['samesite'] ?: 'Lax',
            ]);
        }
        session_destroy();
    }

    public function validateCsrf(?string $token): bool
    {
        $this->startSession();
        return is_string($token)
            && $token !== ''
            && isset($_SESSION['csrf'])
            && is_string($_SESSION['csrf'])
            && hash_equals($_SESSION['csrf'], $token);
    }
}
