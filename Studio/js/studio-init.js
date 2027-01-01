function initStudioApp() {
    (async function initApp() {
        const shared = await decodeSharedHashParams();
        if (shared && shared.isQr) {
            stopIdleLogoutWatch();
            isGuestQrView = true;
            currentUser = '';
            activeShareId = shared.shareId || '';
            applySharedPayloadToState(shared.payload);
            mainAppWorkspace?.classList.remove('hidden');
            if (shared.ok === false) {
                showGuestLoadErrorBanner(activeShareId, shared.reason || 'unavailable');
            }
            currentStep = TOTAL_STEPS - 1;
            refreshInputsFromState();
            renderStepView();
            updateShareAccessUI();
            return;
        }

        const saved = getStoredSession();
        if (!saved || saved.expiredRemote) {
            if (saved && saved.expiredRemote) {
                try { localStorage.removeItem(SESSION_KEY); } catch {}
                updateRegistryRemoteSession(saved.email, null);
            }
            stopIdleLogoutWatch();
            window.location.replace('../Login/');
            return;
        }

        if (!hasCompletedOnboarding(saved.email)) {
            window.location.replace('../Intro/');
            return;
        }

        const params = new URLSearchParams(window.location.search);
        const fromIntro = params.has('fromIntro');
        const fromCheckout = params.has('fromCheckout');
        const stepParam = params.get('step');
        const pkgParam = Math.floor(Number(params.get('pkg') || params.get('photoPackage') || 0));
        const wantsStepFive = stepParam === '5' && KEEPSAKE_PHOTO_PACKAGES.includes(pkgParam);
        const wantsPreview = fromCheckout || params.has('preview') || stepParam === '7';
        if (fromIntro || wantsPreview || wantsStepFive) {
            try { history.replaceState(null, '', window.location.pathname + window.location.hash); } catch {}
        }

        enterStudioForUser(saved.email, { fromIntro, deferPaidFreeze: wantsPreview });
        if (wantsStepFive && !wantsPreview) {
            const openStepFiveForPackage = () => {
                state.photoPackage = pkgParam;
                if (typeof renderMemoryEditorList === 'function') renderMemoryEditorList();
                syncAll();
                currentStep = 4;
                renderStepView();
                updateShareAccessUI();
                if (typeof scheduleAutoPublish === 'function') scheduleAutoPublish(0);
                showToast(`Add photos for your ${pkgParam}-photo package in Step 5.`);
            };
            if (typeof accountHydratePromise !== 'undefined' && accountHydratePromise && typeof accountHydratePromise.then === 'function') {
                accountHydratePromise.catch(() => {}).then(openStepFiveForPackage);
            } else {
                openStepFiveForPackage();
            }
        }
        if (wantsPreview) {
            currentStep = TOTAL_STEPS - 1;
            renderStepView();
            updateShareAccessUI();
            refreshStudioSubscription(true).then(() => {
                updateShareAccessUI();
                if (isStudioPro()) {
                    activeSharePanel = 'qr';
                    updateShareAccessUI();
                    if (typeof renderQRPassCard === 'function') renderQRPassCard();
                    if (typeof revealUnlockedShare === 'function') {
                        revealUnlockedShare(
                            'Payment confirmed — your QR pass and link are ready to download or share.',
                            fromCheckout
                                ? 'Payment confirmed — your paid QR pass is saved in My QR passes. Started a fresh keepsake.'
                                : 'Your paid QR pass is saved in My QR passes — started a fresh keepsake.'
                        );
                    }
                    return;
                }
                if (fromCheckout) {
                    showToast('Payment received — waiting for approval. Your QR pass will open automatically once approved.');
                }
            }).catch(() => {});
        }
        const welcome = takeSessionNotice(WELCOME_NOTICE_KEY);
        if (welcome && !pendingStyleChoice && !needsModeChoice()) {
            showToast(welcome);
        }
        setTimeout(() => {
            if (typeof maybeShowReviewPrompt === 'function') maybeShowReviewPrompt();
        }, 700);
    })();
}
