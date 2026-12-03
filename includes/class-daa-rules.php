<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Links to official WCAG 2.2 / RGAA 4.1.2 test families. No compliance score. */
final class DAA_Rules
{
    public static function references(string $rule): array
    {
        if (str_contains($rule, 'image') || str_starts_with($rule, 'img_')) {
            return array('wcag' => '1.1.1', 'rgaa' => $rule === 'img_filename' ? '1.3' : '1.1');
        }
        if (str_contains($rule, 'field') || str_contains($rule, 'form_label') || str_contains($rule, 'contact_label')) {
            return array('wcag' => '3.3.2 / 4.1.2', 'rgaa' => '11.1');
        }
        if (str_contains($rule, 'heading') || str_contains($rule, 'title')) {
            return array('wcag' => '1.3.1 / 2.4.6', 'rgaa' => '9.1');
        }
        if (str_contains($rule, 'button') || str_contains($rule, 'control_name')) {
            return array('wcag' => '2.4.4 / 4.1.2', 'rgaa' => '6.1 / 7.1');
        }
        return array();
    }
}
