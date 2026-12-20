/**
 * Run on a QUIQQER page with Video.css, with and without reduced motion.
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
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream();
    const timer = setInterval(() => context.fillRect(0, 0, canvas.width, canvas.height), 40);

    function createSection() {
        const section = document.createElement('div');
        section.className = 'quiqqer-presentationBricks-video';
        section.style.cssText = 'position:fixed;top:0;left:0;width:320px';
        section.innerHTML = '<div class="quiqqer-presentationBricks-video-videoContainer" data-name="video-container">' +
            '<div class="quiqqer-presentationBricks-video-buttonWrapper" data-name="start-video-wrapper">' +
            '<button type="button" data-name="start-video">' +
            '<span class="fa fa-play-circle" aria-hidden="true"></span></button></div>' +
            '<div data-name="video-poster-wrapper"><picture>' +
            '<img data-name="video-poster" class="quiqqer-presentationBricks-video-poster" ' +
            'width="320" height="240" alt=""></picture></div></div>';
        section.querySelector('img').src = canvas.toDataURL();
        document.body.append(section);
        return section;
    }

    async function checkTextLayout() {
        const section = createSection();
        const poster = section.querySelector('img');
        const text = document.createElement('div');
        text.className = 'quiqqer-presentationBricks-video-content';
        text.innerHTML = '<h2 class="control-header">Film</h2>';
        const title = text.firstElementChild;
        const sideBySide = 'quiqqer-presentationBricks-video--sideBySide';
        section.classList.add('quiqqer-presentationBricks-video--withText', sideBySide);
        section.style.setProperty('--_q-controlConf-videoGap', '16px');
        section.append(text);

        try {
            await poster.decode();
            const rect = element => element.getBoundingClientRect();
            check(Math.abs(rect(title).top - rect(poster).bottom - 16) < 1,
                'Narrow player did not stack or added space below its poster');

            section.style.width = '768px';
            check(Math.abs(rect(title).left - rect(poster).right - 16) < 1,
                'Text did not move to the right of the video');
            section.prepend(text);
            check(Math.abs(rect(poster).left - rect(title).right - 16) < 1,
                'Left text overlaps the video or has an incorrect gap');

            section.classList.remove(sideBySide);
            section.style.width = '1000px';
            section.style.setProperty('--qui-video-maxContentWidth', '800px');
            section.style.setProperty('--qui-video-maxVideoWidth', '800px');
            check(rect(poster).width === 800 && rect(title).width === 800 && rect(poster).left === rect(title).left,
                'Stacked content or video lost its width constraint');
            check(Math.abs(rect(poster).top - rect(title).bottom - 16) < 1,
                'Template title margin increased the selected gap');
        } finally {
            section.remove();
        }
    }

    async function checkJoinedTextBackground() {
        const section = createSection();
        const player = section.firstElementChild;
        const text = document.createElement('div');
        text.className = 'quiqqer-presentationBricks-video-content';
        text.innerHTML = '<div class="control-content">Film</div>';
        section.prepend(text);
        const base = 'quiqqer-presentationBricks-video--';
        section.classList.add(base + 'withText', base + 'sideBySide', base + 'rounded',
            base + 'textBackground', base + 'joined');
        section.style.setProperty('--_q-controlConf-videoGap', '0px');
        section.style.setProperty('--qui-radius-section', '14px');
        section.style.setProperty('--qui-video-maxContentWidth', '310px');
        section.style.setProperty('--qui-video-maxVideoWidth', '400px');

        try {
            await section.querySelector('img').decode();
            const rect = element => element.getBoundingClientRect();
            check(rect(text).bottom === rect(player).top && rect(text).width === rect(player).width,
                'Stacked card has a gap or mismatched widths');
            check(getComputedStyle(text).borderBottomLeftRadius === '0px' &&
                getComputedStyle(player).borderTopLeftRadius === '0px' &&
                getComputedStyle(player).borderBottomLeftRadius === '14px', 'Incorrect stacked card corners');

            section.style.width = '900px';
            check(rect(text).right === rect(player).left && rect(text).height === rect(player).height,
                'The two columns do not meet at the same height');
            check(getComputedStyle(text).borderTopRightRadius === '0px' &&
                getComputedStyle(player).borderTopLeftRadius === '0px' &&
                getComputedStyle(player).borderTopRightRadius === '14px', 'Incorrect horizontal card corners');
            section.append(text);
            check(rect(player).right === rect(text).left && getComputedStyle(text).borderTopLeftRadius === '0px',
                'Card no longer joins after moving the text to the right');
        } finally {
            section.remove();
        }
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
            const start = section.querySelector('[data-name="start-video"]');
            check(!section.querySelector('[data-name="toggle-playback"]'), 'Duplicate inline playback buttons');
            if (reducedMotion || !autoplay) {
                check(player.paused, 'Autoplay ignored reduced motion or disabled playback');
                start.click();
                await waitFor(() => player.controls, 'Manual start failed');
            }
            await waitFor(() => !player.paused && player.readyState >= player.HAVE_CURRENT_DATA,
                'Visible video did not start');
            await moveTo(section, 'calc(100vh + 400px)');
            await waitFor(() => player.paused, 'Leaving the viewport did not pause playback');
            await moveTo(section, '0px');
            if (autoplay && !reducedMotion) {
                await waitFor(() => !player.paused, 'Automatically paused video did not resume');
                await waitFor(() => start.querySelector('.fa-pause-circle'), 'Pause action not visible');
                const pauseLabel = start.getAttribute('aria-label');
                start.focus();
                start.click();
                await waitFor(() => player.paused && start.querySelector('.fa-play-circle'),
                    'The large button did not pause playback and switch to play');
                check(!player.controls && pauseLabel && pauseLabel !== start.getAttribute('aria-label'),
                    'Pausing showed native controls or left a stale button label');
                await moveTo(section, 'calc(100vh + 400px)');
                await moveTo(section, '0px');
                check(player.paused, 'Paused preview resumed on re-entry');
                await moveTo(section, (72 - section.offsetHeight) + 'px');
                start.focus();
                start.click();
                await waitFor(() => !player.paused && player.controls && document.activeElement === player,
                    'Play did not transfer playback and focus to the native controls');
                check(!start.isConnected, 'Duplicate controls after inline start');
                await moveTo(section, '-500px');
                await waitFor(() => player.paused, 'Preview started at the edge kept playing offscreen');
                await moveTo(section, '0px');
                await waitFor(() => !player.paused, 'Preview did not resume after leaving the viewport');
                player.pause();
                await moveTo(section, 'calc(100vh + 400px)');
                await moveTo(section, '0px');
            }
            check(player.paused, 'Manual pause, reduced motion or disabled autoplay was ignored on re-entry');
        } catch (error) {
            throw new Error(mode + ' autoplay=' + autoplay + ' ' + error.message);
        } finally {
            control.destroy();
        }
    }

    async function checkPreviewButton(playbackbutton, autoplay, popup) {
        const section = createSection();
        const player = document.createElement('video');
        player.srcObject = stream;
        player.muted = true;
        section.querySelector('[data-name="video-poster-wrapper"]').replaceWith(player);
        if (!popup) {
            section.querySelector('[data-name="start-video-wrapper"]').remove();
        }
        const control = new Video({autoplay, playbackbutton, openinpopup: Number(popup), playifinview: 0});
        try {
            control.imports(section);
            const toggle = section.querySelector('[data-name="toggle-playback"]');
            if (playbackbutton === 'hidden') {
                check(!toggle && player.paused === reducedMotion, 'Hiding the button changed autoplay');
                return;
            }
            if (player.paused) {
                toggle.click();
            }
            await waitFor(() => !player.paused && player.readyState >= player.HAVE_CURRENT_DATA,
                'Preview could not be started');
            toggle.click();
            check(player.paused && !player.controls && !control.isOpen, 'Preview pause opened the player');
            if (popup) {
                check(section.querySelector('[data-name="start-video"]'), 'Popup trigger removed');
            }
        } finally {
            control.destroy();
        }
    }

    async function checkEarlyStart(nearViewport, autoplay) {
        const section = createSection();
        const control = new Video({
            autoplay,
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
            await moveTo(section, '-500px');
            await waitFor(() => player.paused, 'Early start kept playing offscreen');
            await moveTo(section, '0px');
            if (autoplay && !reducedMotion) {
                await waitFor(() => !player.paused, 'Early start lost the autoplay setting');
            } else {
                check(player.paused, 'Early start overrode the autoplay preference');
            }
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
            } else if (reducedMotion) {
                section.querySelector('[data-name="toggle-playback"]').click();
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
        await checkTextLayout();
        await checkJoinedTextBackground();
        await checkPoster();
        await checkLoading(true);
        await checkLoading(false);
        for (const mode of ['immediate', 'afterWindowLoad', 'nearViewport']) {
            await checkPlayback(mode, 0);
            await checkPlayback(mode, 1);
        }
        await checkBlockedStart(true);
        await checkBlockedStart(false);
        await checkPreviewButton('auto', 1, false);
        await checkPreviewButton('always', 0, true);
        await checkPreviewButton('hidden', 1, true);
        for (const autoplay of [0, 1]) {
            await checkEarlyStart(true, autoplay);
            await checkEarlyStart(false, autoplay);
        }
        await checkDestroy();
    } finally {
        clearInterval(timer);
        stream.getTracks().forEach(track => track.stop());
    }
})();
