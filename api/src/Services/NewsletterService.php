<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Response;
use PDO;
use PDOException;

final class NewsletterService
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function subscribe(string $email): array
    {
        $email = trim(strtolower($email));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid email is required', 422, 'VALIDATION');
        }
        try {
            $sql = 'INSERT INTO newsletter_subscribers (email, is_active, unsubscribed_at) VALUES (?,1,NULL)
                    ON DUPLICATE KEY UPDATE is_active = 1, unsubscribed_at = NULL';
            $this->pdo->prepare($sql)->execute([$email]);
        } catch (PDOException) {
            Response::error('Subscription failed', 500, 'DB');
        }
        return ['ok' => true];
    }
}
