/**
 * Run on a QUIQQER page with BackgroundVideo.css, with and without reduced motion.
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
        if (typeof IntersectionObserver !== 'function') {
            window.dispatchEvent(new Event('scroll'));
        }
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
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream();
    let timer;

    try {
        await image.decode();
        context.fillStyle = 'blue';
        timer = setInterval(() => context.fillRect(0, 0, canvas.width, canvas.height), 40);

        async function checkPlayback(mode, autoplay) {
            const section = root.cloneNode(true);
            section.style.position = 'fixed';
            section.style.top = 'calc(100vh + 500px)';
            if (mode === 'immediate') {
                const video = document.createElement('video');
                video.muted = true;
                video.playsInline = true;
                section.querySelector('[data-name="video-poster-wrapper"]').replaceWith(video);
            }
            document.body.append(section);
            const instance = new BackgroundVideo({
                loadnearviewport: Number(mode === 'nearViewport'),
                delayvideoload: Number(mode === 'afterWindowLoad'),
                delayvideoloaddelay: 0,
                autoplay,
                playifinview: 1,
                inlinevideo: 'data:video/mp4,invalid'
            });

            try {
                instance.imports(section);
                await moveTo(section, 'calc(100vh + 400px)');
                if (mode === 'nearViewport') {
                    check(!section.querySelector('video'), 'Distant video has a source before approaching');
                    await moveTo(section, 'calc(100vh + 200px)');
                }

                await waitFor(() => instance.Video, 'Video was not created');
                const player = instance.Video;
                check(!player.autoplay && player.paused, 'Native autoplay enabled offscreen');
                player.srcObject = stream;
                await moveTo(section, 'calc(100vh - 50px)');
                if (mode !== 'nearViewport' || !autoplay || reducedMotion) {
                    check(player.paused, 'Playback started too early');
                } else {
                    await waitFor(() => !player.paused, 'Playback did not start on entering the viewport');
                }
                await moveTo(section, '0px');
                if (autoplay) {
                    if (reducedMotion) {
                        check(player.paused, 'Autoplay ignored reduced motion');
                        section.querySelector('[data-name="toggle-playback"]').click();
                    }
                    await waitFor(() => !player.paused && player.readyState >= player.HAVE_CURRENT_DATA &&
                        getComputedStyle(player).opacity === '1',
                        'Visible video did not display a frame');
                } else {
                    check(player.paused, 'Visibility overrode disabled autoplay');
                    await player.play();
                }

                await moveTo(section, 'calc(100vh + 500px)');
                await waitFor(() => player.paused, 'Offscreen video did not pause');
                await moveTo(section, '0px');
                if (autoplay && !reducedMotion) {
                    await waitFor(() => !player.paused, 'Video did not resume');
                    const toggle = section.querySelector('[data-name="toggle-playback"]');
                    toggle.click();
                    await waitFor(() => player.paused, 'Pause button did not stop the background');
                    await moveTo(section, 'calc(100vh + 500px)');
                    await moveTo(section, '0px');
                    check(player.paused, 'Re-entry overrode a manual pause');
                    await moveTo(section, (72 - section.offsetHeight) + 'px');
                    toggle.click();
                    await waitFor(() => !player.paused, 'Play button did not resume the background');
                    await moveTo(section, '-500px');
                    await waitFor(() => player.paused, 'Background started at the edge kept playing offscreen');
                } else {
                    check(player.paused, 'Re-entry overrode reduced motion or disabled autoplay');
                }
                check(instance.Video === player && section.querySelectorAll('video').length === 1,
                    'Re-entry reinitialized the video');
            } catch (error) {
                throw new Error(mode + ' (autoplay=' + autoplay + '): ' + error.message);
            } finally {
                instance.destroy();
                section.remove();
            }
        }

        for (const mode of ['immediate', 'afterWindowLoad', 'nearViewport']) {
            await checkPlayback(mode, 0);
            await checkPlayback(mode, 1);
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
