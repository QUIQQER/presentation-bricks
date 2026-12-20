define('package/quiqqer/presentation-bricks/bin/Controls/VideoUtils', [
    'Locale',
    'css!package/quiqqer/presentation-bricks/bin/Controls/VideoPlayback.css'
], function (QUILocale) {
    "use strict";

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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
        Video.preload = nearViewport && autoplay && !reducedMotion.matches ? 'auto' : 'none';

        if (placeholderWidth) {
            Video.setAttribute('width', String(placeholderWidth));
        }

        if (placeholderHeight) {
            Video.setAttribute('height', String(placeholderHeight));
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

    function syncPlaybackButton(video, button, signal, preview = false) {
        const icon = button.querySelector('[aria-hidden="true"]');
        const prefix = preview ? 'control.video.preview.' : 'control.video.';
        const update = () => {
            const action = video.paused || video.ended ? 'play' : 'pause';
            const label = QUILocale.get('quiqqer/presentation-bricks', prefix + action);
            button.setAttribute('aria-label', label);
            button.title = label;
            if (icon) {
                const suffix = button.dataset.name === 'start-video' ? '-circle' : '';
                icon.classList.toggle('fa-play' + suffix, action === 'play');
                icon.classList.toggle('fa-pause' + suffix, action === 'pause');
            }
        };
        for (const event of ['play', 'pause', 'ended', 'error']) {
            video.addEventListener(event, update, {signal});
        }
        update();
    }

    function addPlaybackButton(video, play, signal, preview) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-dark btn-icon btn-rounded quiqqer-presentationBricks-video-playback';
        button.dataset.name = 'toggle-playback';
        const icon = document.createElement('span');
        icon.className = 'fa';
        icon.setAttribute('aria-hidden', 'true');
        button.append(icon);
        syncPlaybackButton(video, button, signal, preview);
        button.hidden = !!video.error;
        video.addEventListener('error', () => button.hidden = true, {signal});
        button.addEventListener('click', () => {
            if (video.paused) {
                play();
            } else {
                video.pause();
            }
        }, {signal});
        signal.addEventListener('abort', () => button.remove(), {once: true});
        video.after(button);
    }

    function setupPlayback(video, {autoplay, manualStart = false, play, signal, buttonMode, inlineButton, preview}) {
        // Never start before checking the motion preference, even with cached markup.
        video.autoplay = false;
        let resume = autoplay && !manualStart && !reducedMotion.matches;
        if (inlineButton) {
            syncPlaybackButton(video, inlineButton, signal);
        } else if (buttonMode === 'always' || (buttonMode !== 'hidden' && autoplay)) {
            addPlaybackButton(video, () => {
                resume = false;
                play(true);
            }, signal, preview);
        }
        if (autoplay) {
            reducedMotion.addEventListener('change', event => {
                if (event.matches) {
                    resume = false;
                    video.pause();
                }
            }, {signal});
        }
        if (reducedMotion.matches) {
            video.pause();
        }

        return visible => {
            if (signal.aborted) {
                return;
            }
            if (!visible) {
                // Only resume playback interrupted by scrolling or a popup.
                if (!video.paused && !video.ended) {
                    resume = autoplay && !reducedMotion.matches;
                    video.pause();
                }
            } else if (resume && !video.ended) {
                resume = false;
                play(false);
            }
        };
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

    return {preparePoster, createVideoElement, setupPlayback, watchViewport, loadNearViewport};
});
