define('package/quiqqer/presentation-bricks/bin/Controls/VideoUtils', [], function () {
    "use strict";

    function preparePoster(image, poster) {
        if (!image || !poster) {
            return;
        }

        const useFallback = () => {
            image.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
            image.removeAttribute('srcset');
            image.src = poster;
        };

        if (image.complete && !image.naturalWidth) {
            useFallback();
        } else {
            image.addEventListener('error', useFallback, {once: true});
        }
    }

    // Keep the responsive preview in the layout until a frame is available.
    function prepareOverlay(Video, className) {
        Video.classList.add(className);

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
    }

    function createVideoElement(container, options, overlayClass) {
        const placeholderWrapper = container?.querySelector('[data-name="video-poster-wrapper"]');
        const placeholder = container?.querySelector('[data-name="video-poster"]');
        const src = options.inlinevideo;

        if (!container || !src) {
            return false;
        }

        const nearViewport = Number(options.loadnearviewport) === 1;
        const autoplay = Number(options.autoplay) === 1;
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

        if (autoplay && !Number(options.playifinview)) {
            Video.setAttribute('autoplay', '');
            Video.autoplay = true;
        }

        if (parseInt(options.loop, 10) === 1) {
            Video.setAttribute('loop', '');
            Video.loop = true;
        }

        if (parseInt(options.muted, 10) === 1) {
            Video.setAttribute('muted', '');
            Video.muted = true;
            Video.defaultMuted = true;
        }

        if (parseInt(options.playsinline, 10) === 1) {
            Video.setAttribute('playsinline', '');
            Video.setAttribute('webkit-playsinline', '');
        }

        const poster = options.poster;

        if (placeholder) {
            prepareOverlay(Video, overlayClass);
        } else {
            placeholderWrapper?.remove();

            if (poster) {
                Video.poster = poster;
            }
        }

        Video.src = src;
        container.appendChild(Video);

        return Video;
    }

    // Always report the initial state asynchronously, including in the fallback.
    function watchViewport(container, margin, onChange) {
        const controller = new AbortController();
        const signal = controller.signal;

        if (typeof IntersectionObserver === 'function') {
            const observer = new IntersectionObserver(entries => {
                if (!signal.aborted) {
                    onChange(entries[entries.length - 1].isIntersecting);
                }
            }, {rootMargin: margin + 'px 0px'});

            observer.observe(container);
            signal.addEventListener('abort', () => observer.disconnect(), {once: true});
        } else {
            let previous;
            const check = () => {
                if (signal.aborted) {
                    return;
                }

                const rect = container.getBoundingClientRect();
                const visible = rect.top <= window.innerHeight + margin && rect.bottom >= -margin;
                if (visible !== previous) {
                    previous = visible;
                    onChange(visible);
                }
            };

            for (const event of ['scroll', 'resize', 'pageshow']) {
                window.addEventListener(event, check, {signal, passive: true});
            }
            queueMicrotask(check);
        }

        return () => controller.abort();
    }

    function loadNearViewport(container, load) {
        const stop = watchViewport(container, 300, nearby => {
            if (nearby) {
                stop();
                load();
            }
        });

        return stop;
    }

    return {preparePoster, createVideoElement, watchViewport, loadNearViewport};
});
