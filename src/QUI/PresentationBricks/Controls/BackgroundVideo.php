<?php

/**
 * This file contains QUI\PresentationBricks\Controls\BackgroundVideo
 */

namespace QUI\PresentationBricks\Controls;

use QUI;

/**
 * Class BackgroundVideo
 *
 * @package quiqqer/presentation-bricks
 */
class BackgroundVideo extends QUI\Control
{
    protected const IMAGE_LOADING_OPTIONS = ['lazy', 'eager'];

    /**
     * constructor
     *
     * @param array<string, mixed> $attributes
     */
    public function __construct(array $attributes = [])
    {
        // default options
        $this->setAttributes([
            'video' => false,
            'poster' => false,
            'imageLoading' => 'eager',
            'borderRadius' => false,
            'backgroundColor' => '#333',
            'shortVideo' => false,
            'lazyLoadMode' => 'afterWindowLoad',
            'autoplay' => true,
            'playbackButton' => 'auto',
            'muted' => true,
            'loop' => true,
            'playsinline' => true,
            'playIfInView' => true,
            'backgroundVideoBrightness' => 50,
            'fontColor' => '#fff',
            'contentMaxWidth' => false,
            'contentPosition' => 'center',
            'openVideoInPopup' => 'clickOnDefaultButton',
            'defaultButtonPosition' => ''
        ]);

        parent::__construct($attributes);

        $this->setJavaScriptControl('package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo');

        $this->addCSSFile(
            dirname(__FILE__) . '/BackgroundVideo.css'
        );
    }

    /**
     * (non-PHPdoc)
     *
     * @see \QUI\Control::create()
     */
    public function getBody(): string
    {
        $Engine = QUI::getTemplateManager()->getEngine();
        $backgroundColor = QUI\Projects\Colors::toCss($this->getAttribute('backgroundColor')) ?: '#333';
        $autoplay = false;
        $muted = false;
        $loop = false;
        $playsinline = false;
        $backgroundVideoBrightness = 50;
        $fontColor = QUI\Projects\Colors::toCss($this->getAttribute('fontColor')) ?: '#fff';
        $contentMaxWidth = false;
        $defaultBtnPos = '';

        if ($this->getAttribute('autoplay')) {
            $autoplay = $this->getAttribute('autoplay');
        }

        if ($this->getAttribute('muted')) {
            $muted = $this->getAttribute('muted');
        }

        if ($this->getAttribute('loop')) {
            $loop = $this->getAttribute('loop');
        }

        if ($this->getAttribute('playsinline')) {
            $playsinline = $this->getAttribute('playsinline');
        }

        if (
            intval($this->getAttribute('backgroundVideoBrightness')) &&
            intval($this->getAttribute('backgroundVideoBrightness')) > 0 &&
            intval($this->getAttribute('backgroundVideoBrightness')) <= 100
        ) {
            $backgroundVideoBrightness = intval($this->getAttribute('backgroundVideoBrightness'));
        }

        $backgroundVideoBrightness = $backgroundVideoBrightness / 100;

        if (
            intval($this->getAttribute('contentMaxWidth')) &&
            intval($this->getAttribute('contentMaxWidth')) > 0
        ) {
            $contentMaxWidth = $this->getAttribute('contentMaxWidth');
        }

        $contentPosition = match ($this->getAttribute('contentPosition')) {
            'top' => 'start',
            'bottom' => 'end',
            default => 'center',
        };

        $initVideoInPopup = false;

        switch ($this->getAttribute('openVideoInPopup')) {
            case 'clickOnDefaultButton':
            case 'clickOnOwnButton':
                $initVideoInPopup = true;
        }

        /**
         * poster url
         */
        $posterUrl = false;
        $PosterImage = false;

        try {
            $PosterImage = QUI\Projects\Media\Utils::getImageByUrl($this->getAttribute('poster'));
            $posterUrl = $PosterImage->getUrl(true);
        } catch (QUI\Exception) {
            // nothing
        }

        $videoUrl = $this->resolveMediaUrl((string)$this->getAttribute('video'));
        $inlineVideoUrl = $this->resolveMediaUrl(
            $this->getAttribute('shortVideo') ? (string)$this->getAttribute('shortVideo') : (string)$this->getAttribute('video')
        );

        $mode = $this->getAttribute('lazyLoadMode');
        $loadNearViewport = $mode === 'nearViewport';
        $delayVideoLoad = $mode === 'afterWindowLoad' && $posterUrl && $inlineVideoUrl;

        $this->setJavaScriptControlOption('playifinview', intval($this->getAttribute('playIfInView')));
        $this->setJavaScriptControlOption('autoplay', intval($autoplay));
        $playbackButton = $this->getAttribute('playbackButton');
        $this->setJavaScriptControlOption(
            'playbackbutton',
            in_array($playbackButton, ['always', 'hidden'], true) ? $playbackButton : 'auto'
        );
        $this->setJavaScriptControlOption('muted', intval($muted));
        $this->setJavaScriptControlOption('loop', intval($loop));
        $this->setJavaScriptControlOption('playsinline', intval($playsinline));
        $this->setJavaScriptControlOption('delayvideoload', intval($delayVideoLoad));
        $this->setJavaScriptControlOption('loadnearviewport', intval($loadNearViewport));

        if ($posterUrl) {
            $this->setJavaScriptControlOption('poster', $posterUrl);
        }

        if ($inlineVideoUrl) {
            $this->setJavaScriptControlOption('inlinevideo', $inlineVideoUrl);
        }

        if ($initVideoInPopup) {
            if ($videoUrl) {
                $this->setJavaScriptControlOption('video', $videoUrl);
            }
        }

        $this->setJavaScriptControlOption('openInPopup', intval($initVideoInPopup));

        if ($this->getAttribute('defaultButtonPosition')) {
            $defaultBtnPos = $this->getAttribute('defaultButtonPosition');
        }

        $Engine->assign([
            'this' => $this,
            'posterImage' => $PosterImage,
            'posterUrl' => $posterUrl,
            'imageLoading' => $this->normalizeImageLoading(
                $this->getAttribute('imageLoading')
            ),
            'borderRadius' => (bool)$this->getAttribute('borderRadius'),
            'inlineVideoUrl' => $inlineVideoUrl,
            'backgroundColor' => $backgroundColor,
            'popupLabel' => $inlineVideoUrl && $videoUrl && $inlineVideoUrl !== $videoUrl
                ? 'control.video.btn.full'
                : 'control.backgroundVideo.btnText',
            'muted' => $muted,
            'loop' => $loop,
            'playsinline' => $playsinline,
            'backgroundVideoBrightness' => $backgroundVideoBrightness,
            'fontColor' => $fontColor,
            'contentMaxWidth' => $contentMaxWidth,
            'contentPosition' => $contentPosition,
            'defaultBtnPos' => $defaultBtnPos,
            'delayVideoLoad' => $delayVideoLoad,
            'loadNearViewport' => $loadNearViewport,
        ]);

        return $Engine->fetch(dirname(__FILE__) . '/BackgroundVideo.html');
    }

    protected function normalizeImageLoading(mixed $imageLoading): string
    {
        if (!is_string($imageLoading) || !in_array($imageLoading, self::IMAGE_LOADING_OPTIONS, true)) {
            return 'eager';
        }

        return $imageLoading;
    }

    /**
     * @param string $url
     * @return string|false
     */
    protected function resolveMediaUrl(string $url): string|false
    {
        if ($url === '') {
            return false;
        }

        try {
            $Video = QUI\Projects\Media\Utils::getMediaItemByUrl($url);
            return $Video->getUrl(true);
        } catch (QUI\Exception) {
            return false;
        }
    }
}
