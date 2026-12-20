/**
 * ...
 *
 * @author www.pcsg.de (Michael Danielczok)
 * @module package/quiqqer/presentation-bricks/bin/Controls/Video
 */
define('package/quiqqer/presentation-bricks/bin/Controls/Video', [

    'qui/controls/Control',
    'package/quiqqer/presentation-bricks/bin/Controls/VideoUtils'

], function (QUIControl, VideoUtils) {
    "use strict";

    return new Class({

        Extends: QUIControl,
        Type   : 'package/quiqqer/presentation-bricks/bin/Controls/Video',

        Binds: [
            '$onImport',
            'openVideoInPopup',
            '$handleVideoButtonClick',
            'onWindowOpen'
        ],

        options: {
            autoplay           : 1,
            delayvideoload     : 0,
            delayvideoloaddelay: 250,
            inlinevideo        : '',
            loadnearviewport   : 0,
            loop               : 1,
            muted              : 1,
            openinpopup        : 0,
            playsinline        : 1,
            playifinview       : true,
            poster             : '',
            video              : ''
        },

        initialize: function (options) {
            this.parent(options);

            this.isOpen = false;
            this.Video = false;
            this.$inView = false;
            this.$eventsController = new AbortController();

            this.addEvents({
                onImport: this.$onImport,
                onDestroy: () => {
                    this.$stopLoading?.();
                    this.$stopWatching?.();
                    clearTimeout(this.$loadTimer);
                    this.$eventsController.abort();
                    if (this.Video) {
                        this.Video.pause();
                    }
                }
            });
        },

        /**
         * event : on import
         */
        $onImport: function () {
            const Elm = this.getElm();

            this.$Container = Elm.querySelector('[data-name="video-container"]') ||
                Elm.querySelector('.quiqqer-presentationBricks-video-videoContainer');
            if (!this.$Container) {
                return;
            }

            this.Video = this.$Container.querySelector('[data-name="video-element"], video');
            VideoUtils.preparePoster(this.$Container.querySelector('[data-name="video-poster"]'), this.getAttribute('poster'));

            this.$startButton = this.$Container.querySelector('[data-name="start-video-wrapper"]') ||
                this.$Container.querySelector('[data-name="start-video"]');
            this.$startButton?.addEventListener('click', this.$handleVideoButtonClick, {
                signal: this.$eventsController.signal
            });

            this.$autoStart = Number(this.getAttribute('autoplay')) === 1;
            if (Number(this.getAttribute('loadnearviewport')) === 1 && !this.Video) {
                this.$stopLoading = VideoUtils.loadNearViewport(this.$Container, () => this.ensureVideo());
                return;
            }

            if (parseInt(this.getAttribute('delayvideoload'), 10) === 1) {
                this.delayVideoLoad();
                return;
            }

            this.initDelayedVideoFeatures();
        },

        /**
         * Handle button click
         */
        $handleVideoButtonClick: function (event) {
            event.stopPropagation();

            if (Number(this.getAttribute('openinpopup')) === 1) {
                this.openVideoInPopup();
                return;
            }

            // A click can precede both the load timer and the first observer entry.
            this.$autoStart = false;
            this.ensureVideo();
            if (this.Video) {
                this.playVideo(true);
            }
        },

        delayVideoLoad: function () {
            const startLoading = () => {
                this.$loadTimer = window.setTimeout(() => {
                    this.ensureVideo();
                }, parseInt(this.getAttribute('delayvideoloaddelay'), 10) || 0);
            };

            if (document.readyState === 'complete') {
                startLoading();
                return;
            }

            window.addEventListener('load', startLoading, {once: true, signal: this.$eventsController.signal});
        },

        ensureVideo: function () {
            if (this.Video || this.$eventsController.signal.aborted) {
                return;
            }

            if (this.isOpen) {
                this.$loadAfterPopup = true;
                return;
            }

            this.$stopLoading?.();
            clearTimeout(this.$loadTimer);
            this.Video = this.createVideoElement();
            this.initDelayedVideoFeatures();
        },

        createVideoElement: function () {
            return VideoUtils.createVideoElement(
                this.$Container, this.getAttributes(), 'quiqqer-presentationBricks-video-overlay'
            );
        },

        initDelayedVideoFeatures: function () {
            if (!this.Video) {
                return;
            }

            // Coordinate autoplay with visibility, the popup and rejected play requests.
            this.Video.autoplay = false;
            this.Video.addEventListener('error', () => {
                this.Video.controls = false;
            }, {signal: this.$eventsController.signal});

            if (!this.$autoStart && !this.$startButton) {
                this.showControls(true);
            }

            if (Number(this.getAttribute('playifinview'))) {
                this.watchPlayback();
            } else {
                this.$inView = true;
                this.updatePlayback();
            }
        },

        watchPlayback: function (manual = false) {
            this.$stopWatching?.();
            // The original modes use a 100px inset. An explicit start works even at the edge.
            const margin = manual || this.Video.controls || Number(this.getAttribute('loadnearviewport')) ? 0 : -100;
            this.$stopWatching = VideoUtils.watchViewport(this.$Container, margin, visible => {
                this.$inView = visible;
                this.updatePlayback();
            });
        },

        updatePlayback: function () {
            if (!this.Video || this.$eventsController.signal.aborted) {
                return;
            }

            if (this.isOpen || !this.$inView) {
                // A video already paused by the user or ended must stay paused on return.
                if (!this.Video.paused && !this.Video.ended) {
                    this.$autoStart = Number(this.getAttribute('autoplay')) === 1;
                    this.Video.pause();
                }
                return;
            }

            if (this.$autoStart && !this.Video.ended) {
                this.playVideo(false);
            }
        },

        playVideo: function (manual) {
            this.$autoStart = false;
            if (manual && Number(this.getAttribute('playifinview'))) {
                this.watchPlayback(true);
            }

            this.Video.play().then(() => {
                if (manual && !this.$eventsController.signal.aborted) {
                    this.showControls(false);
                    this.$startButton?.remove();
                    this.$startButton = null;
                }
            }).catch(error => {
                if (this.$eventsController.signal.aborted) {
                    return;
                }

                // Preserve the start button for another attempt or offer native controls.
                if (!this.$startButton && !this.Video.error && error.name !== 'AbortError') {
                    this.showControls(true);
                    if (Number(this.getAttribute('playifinview'))) {
                        this.watchPlayback();
                    }
                }
            });
        },

        showControls: function (usePreview) {
            this.Video.controls = true;
            this.Video.style.filter = 'none';

            // Native controls paint an opaque surface before the first frame.
            // Reuse the image selected by the browser instead of loading the original.
            const image = this.$Container.querySelector('[data-name="video-poster"]');
            if (usePreview && image) {
                const setPoster = () => {
                    if (image.currentSrc && this.Video.paused) {
                        this.Video.poster = image.currentSrc;
                    }
                };
                if (image.naturalWidth) {
                    setPoster();
                } else {
                    image.addEventListener('load', setPoster, {once: true, signal: this.$eventsController.signal});
                }
            }
        },

        openVideoInPopup: function () {
            if (this.isOpen) {
                return;
            }

            this.isOpen = true;
            this.updatePlayback();

            const onClose = () => {
                this.isOpen = false;
                if (this.$loadAfterPopup) {
                    this.$loadAfterPopup = false;
                    this.ensureVideo();
                    return;
                }
                this.updatePlayback();
            };

            require(['package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup'], VideoPopup => {
                if (this.$eventsController.signal.aborted) {
                    return;
                }

                const popup = new VideoPopup({
                    video: this.getAttribute('video'),
                    poster: this.getAttribute('poster'),
                    events: {onCloseVideo: onClose}
                });
                popup.openPopup();
            }, onClose);
        }
    });
});
