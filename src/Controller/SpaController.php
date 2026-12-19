<?php

declare(strict_types=1);

namespace App\Controller;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class SpaController
{
    public function __invoke(Request $request, Response $response): Response
    {
        $indexPath = __DIR__ . '/../../public/build/index.html';

        if (is_file($indexPath)) {
            $html = file_get_contents($indexPath);
            $response->getBody()->write($html !== false ? $html : '');
            return $response
                ->withHeader('Content-Type', 'text/html; charset=utf-8')
                ->withHeader('Cache-Control', 'no-cache');
        }

        $devHtml = <<<'HTML'
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>IG100K HOY · Backend operativo</title>
    <style>
        body { font-family: system-ui, -apple-system, sans-serif; background: #08080d; color: #f7f2e8; padding: 2rem; text-align: center; }
        .card { max-width: 620px; margin: 4rem auto; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12); padding: 2rem; border-radius: 18px; }
        h1 { font-family: Georgia, serif; color: #ff6b4a; font-size: 1.9rem; margin-bottom: 1rem; }
        p { color: #aaa5b7; line-height: 1.6; }
        code { background: #111118; padding: 0.2rem 0.5rem; border-radius: 5px; color: #ffc06b; }
    </style>
</head>
<body>
    <div class="card">
        <h1>IG100K HOY · Backend Slim 4 operativo</h1>
        <p>La API y SQLite están funcionando. Para cargar el frontend compilado:</p>
        <p><code>composer build:frontend</code></p>
        <p>O inicia el frontend en desarrollo con <code>cd assets &amp;&amp; npm run dev</code> en <code>http://localhost:3000</code>.</p>
    </div>
</body>
</html>
HTML;

        $response->getBody()->write($devHtml);
        return $response->withHeader('Content-Type', 'text/html; charset=utf-8');
    }
}
