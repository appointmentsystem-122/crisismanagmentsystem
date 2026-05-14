<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Response;
use PDO;
use PDOException;

final class ContactService
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @param array<string,mixed> $body
     */
    public function submit(array $body): array
    {
        $name = isset($body['name']) ? trim((string) $body['name']) : '';
        $email = isset($body['email']) ? trim(strtolower((string) $body['email'])) : '';
        $subject = isset($body['subject']) ? trim((string) $body['subject']) : '';
        $message = isset($body['message']) ? trim((string) $body['message']) : '';
        if ($name === '' || $email === '' || $message === '') {
            Response::error('Name, email and message are required', 422, 'VALIDATION');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Invalid email', 422, 'VALIDATION');
        }
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO contact_submissions (name, email, subject, message, status) VALUES (?,?,?,?,?)'
            );
            $ins->execute([$name, $email, $subject ?: null, $message, 'new']);
        } catch (PDOException) {
            Response::error('Could not send message', 500, 'DB');
        }
        return ['ok' => true];
    }
}
