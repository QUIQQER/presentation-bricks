<?php

/**
 * This file contains QUI\PresentationBricks\Controls\Video
 */

namespace QUI\PresentationBricks\Controls;

use QUI;

/**
 * Class Video
 *
 * @package quiqqer/presentation-bricks
 */
class Video extends QUI\Control
{
    /**
     * constructor
     *
     * @param array<string, mixed> $attributes
     */
    public function __construct(array $attributes = [])
    {
        // default options
        $this->setAttributes([
            'class' => 'quiqqer-presentationBricks-video',
            'video' => false,
            'poster' => false,
            'shortVideo' => false,
            'lazyLoadMode' => 'afterWindowLoad',
            'autoplay' => true,
            'playbackButton' => 'auto',
            'muted' => true,
            'loop' => true,
            'playsinline' => true,
            'playIfInView' => true,
            'videoButton' => 'showPermanent', // showPermanent, showOnMouseOver, disable
            'videoButtonAction' => 'playInWebsite', // playInWebsite, openInPopup
            'videoBrightness' => 50,
            'maxVideoWidth' => '',
            'maxContentWidth' => '',
            'borderRadius' => true,
        ]);

        parent::__construct($attributes);

        $this->setJavaScriptControl('package/quiqqer/presentation-bricks/bin/Controls/Video');

        $this->addCSSFile(
            dirname(__FILE__) . '/Video.css'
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
        $autoplay = false;
        $muted = false;
        $loop = false;
        $playsinline = false;
        $videoBrightness = 50;

        $this->setJavaScriptControlOption('openinpopup', 0);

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
            intval($this->getAttribute('videoBrightness')) &&
            intval($this->getAttribute('videoBrightness')) > 0 &&
            intval($this->getAttribute('videoBrightness')) <= 100
        ) {
            $videoBrightness = intval($this->getAttribute('videoBrightness'));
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

        $videoBrightness = $videoBrightness / 100;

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
        $this->setJavaScriptControlOption('delayvideoloaddelay', 250);

        if ($posterUrl) {
            $this->setJavaScriptControlOption('poster', $posterUrl);
        }

        if ($inlineVideoUrl) {
            $this->setJavaScriptControlOption('inlinevideo', $inlineVideoUrl);
        }

        if ($videoUrl) {
            $this->setJavaScriptControlOption('video', $videoUrl);
        }

        if ($this->getAttribute('videoButtonAction') === 'openInPopup') {
            $this->setJavaScriptControlOption('openinpopup', 1);
        }

        if ($this->getAttribute('videoButton') === 'showOnMouseOver') {
            $this->addCSSClass('quiqqer-presentationBricks-video__showBtnOnMouseOver');
        }

        if ($this->getAttribute('borderRadius')) {
            $this->addCSSClass('quiqqer-presentationBricks-video--rounded');
        }

        $this->setStyles([
            '--qui-video-videoBrightness' => $videoBrightness,
            '--qui-video-maxVideoWidth' => $this->checkMaxWidth($this->getAttribute('maxVideoWidth')),
            '--qui-video-maxContentWidth' => $this->checkMaxWidth($this->getAttribute('maxContentWidth')),
        ]);

        $Engine->assign([
            'this' => $this,
            'posterImage' => $PosterImage,
            'posterUrl' => $posterUrl,
            'inlineVideoUrl' => $inlineVideoUrl,
            'popupLabel' => $inlineVideoUrl && $videoUrl && $inlineVideoUrl !== $videoUrl
                ? 'control.video.btn.full'
                : 'control.video.btn.player',
            'muted' => $muted,
            'loop' => $loop,
            'playsinline' => $playsinline,
            'buttonFile' => dirname(__FILE__) . '/Video.button.html',
            'delayVideoLoad' => $delayVideoLoad,
            'loadNearViewport' => $loadNearViewport
        ]);

        return $Engine->fetch(dirname(__FILE__) . '/Video.default.html');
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

    /**
     * Check max width and return correct value
     *
     * @param mixed $value
     * @return string
     */
    protected function checkMaxWidth(mixed $value): string
    {
        $width = 'initial';

        if (
            !$value ||
            intval($value) <= 0
        ) {
            return $width;
        }

        return intval($value) . 'px';
    }
}
