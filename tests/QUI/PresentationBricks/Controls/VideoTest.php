<?php

namespace QUITests\PresentationBricks\Controls;

use PHPUnit\Framework\TestCase;
use QUI\Control;
use QUI\PresentationBricks\Controls\Video;

require_once dirname(__DIR__, 4) . '/src/QUI/PresentationBricks/Controls/Video.php';

class VideoTest extends TestCase
{
    public function testCanBeInstantiatedWithDefaults(): void
    {
        $control = new Video();

        $this->assertInstanceOf(Control::class, $control);
        $this->assertSame(50, $control->getAttribute('videoBrightness'));
        $this->assertSame('afterWindowLoad', $control->getAttribute('lazyLoadMode'));
    }

    public function testTextAndPlayerFollowTheSelectedReadingOrder(): void
    {
        foreach (['top', 'left', 'bottom', 'right'] as $position) {
            $control = new Video([
                'textPosition' => $position,
                'showTitle' => true,
                'frontendTitle' => 'Film',
                'content' => '<a href="#details">Details</a>'
            ]);

            $html = $control->getBody();
            $this->assertSame(1, substr_count($html, '>Film</h2>'));
            $this->assertSame(1, substr_count($html, 'href="#details"'));
            $this->assertStringContainsString('data-name="start-video"', $html);
            $this->assertSame(
                in_array($position, ['top', 'left'], true),
                strpos($html, 'href="#details"') < strpos($html, 'data-name="start-video"'),
                $position
            );
        }
    }

    public function testInvalidLayoutSettingsFallBackToTheDefaultLayout(): void
    {
        $default = new Video(['content' => 'Intro']);
        $invalid = new Video([
            'content' => 'Intro',
            'textPosition' => 'unknown',
            'textGap' => '0; color: red'
        ]);

        $this->assertSame($default->create(), $invalid->create());
    }

    public function testBorderRadiusDefaultsToOn(): void
    {
        $this->assertTrue((new Video())->getAttribute('borderRadius'));
    }

    public function testBorderRadiusSettingIsCheckbox(): void
    {
        $packageDir = dirname(__DIR__, 4);
        $Document = new \DOMDocument();

        $this->assertTrue($Document->load($packageDir . '/bricks.xml'));

        $XPath = new \DOMXPath($Document);
        $settings = $XPath->query(
            '/quiqqer/bricks/brick[@control="\\QUI\\PresentationBricks\\Controls\\Video"]' .
            '/settings/setting[@name="borderRadius"]'
        );

        $this->assertNotFalse($settings);
        $this->assertCount(1, $settings);
        $this->assertSame('checkbox', $settings->item(0)?->attributes?->getNamedItem('type')?->nodeValue);
    }

    public function testCheckMaxWidthReturnsExpectedValues(): void
    {
        $control = new Video();
        $method = new \ReflectionMethod($control, 'checkMaxWidth');
        $method->setAccessible(true);

        $this->assertSame('initial', $method->invoke($control, null));
        $this->assertSame('initial', $method->invoke($control, 0));
        $this->assertSame('initial', $method->invoke($control, '0'));
        $this->assertSame('240px', $method->invoke($control, 240));
        $this->assertSame('320px', $method->invoke($control, '320'));
    }

    public function testNearViewportDefersTheInlineSourceWithoutAPoster(): void
    {
        $control = new class ([
            'video' => 'full',
            'shortVideo' => 'preview',
            'poster' => '',
            'lazyLoadMode' => 'nearViewport',
            'videoButtonAction' => 'openInPopup'
        ]) extends Video {
            protected function resolveMediaUrl(string $url): string
            {
                return '/media/' . $url . '.mp4';
            }
        };

        $this->assertStringNotContainsString('<video', $control->getBody());
        $this->assertSame(1, $control->getAttribute('data-qui-options-loadnearviewport'));
        $this->assertSame('/media/preview.mp4', $control->getAttribute('data-qui-options-inlinevideo'));
        $this->assertSame('/media/full.mp4', $control->getAttribute('data-qui-options-video'));

        foreach (['immediate', 'afterWindowLoad'] as $mode) {
            $control->setAttribute('lazyLoadMode', $mode);
            $this->assertStringContainsString('src="/media/preview.mp4"', $control->getBody());
            $this->assertSame(0, $control->getAttribute('data-qui-options-loadnearviewport'));
        }
    }

    public function testAutoplayWaitsForMotionPreferenceEvenWithoutVisibilityControl(): void
    {
        $control = new Video(['lazyLoadMode' => 'immediate', 'autoplay' => true, 'playIfInView' => true]);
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
        $control = new Video([
            'poster' => '',
            'maxVideoWidth' => '640',
            'maxContentWidth' => '1200'
        ]);

        $result = $control->getBody();

        $this->assertIsString($result);
        $this->assertNotSame('', $result);
    }
}
