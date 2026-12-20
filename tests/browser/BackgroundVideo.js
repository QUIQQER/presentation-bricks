/**
 * Run as a browser snippet on a QUIQQER page with BackgroundVideo.css loaded.
 * A canvas stream provides a real video frame without external media files.
 */
(async function () {
    const BackgroundVideo = await new Promise((resolve, reject) => {
        require(['package/quiqqer/presentation-bricks/bin/Controls/BackgroundVideo'], resolve, reject);
    });

    function check(condition, message) {
        if (!condition) {
            throw new Error(message);
        }
    }

    async function waitFor(condition, message) {
        const deadline = performance.now() + 5000;
        while (!condition()) {
            check(performance.now() < deadline, message);
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
    }

    // Let layout and the visibility observers process each position before checking it.
    async function moveTo(element, top) {
        element.style.top = top;
        window.dispatchEvent(new Event('scroll'));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    const root = document.createElement('div');
    root.className = 'quiqqer-presentationBricks-backgroundVideo';
    root.style.width = '320px';
    root.innerHTML = '<div class="quiqqer-presentationBricks-backgroundVideo-videoContainer" data-name="video-container">' +
        '<div data-name="video-poster-wrapper"><picture>' +
        '<img data-name="video-poster" class="quiqqer-presentationBricks-backgroundVideo-poster" ' +
        'width="320" height="180" alt=""></picture></div></div>' +
        '<div class="quiqqer-presentationBricks-backgroundVideo-content" style="min-height:400px"></div>';
    const image = root.querySelector('[data-name="video-poster"]');
    image.src = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="red"/></svg>'
    );
    const control = new BackgroundVideo({
        delayvideoload: 1,
        delayvideoloaddelay: 0,
        autoplay: 0,
        playifinview: 0,
        inlinevideo: 'data:video/mp4,invalid',
        poster: image.src + '#original'
    });
    document.body.prepend(root);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream();
    let timer;

    try {
        await image.decode();
        context.fillStyle = 'blue';
        timer = setInterval(() => context.fillRect(0, 0, canvas.width, canvas.height), 40);

        for (const autoplay of [0, 1]) {
            const section = root.cloneNode(true);
            section.style.position = 'fixed';
            section.style.top = 'calc(100vh + 500px)';
            document.body.append(section);
            const nearby = new BackgroundVideo({
                loadnearviewport: 1,
                autoplay,
                playifinview: 1,
                inlinevideo: 'data:video/mp4,invalid'
            });

            try {
                nearby.imports(section);
                await moveTo(section, 'calc(100vh + 400px)');
                check(!section.querySelector('video'), 'Distant video has a source before approaching');

                await moveTo(section, 'calc(100vh + 200px)');
                await waitFor(() => nearby.Video, 'Preloading did not start near the viewport');
                const player = nearby.Video;
                check(!player.autoplay && player.paused, 'Native autoplay enabled during preloading');
                player.srcObject = stream;
                await moveTo(section, '0px');
                if (autoplay) {
                    await waitFor(() => !player.paused && getComputedStyle(player).opacity === '1',
                        'Visible video did not display a frame');
                } else {
                    check(player.paused, 'Visibility overrode disabled autoplay');
                }

                await moveTo(section, 'calc(100vh + 500px)');
                await waitFor(() => player.paused, 'Offscreen video did not pause');
                await moveTo(section, '0px');
                if (autoplay) {
                    await waitFor(() => !player.paused, 'Video did not resume');
                } else {
                    check(player.paused, 'Re-entry overrode disabled autoplay');
                }
                check(nearby.Video === player && section.querySelectorAll('video').length === 1,
                    'Re-entry reinitialized the video');
            } finally {
                nearby.destroy();
            }
        }

        const height = root.clientHeight;
        control.imports(root);
        await waitFor(() => control.Video, 'Delayed video was not created');
        const video = control.Video;
        check(!video.poster, 'The video requested a separate poster');
        check(image.isConnected && image.clientHeight === height, 'Preview does not cover the content');
        check(getComputedStyle(video).opacity === '0', 'Video covers the preview before playback');

        video.srcObject = stream;
        await video.play();
        await waitFor(() => getComputedStyle(video).opacity === '1', 'Video did not appear during playback');
        check(video.clientHeight === height && root.clientHeight === height, 'Playback changed the layout');

        video.preload = 'auto';
        video.srcObject = null;
        video.load();
        await waitFor(() => video.error && getComputedStyle(video).opacity === '0', 'Error did not reveal the preview');
        check(image.isConnected && image.clientHeight === height, 'Preview disappeared after the video failed');

        image.srcset = 'data:image/png,invalid 1x';
        await waitFor(() => image.currentSrc === control.getAttribute('poster'), 'Broken image did not fall back');
        await image.decode();
    } finally {
        clearInterval(timer);
        stream.getTracks().forEach(track => track.stop());
        control.destroy();
        root.remove();
    }
})();
