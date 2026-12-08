<?php

namespace Tests\Feature;

use Tests\TestCase;

class NotificationRoutesTest extends TestCase
{
    public function test_notifications_partenaire_route_exists_and_requires_authentication(): void
    {
        $this->getJson('/api/partenaire/notifications')
            ->assertUnauthorized();
    }
}
