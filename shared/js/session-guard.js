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

        const urlParams = new URLSearchParams(window.location.search || '');
        const embeddedSubscription = isSubscription && urlParams.get('embed') === '1';

        function redirectTop(url) {
            try {
                const topWindow = window.top && window.top !== window.self ? window.top : null;
                if (!topWindow) return false;
                topWindow.location.replace(new URL(url, window.location.href).href);
                return true;
            } catch {
                return false;
            }
        }

        // The rewind checkout modal embeds this page in an iframe; when the session is gone
        // send the top window to Login and come back to the keepsake with the form reopened.
        function redirectEmbeddedToLogin() {
            if (!embeddedSubscription) return false;
            const keepsakeId = String(urlParams.get('keepsake') || urlParams.get('keepsakeId') || urlParams.get('id') || '').trim();
            const plan = String(urlParams.get('plan') || urlParams.get('duration') || '').toLowerCase();
            const target = typeof buildRewindPayUrl === 'function'
                ? buildRewindPayUrl(keepsakeId, plan, urlParams.get('renew') === '1')
                : '';
            if (target) setPostAuthRedirect(target);
            return redirectTop('../Login/');
        }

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
            const hasResetLink = urlParams.has('reset');
            if (hasResetLink) return;
            if (saved && !saved.expiredRemote) {
                // Peek only: Login/login.js also reads this during its init and consuming here
                // could make the later replace overwrite the target with Intro.
                const target = hasCompletedOnboarding(saved.email) && typeof peekPostAuthRedirect === 'function'
                    ? peekPostAuthRedirect('')
                    : '';
                window.location.replace(target || '../Intro/');
            }
            return;
        }

        if (!saved || saved.expiredRemote) {
            if (saved && saved.expiredRemote) {
                try { localStorage.removeItem(SESSION_KEY); } catch {}
                try { updateRegistryRemoteSession(saved.email, null); } catch {}
                try { setSessionNotice(LOGOUT_NOTICE_KEY, 'Your cloud session expired — please log in again.'); } catch {}
            }
            if (isSubscription) {
                if (redirectEmbeddedToLogin()) return;
                setPostAuthRedirect(window.location.pathname + window.location.search);
            }
            window.location.replace('../Login/');
            return;
        }

        if (isIntro) {
            return;
        }

        if (isSubscription) {
            if (!hasCompletedOnboarding(saved.email)) {
                if (embeddedSubscription && redirectTop('../Intro/')) return;
                setPostAuthRedirect(window.location.pathname + window.location.search);
                window.location.replace('../Intro/');
            }
            return;
        }

        if (isStudio && !hasCompletedOnboarding(saved.email)) {
            window.location.replace('../Intro/');
        }
    } catch (e) {}
})();
