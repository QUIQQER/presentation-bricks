/**
 * ...
 *
 * @author www.pcsg.de (Michael Danielczok)
 * @module package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo
 */
define('package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo', [

    'qui/controls/Control'

], function (QUIControl) {
    "use strict";

    const preloadDistance = 300;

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
                    clearTimeout(this.$initialPlayTimer);
                    clearTimeout(this.$playTimer);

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

            if (!this.Video) {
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

                    if (!this.Video) {
                        return;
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

            this.watchViewport(preloadDistance, (nearby) => {
                if (!nearby || this.Video) {
                    return;
                }

                this.$stopWatching();
                this.Video = this.createVideoElement();

                if (!this.Video || !Number(this.getAttribute('playifinview'))) {
                    return;
                }

                // Preloading may start offscreen. Playback must wait for actual visibility.
                this.watchViewport(0, (visible) => {
                    if (!visible) {
                        this.Video.pause();
                    } else if (Number(this.getAttribute('autoplay')) === 1) {
                        this.playVideo();
                    }
                });
            });
        },

        watchViewport: function (margin, onChange) {
            const container = this.$Container;

            if (typeof IntersectionObserver === 'function') {
                const observer = new IntersectionObserver((entries) => {
                    if (!this.$eventsController.signal.aborted) {
                        onChange(entries[entries.length - 1].isIntersecting);
                    }
                }, {rootMargin: margin + 'px 0px'});

                this.$stopWatching = () => observer.disconnect();
                observer.observe(container);
                return;
            }

            const controller = new AbortController();
            let previous;
            const check = () => {
                const rect = container.getBoundingClientRect();
                const visible = rect.top <= window.innerHeight + margin && rect.bottom >= -margin;

                if (visible !== previous) {
                    previous = visible;
                    onChange(visible);
                }
            };

            this.$stopWatching = () => controller.abort();
            for (const event of ['scroll', 'resize', 'pageshow']) {
                window.addEventListener(event, check, {signal: controller.signal, passive: true});
            }
            check();
        },

        createVideoElement: function () {
            const container = this.$Container;
            const placeholderWrapper = container?.querySelector('[data-name="video-poster-wrapper"]');
            const placeholder = container?.querySelector('[data-name="video-poster"]');
            const src = this.getAttribute('inlinevideo');

            if (!container || !src) {
                return false;
            }

            const nearViewport = Number(this.getAttribute('loadnearviewport')) === 1;
            const autoplay = Number(this.getAttribute('autoplay')) === 1;
            const Video = document.createElement('video');
            const placeholderRect = placeholder?.getBoundingClientRect();
            const placeholderWidth = placeholder?.getAttribute('width') || Math.round(placeholderRect?.width || 0);
            const placeholderHeight = placeholder?.getAttribute('height') || Math.round(placeholderRect?.height || 0);

            Video.setAttribute('data-name', 'video-element');
            Video.preload = nearViewport && autoplay ? 'auto' : 'none';

            if (placeholderWidth) {
                Video.setAttribute('width', String(placeholderWidth));
            }

            if (placeholderHeight) {
                Video.setAttribute('height', String(placeholderHeight));
            }

            if (autoplay && !(nearViewport && Number(this.getAttribute('playifinview')))) {
                Video.setAttribute('autoplay', '');
                Video.autoplay = true;
            }

            if (parseInt(this.getAttribute('loop'), 10) === 1) {
                Video.setAttribute('loop', '');
                Video.loop = true;
            }

            if (parseInt(this.getAttribute('muted'), 10) === 1) {
                Video.setAttribute('muted', '');
                Video.muted = true;
                Video.defaultMuted = true;
            }

            if (parseInt(this.getAttribute('playsinline'), 10) === 1) {
                Video.setAttribute('playsinline', '');
                Video.setAttribute('webkit-playsinline', '');
            }

            const poster = this.getAttribute('poster');

            if (placeholder) {
                this.prepareVideoOverlay(Video, placeholder, poster);
            } else {
                placeholderWrapper?.remove();

                if (poster) {
                    Video.poster = poster;
                }
            }

            Video.src = src;
            container.appendChild(Video);

            return Video;
        },

        prepareVideoOverlay: function (Video, placeholder, poster) {
            // Keep the responsive image in the layout, including while lazy loading.
            if (poster) {
                const useFallback = () => {
                    placeholder.src = poster;
                    placeholder.removeAttribute('srcset');
                };

                if (placeholder.complete && !placeholder.naturalWidth) {
                    useFallback();
                } else {
                    placeholder.addEventListener('error', useFallback, {once: true});
                }
            }

            Video.classList.add('quiqqer-presentationBricks-backgroundVideo-overlay');

            const showFrame = () => {
                if (!Video.error && !Video.paused && Video.readyState >= Video.HAVE_CURRENT_DATA) {
                    Video.classList.add('has-frame');
                }
            };

            Video.addEventListener('playing', () => {
                if (Video.classList.contains('has-frame')) {
                    return;
                }

                if (Video.requestVideoFrameCallback) {
                    Video.requestVideoFrameCallback(showFrame);
                } else {
                    requestAnimationFrame(showFrame);
                }
            });

            Video.addEventListener('error', () => Video.classList.remove('has-frame'));
        },

        initDelayedVideoFeatures: function () {
            if (!this.Video) {
                return;
            }

            if (this.getAttribute('playifinview')) {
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

            let throttleTimer = false;

            /**
             * Check if element is in view
             * scrollOffset = 100px means:
             * "The element is in view if the top element border is away equal or more than 100px from bottom window edge
             * AND the bottom element border is away equal or less than 100px from top window edge."
             *
             * @param el
             * @param scrollOffset
             * @return {boolean}
             */
            const elementInView = (el, scrollOffset = 0) => {
                const elementTop    = el.getBoundingClientRect().top,
                      elementBottom = el.getBoundingClientRect().bottom,
                      windowHeight  = (window.innerHeight || document.documentElement.clientHeight);

                return (elementTop <= windowHeight - scrollOffset && elementBottom > scrollOffset);
            };

            /**
             * Play or pause video
             * @param offset
             */
            const handleVideoState = (offset = 100) => {
                if (elementInView(this.Video, offset)) {
                    this.playVideo();
                } else {
                    this.Video.pause();
                }
            };

            /**
             * Reduce the number of function calling
             *
             * @param callback
             * @param time
             */
            const throttle = (callback, time) => {
                //don't run the function while throttle timer is true
                if (throttleTimer) {
                    return;
                }

                //first set throttle timer to true so the function doesn't run
                throttleTimer = true;

                this.$playTimer = setTimeout(() => {
                    //call the callback function in the setTimeout and set the throttle timer to false after the indicated time has passed
                    callback();
                    throttleTimer = false;
                }, time);
            };

            window.addEventListener('scroll', () => {
                throttle(function () {
                    handleVideoState(100);
                }, 250);
            }, {signal: this.$eventsController.signal});

            // on load
            this.$initialPlayTimer = setTimeout(() => {
                handleVideoState(100);
            }, 250);
        }
    });
});
