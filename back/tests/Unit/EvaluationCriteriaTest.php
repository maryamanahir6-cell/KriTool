<?php

namespace Tests\Unit;

use App\Services\EvaluationCriteria;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class EvaluationCriteriaTest extends TestCase
{
    public static function categories(): array
    {
        return [
            ['Perceuses et visseuses'],
            ['Scies et découpe'],
            ['Ponçage et finition'],
            ['Peinture'],
            ['Échelles et échafaudages'],
            ['Outils de mesure'],
            ['Outillage à main'],
            ['Bricolage'],
            ['Jardinage'],
        ];
    }

    #[DataProvider('categories')]
    public function test_client_form_has_two_common_and_three_category_criteria(string $category): void
    {
        $criteria = app(EvaluationCriteria::class)->for('client_vers_partenaire', $category);

        $this->assertCount(5, $criteria);
        $criterionCodes = array_column($criteria, 'code');
        $this->assertSame(count($criterionCodes), count(array_unique($criterionCodes)));

        foreach ($criteria as $criterion) {
            $this->assertNotEmpty($criterion['label']);
            $this->assertNotEmpty($criterion['options']);
            $optionCodes = array_column($criterion['options'], 'code');
            $this->assertSame(count($optionCodes), count(array_unique($optionCodes)));
        }
    }

    public function test_partner_form_has_four_shared_customer_criteria(): void
    {
        $criteria = app(EvaluationCriteria::class)->for('partenaire_vers_client', 'ignored');

        $this->assertCount(4, $criteria);
        $criterionCodes = array_column($criteria, 'code');
        $this->assertSame(count($criterionCodes), count(array_unique($criterionCodes)));

        foreach ($criteria as $criterion) {
            $this->assertNotEmpty($criterion['label']);
            $this->assertNotEmpty($criterion['options']);
            $optionCodes = array_column($criterion['options'], 'code');
            $this->assertSame(count($optionCodes), count(array_unique($optionCodes)));
        }
    }
}
