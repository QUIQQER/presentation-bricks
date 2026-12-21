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
            playbackbutton     : 'auto',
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
            const buttons = Elm.querySelectorAll(
                '.openVideoInPopupBtn, [data-js="openVideoInPopup"], [data-js="openVideoInPopupBtn"], [data-name="open-video-popup"]'
            );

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

            this.$setVisible = VideoUtils.setupPlayback(this.Video, {
                autoplay: Number(this.getAttribute('autoplay')) === 1,
                buttonMode: this.getAttribute('playbackbutton'),
                preview: Number(this.getAttribute('openinpopup')) === 1,
                play: fromButton => this.playVideo(fromButton),
                signal: this.$eventsController.signal
            });
            if (Number(this.getAttribute('playifinview'))) {
                this.initPlayIfInView();
            } else {
                this.$inView = true;
                this.$setVisible(!this.isOpen);
            }
        },

        openVideoInPopup: function () {
            if (this.isOpen) {
                return;
            }
            this.isOpen = true;
            this.$setVisible?.(false);

            const onClose = () => {
                this.isOpen = false;
                this.$setVisible?.(this.$inView);
            };

            require(['package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup'], VideoPopup => {
                if (this.$eventsController.signal.aborted) {
                    return;
                }

                const Popup = new VideoPopup({
                    video : this.getAttribute('video'),
                    poster: this.getAttribute('poster'),
                    events: {onCloseVideo: onClose}
                });

                Popup.openPopup();
            }, onClose);
        },

        playVideo: function (manual = false) {
            if (manual && Number(this.getAttribute('playifinview'))) {
                this.initPlayIfInView(true);
            }
            if (this.Video.paused && !this.Video.error) {
                this.Video.play().catch(() => {
                    // Autoplay may be blocked or interrupted by scrolling out of view.
                });
            }
        },

        /**
         * Init play if in view function
         */
        initPlayIfInView: function (manual = false) {
            if ((!manual && this.playIfInViewInitialized) || !this.Video) {
                return;
            }

            this.playIfInViewInitialized = true;
            this.$stopWatching?.();

            // An explicit start must work even inside the original 100px inset.
            const margin = manual || Number(this.getAttribute('loadnearviewport')) === 1 ? 0 : -100;
            this.$stopWatching = VideoUtils.watchViewport(this.$Container, margin, visible => {
                this.$inView = visible;
                this.$setVisible(visible && !this.isOpen);
            });
        }
    });
});
