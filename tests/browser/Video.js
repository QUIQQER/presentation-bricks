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
            await waitFor(() => getComputedStyle(player).opacity === '1' && !player.paused, 'No video frame');
            check(player.controls && section.clientHeight === height, 'Controls missing or layout changed');

            player.srcObject = null;
            player.load();
            player.play().catch(() => {});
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

    try {
        await checkPoster();
        await checkLoading(true);
        await checkLoading(false);
    } finally {
        clearInterval(timer);
        stream.getTracks().forEach(track => track.stop());
    }
})();
