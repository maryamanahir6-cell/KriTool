<?php

namespace Tests\Unit;

use App\Services\DureePremium;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\TestCase;

class DureePremiumTest extends TestCase
{
    public function test_les_trois_forfaits_utilisent_le_calendrier(): void
    {
        $debut = Carbon::parse('2026-01-31');
        $this->assertSame('2026-02-07', DureePremium::expiration($debut, 1)->toDateString());
        $this->assertSame('2026-02-15', DureePremium::expiration($debut, 2)->toDateString());
        $this->assertSame('2026-02-28', DureePremium::expiration($debut, 4)->toDateString());
        $this->assertSame('2026-01-31', $debut->toDateString());
    }
}
