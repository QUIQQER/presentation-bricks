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

    return {preparePoster, prepareOverlay};
});
