<?php

declare(strict_types=1);

namespace Guinhawa\Controllers;

use Guinhawa\Auth;
use Guinhawa\Http;
use Guinhawa\StateRepository;

final class StateController
{
    public static function index(): never
    {
        $boot = Http::query('boot') === '1';
        $user = Auth::requireUser($boot);
        $csrfToken = $boot ? Auth::csrfToken() : null;

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        $payload = ['state' => StateRepository::snapshot($user)];

        if (($user['role'] ?? '') === 'admin' && ($boot || Http::query('employees') === '1')) {
            $payload['employees'] = EmployeeController::allStaff();
        }

        if ($boot) {
            $payload['user'] = $user;
            $payload['csrfToken'] = $csrfToken;
            $payload['appearance'] = AppearanceController::forUser($user);
        }

        Http::json($payload);
    }
}
