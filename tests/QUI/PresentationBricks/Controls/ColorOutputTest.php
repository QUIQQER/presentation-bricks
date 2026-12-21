<?php

declare(strict_types=1);

namespace QUITests\PresentationBricks\Controls;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use QUI\PresentationBricks\Controls\BackgroundVideo;
use QUI\PresentationBricks\Controls\Counter;
use QUI\PresentationBricks\Controls\ImageCompare;
use QUI\PresentationBricks\Controls\Progressbar;
use QUI\PresentationBricks\Controls\StickyContent;
use QUI\PresentationBricks\Controls\Video;
use QUI\PresentationBricks\Controls\WallpaperText;
use QUI\Projects\Colors;
use QUI\Projects\Manager;

class ColorOutputTest extends TestCase
{
    private const PAIR = '{"type":"color","light":"#f5f7fa","dark":"#18212b"}';
    private const CSS_PAIR = 'light-dark(#f5f7fa, #18212b)';
    private const BACKGROUND = '{"type":"palette","id":"background"}';
    private const CSS_BACKGROUND = 'var(--qui-project-color-background)';

    /** @return iterable<string, array{mixed, string}> */
    public static function backgrounds(): iterable
    {
        yield 'legacy' => ['#eee', '#eee'];
        yield 'single' => ['#8899aa', '#8899aa'];
        yield 'short alpha' => ['#789a', '#789a'];
        yield 'alpha' => ['#11223380', '#11223380'];
        yield 'pair' => [self::PAIR, self::CSS_PAIR];
        yield 'project' => [self::BACKGROUND, self::CSS_BACKGROUND];
        yield 'archived or absent' => [
            '{"type":"palette","id":"custom-old"}',
            'var(--qui-project-color-custom-old)'
        ];
        yield 'template' => [
            '{"type":"palette","id":"template:pcsg/template:surface"}',
            'var(--qui-project-color-template-pcsg__template__surface)'
        ];
        yield 'empty' => ['', 'transparent'];
        yield 'transparent' => ['transparent', 'transparent'];
        yield 'invalid length' => ['#12345', 'transparent'];
        yield 'invalid type' => [['type' => 'color'], 'transparent'];
        yield 'injection' => ['#fff;display:none', 'transparent'];
        yield 'invalid reference' => ['{"type":"palette","id":"custom-x);display:none"}', 'transparent'];
        yield 'invalid pair' => ['{"type":"color","light":"#123","dark":"url(x)"}', 'transparent'];
    }

    #[DataProvider('backgrounds')]
    public function testWallpaper(mixed $value, string $expected): void
    {
        $html = (new WallpaperText([
            'bg-color' => $value,
            'fontColor' => '{"type":"palette","id":"text"}'
        ]))->create();

        $this->assertStringContainsString(
            'var(--qui-presentationBricks-controls-wallpaperText-bgColor, ' . $expected . ')',
            $html
        );
        $this->assertStringContainsString('var(--qui-project-color-text)', $html);
        $this->assertStringNotContainsString('display:none', $html);
    }

    public function testLinkedColorSurvivesArchivalAndFallsBackIfMissing(): void
    {
        $value = '{"type":"palette","id":"custom-archived"}';
        $palette = Colors::parse(
            '{"version":2,"colors":{"custom-archived":{"name":"Old","value":"#112233","archived":true}}}'
        );
        $html = (new WallpaperText(['bg-color' => $value]))->create();
        $this->assertStringContainsString('var(--qui-project-color-custom-archived)', $html);
        $this->assertSame('#112233', Colors::resolveValue($value, $palette));
        $this->assertSame('', Colors::resolveValue($value, Colors::parse('')));
    }

    public function testColorSettingsOptIntoPairsAndReferences(): void
    {
        $document = new \DOMDocument();
        $this->assertTrue($document->load(dirname(__DIR__, 4) . '/bricks.xml'));
        $xpath = new \DOMXPath($document);
        $fields = $xpath->query('//setting[@type="color"]');
        $this->assertNotFalse($fields);
        $this->assertCount(8, $fields);

        foreach ($fields as $field) {
            $this->assertSame('1', $xpath->evaluate('string(@data-qui-options-references)', $field));
            $this->assertSame('1', $xpath->evaluate('string(@data-qui-options-dark)', $field));
        }
    }

    public function testVideoTextBackgroundUsesTheTemplateUnlessOverridden(): void
    {
        $settings = [
            'content' => 'Film',
            'textPosition' => 'left',
            'textBackgroundEnabled' => true
        ];
        $property = '--_q-controlConf-videoTextBackground';
        $default = (new Video($settings))->create();
        $this->assertStringContainsString('quiqqer-presentationBricks-video--textBackground', $default);
        $this->assertStringNotContainsString($property, $default);

        $settings['textBackgroundColor'] = '#fff;display:none';
        $this->assertSame($default, (new Video($settings))->create());

        $settings['textBackgroundColor'] = self::PAIR;
        $this->assertStringContainsString($property . ':' . self::CSS_PAIR, (new Video($settings))->create());

        $settings['textPosition'] = 'right';
        $settings['textBackgroundColor'] = self::BACKGROUND;
        $this->assertStringContainsString($property . ':' . self::CSS_BACKGROUND, (new Video($settings))->create());
    }

    public function testVideoIgnoresInactiveBackgroundSettings(): void
    {
        foreach (['top', 'bottom', 'left', 'right'] as $position) {
            $settings = [
                'textPosition' => $position,
                'textGap' => 'none',
                'content' => 'Film'
            ];
            $original = (new Video($settings))->create();
            $settings['textBackgroundColor'] = self::PAIR;
            $this->assertSame($original, (new Video($settings))->create());

            if ($position === 'top' || $position === 'bottom') {
                $settings['textBackgroundEnabled'] = true;
                $this->assertSame($original, (new Video($settings))->create());
            }
        }

        $this->assertSame((new Video())->create(), (new Video([
            'textPosition' => 'right',
            'textBackgroundEnabled' => true,
            'textBackgroundColor' => self::PAIR
        ]))->create());
    }

    public function testVideoColorsAndDefaults(): void
    {
        $html = (new BackgroundVideo([
            'backgroundColor' => self::PAIR,
            'fontColor' => self::BACKGROUND
        ]))->create();

        $this->assertStringContainsString('--qui-backgroundVideo-bgColor: ' . self::CSS_PAIR, $html);
        $this->assertStringContainsString('--qui-backgroundVideo-fontColor: ' . self::CSS_BACKGROUND, $html);

        $html = (new BackgroundVideo([
            'backgroundColor' => 'url(x)',
            'fontColor' => ''
        ]))->create();

        $this->assertStringContainsString('--qui-backgroundVideo-bgColor: #333', $html);
        $this->assertStringContainsString('--qui-backgroundVideo-fontColor: #fff', $html);
    }

    public function testCounter(): void
    {
        $html = (new Counter(['accentColor' => ' #123 ']))->create();
        $this->assertStringContainsString('--_q-controlConf-accentColor:#123', $html);
        $html = (new Counter(['accentColor' => self::PAIR]))->create();
        $this->assertStringContainsString('--_q-controlConf-accentColor:' . self::CSS_PAIR, $html);
        $html = (new Counter(['accentColor' => '#1234567']))->create();
        $this->assertStringNotContainsString('--_q-controlConf-accentColor', $html);
    }

    public function testProgressbarEntries(): void
    {
        $entries = [
            ['setColor' => true, 'color' => self::PAIR],
            ['setColor' => 1, 'color' => self::BACKGROUND],
            ['setColor' => '1', 'color' => '#abcd'],
            ['setColor' => false, 'color' => '#abc'],
            ['setColor' => true, 'color' => '#abcde'],
            ['setColor' => true, 'color' => '#fff', 'isDisabled' => true]
        ];
        $html = (new Progressbar(['entries' => json_encode($entries, JSON_THROW_ON_ERROR)]))->create();
        $this->assertSame(3, substr_count($html, '--qpb-bar-color:'));
        $this->assertStringContainsString('--qpb-bar-color: ' . self::CSS_PAIR, $html);
        $this->assertStringContainsString('--qpb-bar-color: ' . self::CSS_BACKGROUND, $html);
        $this->assertStringContainsString('--qpb-bar-color: #abcd;', $html);
    }

    public function testHandlePresetsIgnoreCustomValue(): void
    {
        foreach (['brand', 'white', 'black', 'custom'] as $mode) {
            $html = (new ImageCompare([
                'imageBefore' => 'a',
                'imageAfter' => 'b',
                'handleColor' => $mode,
                'handleCustomColor' => self::PAIR
            ]))->create();

            $this->assertStringContainsString('--handleColor-' . $mode, $html);
            $this->assertSame($mode === 'custom', str_contains($html, self::CSS_PAIR));
        }
    }

    public function testStickyContentWithoutFilter(): void
    {
        $Project = Manager::getStandard();
        foreach (['simple', 'mockup'] as $template) {
            $html = (new StickyContent([
                'Project' => $Project,
                'Site' => $Project->get(1),
                'site' => '0',
                'template' => $template,
                'bg-color' => self::BACKGROUND
            ]))->create();

            $this->assertStringContainsString('--_q-controlConf-stickyContentBg:' . self::CSS_BACKGROUND, $html);
        }
    }
}
