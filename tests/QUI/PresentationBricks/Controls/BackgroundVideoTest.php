<?php

namespace QUITests\PresentationBricks\Controls;

use PHPUnit\Framework\TestCase;
use QUI\Control;
use QUI\PresentationBricks\Controls\BackgroundVideo;

require_once dirname(__DIR__, 4) . '/src/QUI/PresentationBricks/Controls/BackgroundVideo.php';

class BackgroundVideoTest extends TestCase
{
    public function testCanBeInstantiatedWithDefaults(): void
    {
        $control = new BackgroundVideo();

        $this->assertInstanceOf(Control::class, $control);
        $this->assertTrue($control->getAttribute('autoplay'));
        $this->assertSame('afterWindowLoad', $control->getAttribute('lazyLoadMode'));
    }

    public function testBorderRadiusDefaultsToOff(): void
    {
        $this->assertFalse((new BackgroundVideo())->getAttribute('borderRadius'));
    }

    public function testBorderRadiusSettingIsCheckbox(): void
    {
        $packageDir = dirname(__DIR__, 4);
        $Document = new \DOMDocument();

        $this->assertTrue($Document->load($packageDir . '/bricks.xml'));

        $XPath = new \DOMXPath($Document);
        $settings = $XPath->query(
            '/quiqqer/bricks/brick[@control="\\QUI\\PresentationBricks\\Controls\\BackgroundVideo"]' .
            '/settings/setting[@name="borderRadius"]'
        );

        $this->assertNotFalse($settings);
        $this->assertCount(1, $settings);
        $this->assertSame('checkbox', $settings->item(0)?->attributes?->getNamedItem('type')?->nodeValue);
    }

    public function testRoundedModifierRenderedOnlyWhenEnabled(): void
    {
        $enabled = new BackgroundVideo([
            'poster' => '',
            'openVideoInPopup' => '',
            'borderRadius' => true
        ]);
        $disabled = new BackgroundVideo([
            'poster' => '',
            'openVideoInPopup' => '',
            'borderRadius' => false
        ]);

        $this->assertStringContainsString(
            'quiqqer-presentationBricks-backgroundVideo--rounded',
            $enabled->getBody()
        );
        $this->assertStringNotContainsString(
            'quiqqer-presentationBricks-backgroundVideo--rounded',
            $disabled->getBody()
        );
    }

    public function testImageLoadingSettingAndTemplateVariants(): void
    {
        $packageDir = dirname(__DIR__, 4);
        $Document = new \DOMDocument();

        $this->assertTrue($Document->load($packageDir . '/bricks.xml'));

        $XPath = new \DOMXPath($Document);
        $settings = $XPath->query(
            '/quiqqer/bricks/brick[@control="\\QUI\\PresentationBricks\\Controls\\BackgroundVideo"]' .
            '/settings/setting[@name="imageLoading"]'
        );

        $this->assertNotFalse($settings);
        $this->assertCount(1, $settings);
        $this->assertSame('select', $settings->item(0)?->attributes?->getNamedItem('type')?->nodeValue);
        $this->assertSame('eager', $XPath->evaluate('string(defaultValue)', $settings->item(0)));
        $this->assertSame(
            ['eager', 'lazy'],
            array_map(
                static fn(\DOMNode $option): string => (string)$option->attributes?->getNamedItem('value')?->nodeValue,
                iterator_to_array($XPath->query('option', $settings->item(0)) ?: [])
            )
        );

        $template = file_get_contents(
            $packageDir . '/src/QUI/PresentationBricks/Controls/BackgroundVideo.html'
        );

        $this->assertIsString($template);
        $this->assertStringContainsString("{if \$imageLoading == 'eager'}", $template);
        $this->assertStringContainsString('loading="eager" fetchpriority="high"', $template);
        $this->assertStringContainsString('loading="lazy"', $template);
    }

    public function testImageLoadingNormalization(): void
    {
        $Control = new class extends BackgroundVideo {
            public function normalizeImageLoadingForTest(mixed $imageLoading): string
            {
                return $this->normalizeImageLoading($imageLoading);
            }
        };

        $this->assertSame('eager', $Control->normalizeImageLoadingForTest('eager'));
        $this->assertSame('lazy', $Control->normalizeImageLoadingForTest('lazy'));
        $this->assertSame('eager', $Control->normalizeImageLoadingForTest('invalid'));
        $this->assertSame('eager', $Control->normalizeImageLoadingForTest(null));
    }

    public function testNearViewportDefersTheSourceEvenWithoutAPoster(): void
    {
        $control = new class (['poster' => '', 'openVideoInPopup' => '']) extends BackgroundVideo {
            protected function resolveMediaUrl(string $url): string
            {
                return '/media/test.mp4';
            }
        };

        $control->setAttribute('lazyLoadMode', 'nearViewport');
        $html = $control->getBody();
        $this->assertStringNotContainsString('<video', $html);
        $this->assertSame('/media/test.mp4', $control->getAttribute('data-qui-options-inlinevideo'));
        $this->assertSame(1, $control->getAttribute('data-qui-options-loadnearviewport'));

        foreach (['immediate', 'afterWindowLoad'] as $mode) {
            $control->setAttribute('lazyLoadMode', $mode);
            $this->assertStringContainsString('src="/media/test.mp4"', $control->getBody());
            $this->assertSame(0, $control->getAttribute('data-qui-options-loadnearviewport'));
        }
    }

    public function testAutoplayWaitsForMotionPreferenceEvenWithoutVisibilityControl(): void
    {
        $control = new BackgroundVideo([
            'lazyLoadMode' => 'immediate',
            'poster' => '',
            'openVideoInPopup' => '',
            'autoplay' => true,
            'playIfInView' => true
        ]);

        $this->assertStringNotContainsString('autoplay=""', $control->getBody());
        $this->assertSame(1, $control->getAttribute('data-qui-options-autoplay'));

        $control->setAttribute('playIfInView', false);
        $this->assertStringNotContainsString('autoplay=""', $control->getBody());
        $this->assertSame(1, $control->getAttribute('data-qui-options-autoplay'));

        $control->setAttribute('autoplay', false);
        $this->assertStringNotContainsString('autoplay=""', $control->getBody());
    }

    public function testRendersBody(): void
    {
        $control = new BackgroundVideo([
            'poster' => '',
            'openVideoInPopup' => ''
        ]);

        $result = $control->getBody();

        $this->assertIsString($result);
        $this->assertNotSame('', $result);
    }
}
