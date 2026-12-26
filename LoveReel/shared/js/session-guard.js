// Runs in <head> right after loverel-core.js so signed-out/expired visitors
// are sent to the right page before the rest of the page loads.
(function () {
    try {
        const path = window.location.pathname || '';
        const isStudio = /\/Studio\/(?:index\.html)?$/i.test(path);
        const isSubscription = /\/Subscription\/(?:index\.html)?$/i.test(path);
        const isIntro = /\/Intro\/(?:index\.html)?$/i.test(path);
        const isLogin = /\/Login\/(?:index\.html)?$/i.test(path);
        if (!isStudio && !isSubscription && !isIntro && !isLogin) return;

        if (isStudio) {
            const params = new URLSearchParams(
                [window.location.hash.replace(/^#/, ''), window.location.search.replace(/^\?/, '')].filter(Boolean).join('&')
            );
            const isShareView = params.get('qr') === '1' ||
                params.has('z') ||
                params.has('data') ||
                params.has('couple') ||
                params.has('id') ||
                params.has('share');
            if (isShareView) return;
        }

        const saved = getStoredSession();
        if (isLogin) {
            if (saved && !saved.expiredRemote) {
                window.location.replace(hasCompletedOnboarding(saved.username) ? takePostAuthRedirect('../Studio/') : '../Intro/');
            }
            return;
        }

        if (!saved || saved.expiredRemote) {
            if (saved && saved.expiredRemote) {
                try { localStorage.removeItem(SESSION_KEY); } catch {}
                try { updateRegistryRemoteSession(saved.username, null); } catch {}
                try { setSessionNotice(LOGOUT_NOTICE_KEY, 'Your cloud session expired — please log in again.'); } catch {}
            }
            if (isSubscription) setPostAuthRedirect(window.location.pathname + window.location.search);
            window.location.replace('../Login/');
            return;
        }

        if (isIntro) {
            if (hasCompletedOnboarding(saved.username)) {
                window.location.replace(takePostAuthRedirect('../Studio/'));
            }
            return;
        }

        if (isSubscription) {
            if (!hasCompletedOnboarding(saved.username)) {
                setPostAuthRedirect(window.location.pathname + window.location.search);
                window.location.replace('../Intro/');
            }
            return;
        }

        if (isStudio && !hasCompletedOnboarding(saved.username)) {
            window.location.replace('../Intro/');
        }
    } catch (e) {}
})();
