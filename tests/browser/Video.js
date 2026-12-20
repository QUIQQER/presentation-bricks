/**
 * Run on a QUIQQER page with Video.css. Use a real stream without external media.
 */
(async function () {
    const Video = await new Promise((resolve, reject) => {
        require(['package/quiqqer/presentation-bricks/bin/Controls/Video'], resolve, reject);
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

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream();
    const timer = setInterval(() => context.fillRect(0, 0, canvas.width, canvas.height), 40);

    function createSection() {
        const section = document.createElement('div');
        section.className = 'quiqqer-presentationBricks-video';
        section.style.cssText = 'position:fixed;top:0;left:0;width:320px';
        section.innerHTML = '<div class="quiqqer-presentationBricks-video-videoContainer" data-name="video-container">' +
            '<div data-name="start-video-wrapper"><button data-name="start-video">Play</button></div>' +
            '<div data-name="video-poster-wrapper"><picture>' +
            '<img data-name="video-poster" class="quiqqer-presentationBricks-video-poster" ' +
            'width="320" height="240" alt=""></picture></div></div>';
        section.querySelector('img').src = canvas.toDataURL();
        document.body.append(section);
        return section;
    }

    async function checkPoster() {
        const section = createSection();
        const image = section.querySelector('img');
        const control = new Video({
            delayvideoload: 1,
            delayvideoloaddelay: 0,
            autoplay: 0,
            playifinview: 0,
            inlinevideo: 'data:video/mp4,invalid',
            poster: image.src + '#original'
        });

        try {
            await image.decode();
            const height = section.clientHeight;
            control.imports(section);
            await waitFor(() => control.Video, 'Delayed player missing');
            const player = control.Video;
            check(!player.poster && image.isConnected, 'Responsive preview replaced by original poster');
            check(getComputedStyle(player).opacity === '0', 'Preview covered before playback');
            player.srcObject = stream;
            section.querySelector('button').click();
            await waitFor(() => player.classList.contains('has-frame') &&
                getComputedStyle(player).opacity === '1' && !player.paused, 'No video frame');
            check(player.controls && section.clientHeight === height, 'Controls missing or layout changed');

            player.preload = 'auto';
            player.srcObject = null;
            player.load();
            await waitFor(() => player.error && getComputedStyle(player).opacity === '0', 'Missing error preview');
            image.srcset = 'data:image/png,invalid 1x';
            await waitFor(() => image.currentSrc === control.getAttribute('poster'), 'Missing poster fallback');
            await image.decode();
        } finally {
            control.destroy();
        }
    }

    async function moveTo(section, top) {
        section.style.top = top;
        if (typeof IntersectionObserver !== 'function') {
            window.dispatchEvent(new Event('scroll'));
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    async function checkLoading(withPoster) {
        const section = createSection();
        if (!withPoster) {
            section.querySelector('picture').remove();
        }
        const control = new Video({
            loadnearviewport: 1,
            autoplay: 0,
            playifinview: 0,
            inlinevideo: 'data:video/mp4,invalid'
        });

        try {
            section.style.top = 'calc(100vh + 500px)';
            control.imports(section);
            await moveTo(section, 'calc(100vh + 400px)');
            check(!section.querySelector('video'), 'Distant player was created too early');
            await moveTo(section, 'calc(100vh + 200px)');
            await waitFor(() => control.Video, 'Player missing within preload distance');
            const player = control.Video;
            check(player.paused, 'Preloading started playback');
            await moveTo(section, 'calc(100vh + 500px)');
            await moveTo(section, '0px');
            check(control.Video === player && section.querySelectorAll('video').length === 1,
                'Re-entry duplicated the player');
        } finally {
            control.destroy();
        }
    }

    async function checkPlayback(mode, autoplay) {
        const section = createSection();
        const control = new Video({
            autoplay,
            playifinview: 1,
            loadnearviewport: Number(mode === 'nearViewport'),
            delayvideoload: Number(mode === 'afterWindowLoad'),
            delayvideoloaddelay: 0,
            inlinevideo: 'data:video/mp4,invalid'
        });

        if (mode === 'immediate') {
            const video = document.createElement('video');
            video.muted = true;
            section.querySelector('[data-name="video-poster-wrapper"]').replaceWith(video);
        }

        try {
            section.style.top = 'calc(100vh + 200px)';
            control.imports(section);
            await waitFor(() => control.Video, 'Player missing');
            const player = control.Video;
            check(player.paused && !player.autoplay, 'Native autoplay bypassed visibility');
            player.srcObject = stream;
            await moveTo(section, 'calc(100vh - 50px)');
            if (mode !== 'nearViewport') {
                check(player.paused, 'Playback ignored the original inset');
            }
            await moveTo(section, '0px');
            if (!autoplay) {
                check(player.paused, 'Disabled autoplay started playback');
                section.querySelector('button').click();
                await waitFor(() => player.controls, 'Manual start failed');
            }
            await waitFor(() => !player.paused && player.readyState >= player.HAVE_CURRENT_DATA,
                'Visible video did not start');
            await moveTo(section, 'calc(100vh + 400px)');
            await waitFor(() => player.paused, 'Leaving the viewport did not pause playback');
            await moveTo(section, '0px');
            if (autoplay) {
                await waitFor(() => !player.paused, 'Automatically paused video did not resume');
                section.querySelector('button').click();
                await waitFor(() => player.controls, 'Manual controls missing');
                player.pause();
                await moveTo(section, 'calc(100vh + 400px)');
                await moveTo(section, '0px');
            }
            check(player.paused, 'Manual pause or disabled autoplay was ignored on re-entry');
        } catch (error) {
            throw new Error(mode + ' autoplay=' + autoplay + ' ' + error.message);
        } finally {
            control.destroy();
        }
    }

    async function checkEarlyStart(nearViewport) {
        const section = createSection();
        const control = new Video({
            autoplay: 0,
            delayvideoload: Number(!nearViewport),
            delayvideoloaddelay: 0,
            loadnearviewport: Number(nearViewport),
            inlinevideo: 'data:video/mp4,invalid'
        });
        const create = control.createVideoElement.bind(control);
        control.createVideoElement = () => {
            const player = create();
            player.srcObject = stream;
            return player;
        };

        try {
            section.style.top = 'calc(100vh - 50px)';
            control.imports(section);
            section.querySelector('button').click();
            const player = section.querySelector('video');
            check(player, 'Click did not create the player synchronously');
            await waitFor(() => player.controls && !player.paused, 'Early click ignored at viewport edge');
            await moveTo(section, '0px');
            check(control.Video === player && section.querySelectorAll('video').length === 1,
                'Pending load duplicated the manually started video');
        } finally {
            control.destroy();
        }
    }

    async function checkDestroy() {
        const section = createSection();
        const control = new Video({loadnearviewport: 1, inlinevideo: 'data:video/mp4,invalid'});
        control.imports(section);
        control.destroy();
        await moveTo(section, '0px');
        check(!control.Video, 'A pending observer created a player after destruction');
    }

    async function checkBlockedStart(withButton) {
        const section = createSection();
        const player = document.createElement('video');
        player.srcObject = stream;
        player.muted = true;
        section.querySelector('[data-name="video-poster-wrapper"]').replaceWith(player);
        if (!withButton) {
            section.querySelector('[data-name="start-video-wrapper"]').remove();
        }
        const control = new Video({autoplay: Number(!withButton), playifinview: 0});
        player.play = () => Promise.reject(new DOMException('Playback blocked', 'NotAllowedError'));

        try {
            control.imports(section);
            if (withButton) {
                section.querySelector('button').click();
            }
            await moveTo(section, '0px');
            delete player.play;
            if (withButton) {
                check(section.querySelector('button'), 'Blocked start removed the retry button');
                section.querySelector('button').click();
            } else {
                check(player.controls && getComputedStyle(player).opacity === '1', 'No native fallback');
                await player.play();
            }
            await waitFor(() => !player.paused && player.controls, 'Playback retry failed');
        } finally {
            control.destroy();
        }
    }

    try {
        await checkPoster();
        await checkLoading(true);
        await checkLoading(false);
        for (const mode of ['immediate', 'afterWindowLoad', 'nearViewport']) {
            await checkPlayback(mode, 0);
            await checkPlayback(mode, 1);
        }
        await checkBlockedStart(true);
        await checkBlockedStart(false);
        await checkEarlyStart(true);
        await checkEarlyStart(false);
        await checkDestroy();
    } finally {
        clearInterval(timer);
        stream.getTracks().forEach(track => track.stop());
    }
})();
