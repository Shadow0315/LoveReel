    function applyModeUI() {
        const mode = getKeepsakeMode();
        const text = MODE_TEXT[mode];

        if (normalizeKeepsakeMode(state.keepsakeMode)) {
            document.body.dataset.keepsakeMode = mode;
        } else {
            document.body.removeAttribute('data-keepsake-mode');
        }

        if (modeSwitchIcon) modeSwitchIcon.textContent = text.studioIcon;
        if (modeSwitchLabel) modeSwitchLabel.textContent = text.studioButton;

        if (groupNameField) groupNameField.classList.toggle('hidden', mode !== 'group');
        if (groupNameInput && mode !== 'group') groupNameInput.value = state.groupName || '';
        if (pairFieldsRow) pairFieldsRow.classList.toggle('hidden', mode === 'group');

        document.querySelectorAll('.theme-btn').forEach((btn) => {
            const btnMode = normalizeKeepsakeMode(btn.dataset.modeTheme) || 'couple';
            const visible = btnMode === mode;
            btn.classList.toggle('hidden', !visible);
            btn.classList.toggle('is-active', visible && btn.dataset.theme === state.theme);
        });

        document.querySelectorAll('[data-mode-text]').forEach((el) => {
            const value = text[el.dataset.modeText];
            if (value !== undefined) el.textContent = value;
        });
        document.querySelectorAll('[data-mode-placeholder]').forEach((el) => {
            const value = text[el.dataset.modePlaceholder];
            if (value !== undefined) el.setAttribute('placeholder', value);
        });
        if (playableRewindIframe) playableRewindIframe.title = text.iframeTitle;

        modeChoiceCards.forEach((card) => {
            card.classList.toggle('is-current', normalizeKeepsakeMode(state.keepsakeMode) === card.dataset.modeChoice);
        });
    }

    function applyModeChoice(rawMode) {
        const chosen = normalizeKeepsakeMode(rawMode);
        if (!chosen || isGuestQrView) return;
        if (accountHydratePending) accountHydrateModeChosen = true;
        const previousMode = normalizeKeepsakeMode(state.keepsakeMode);
        const modeLabels = { couple: 'Couple', friend: 'Friendship', group: 'Squad' };
        if (previousMode === chosen) {
            modeChooserMandatory = false;
            pendingStyleChoice = false;
            closeModeChooser(true);
            showToast(chosen === 'group'
                ? 'Squad mode kept — your vibrant squad studio is ready! 🎉'
                : (chosen === 'friend'
                    ? 'Friendship mode kept — your sunny studio is ready!'
                    : 'Couple mode kept — your romantic studio is ready!'));
            return;
        }

        try { clearTimeout(autoPublishTimer); } catch {}
        if (previousMode) saveCurrentModeSnapshot();
        const restoredSlot = takeModeSlot(chosen);
        const restoredSlotPaid = Boolean(restoredSlot && isValidShareId(restoredSlot.shareId)
            && typeof getKeepsakeEntitlement === 'function'
            && getKeepsakeEntitlement(typeof studioSubscription !== 'undefined' ? studioSubscription : null, restoredSlot.shareId).pro);
        if (restoredSlot && !restoredSlotPaid) {
            resetEditorStateForAccountSwitch(restoredSlot.state);
            activeShareId = isValidShareId(restoredSlot.shareId) ? restoredSlot.shareId : '';
            if (!activeShareId && typeof generateShareId === 'function') activeShareId = generateShareId();
        } else {
            resetEditorStateForAccountSwitch(createDefaultState(chosen));
            if (typeof generateShareId === 'function') activeShareId = generateShareId();
        }

        if (typeof closeCheckoutModal === 'function') closeCheckoutModal();
        if (typeof hidePaidPassModal === 'function') hidePaidPassModal();
        if (typeof closeShareModal === 'function') closeShareModal();
        if (typeof closePaidQrModal === 'function') closePaidQrModal();
        if (typeof closeShareTermsModal === 'function') closeShareTermsModal();
        if (typeof activeSharePanel !== 'undefined') activeSharePanel = '';

        clearStepInlineErrors();
        activeCupidEditIdx = 0;
        currentStep = 0;
        refreshInputsFromState();
        renderStepView();
        syncAll(true);
        if (typeof updateShareAccessUI === 'function') updateShareAccessUI();
        autoSaveUserData();
        modeChooserMandatory = false;
        pendingStyleChoice = false;
        closeModeChooser(true);
        try { window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' }); } catch {}
        showToast(restoredSlot && !restoredSlotPaid
            ? `${modeLabels[chosen]} keepsake loaded — back at Step 1.`
            : `${modeLabels[chosen]} mode on — fresh keepsake ready from Step 1.`);
    }

    function refreshInputsFromState() {
        const [firstPartner, secondPartner] = splitCoupleNames(state.coupleNames);
        partnerOneInput.value = firstPartner;
        partnerTwoInput.value = secondPartner;
        if (groupNameInput) groupNameInput.value = state.groupName || '';
        updateCouplePreview();

        syncStartDateField();
        setStartDateCalendarOpen(false);
        state.zodiacSign = 'auto';
        showZodiacToggle.checked = Boolean(state.showZodiac);
        introQuoteInput.value = state.introQuote || '';
        youtubeMusicInput.value = state.youtubeUrl || '';
        songTitleInput.value = state.songTitle || '';
        artistNameInput.value = state.artistName || '';
        loveNoteInput.value = state.loveNote || '';
        charCounter.textContent = `${(state.loveNote || '').length} / 260`;
        enableKenBurnsToggle.checked = Boolean(state.enableKenBurns);
        syncWfInputsFromState();

        applyModeUI();

        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.theme === state.theme);
        });

        activeCupidEditIdx = 0;
        cupidVisitedIdx = new Set();
        memoryBookIndex = 0;
        memoryVisitedIds = new Set();
        updateDetectedZodiacBadge();
        renderSlideshowQuotesEditor();
        renderCupidSingleEditor();
        renderMemoryEditorList();
    }

