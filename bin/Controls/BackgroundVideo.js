/**
 * ...
 *
 * @author www.pcsg.de (Michael Danielczok)
 * @module package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo
 */
define('package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo', [

    'qui/controls/Control',
    'package/quiqqer/presentation-bricks/bin/Controls/VideoUtils'

], function (QUIControl, VideoUtils) {
    "use strict";

    return new Class({

        Extends: QUIControl,
        Type   : 'package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo',

        Binds: [
            '$onImport',
            'openVideoInPopup',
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
            openinpopup        : true,
            playsinline        : 1,
            playifinview       : true,
            poster             : '',
            video              : ''
        },

        initialize: function (options) {
            this.parent(options);

            this.isOpen = false;
            this.Video = false;
            this.playIfInViewInitialized = false;
            this.$eventsController = new AbortController();

            this.addEvents({
                onImport: this.$onImport,
                onDestroy: () => {
                    this.$eventsController.abort();
                    this.$stopWatching?.();
                    clearTimeout(this.$loadTimer);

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
            // Older cached markup has no data-name on the container.
            this.$Container = Elm.querySelector('[data-name="video-container"]') ||
                Elm.querySelector('.quiqqer-presentationBricks-backgroundVideo-videoContainer');
            this.Video = this.$Container?.querySelector('[data-name="video-element"], video') ?? null;

            VideoUtils.preparePoster(this.$Container?.querySelector('[data-name="video-poster"]'), this.getAttribute('poster'));

            // For compatibility reasons, the CSS class 'openVideoInPopupBtn' is also checked here.
            const buttons = Elm.querySelectorAll('.openVideoInPopupBtn, [data-js="openVideoInPopup"], [data-name="open-video-popup"]');

            if (parseInt(this.getAttribute('openinpopup'), 10) === 1 && buttons.length > 0) {
                let i   = 0,
                    len = buttons.length;

                for (i; i < len; i++) {
                    buttons[i].addEventListener('click', this.openVideoInPopup, {signal: this.$eventsController.signal});
                }
            }

            if (Number(this.getAttribute('loadnearviewport')) === 1) {
                this.loadNearViewport();
                return;
            }

            if (parseInt(this.getAttribute('delayvideoload'), 10) === 1) {
                this.delayVideoLoad();
                return;
            }

            this.initDelayedVideoFeatures();
        },

        delayVideoLoad: function () {
            const startLoading = () => {
                this.$loadTimer = window.setTimeout(() => {
                    if (!this.Video) {
                        this.Video = this.createVideoElement();
                    }

                    this.initDelayedVideoFeatures();
                }, parseInt(this.getAttribute('delayvideoloaddelay'), 10) || 0);
            };

            if (document.readyState === 'complete') {
                startLoading();
                return;
            }

            window.addEventListener('load', startLoading, {once: true, signal: this.$eventsController.signal});
        },

        loadNearViewport: function () {
            if (!this.$Container || !this.getAttribute('inlinevideo') || this.Video || this.$stopWatching) {
                return;
            }

            this.$stopWatching = VideoUtils.loadNearViewport(this.$Container, () => {
                this.Video = this.createVideoElement();
                this.initDelayedVideoFeatures();
            });
        },

        createVideoElement: function () {
            return VideoUtils.createVideoElement(
                this.$Container, this.getAttributes(), 'quiqqer-presentationBricks-backgroundVideo-overlay'
            );
        },

        initDelayedVideoFeatures: function () {
            if (!this.Video) {
                return;
            }

            if (Number(this.getAttribute('playifinview'))) {
                this.initPlayIfInView();
            }
        },

        openVideoInPopup: function () {
            const self = this;

            if (this.isOpen) {
                return;
            }
            this.isOpen = true;


            require(['package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup'], function (VideoPopup) {
                if (self.$eventsController.signal.aborted) {
                    return;
                }

                var Popup = new VideoPopup({
                    video : self.getAttribute('video'),
                    poster: self.getAttribute('poster'),
                    events: {
                        onCloseVideo: function () {
                            self.isOpen = false;
                        }
                    }
                });

                Popup.openPopup();
            });
        },

        playVideo: function () {
            if (this.Video.paused && !this.Video.error) {
                this.Video.play().catch(() => {
                    // Autoplay may be blocked or interrupted by scrolling out of view.
                });
            }
        },

        /**
         * Init play if in view function
         */
        initPlayIfInView: function () {
            if (this.playIfInViewInitialized || !this.Video) {
                return;
            }

            this.playIfInViewInitialized = true;

            // Older cached markup may still enable native autoplay.
            this.Video.autoplay = false;

            // Preserve the 100px inset of the two original loading modes.
            const margin = Number(this.getAttribute('loadnearviewport')) === 1 ? 0 : -100;
            this.$stopWatching = VideoUtils.watchViewport(this.$Container, margin, visible => {
                if (!visible) {
                    this.Video.pause();
                } else if (Number(this.getAttribute('autoplay')) === 1) {
                    this.playVideo();
                }
            });
        }
    });
});
