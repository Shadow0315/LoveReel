(function initStudioReviewsWidget() {
    'use strict';

    const modal = document.getElementById('studioReviewsModal');
    const promptModal = document.getElementById('reviewPromptModal');
    if (!modal) return;

    const closeBtn = document.getElementById('studioReviewsCloseBtn');
    const bodyEl = document.getElementById('studioReviewsBody');
    const listEl = document.getElementById('studioReviewsList');
    const summaryEl = document.getElementById('studioReviewsSummary');
    const form = document.getElementById('studioReviewForm');
    const starPicker = document.getElementById('studioReviewStarPicker');
    const stars = Array.from(document.querySelectorAll('[data-studio-review-star]'));
    const nameInput = document.getElementById('studioReviewNameInput');
    const commentInput = document.getElementById('studioReviewCommentInput');
    const submitBtn = document.getElementById('studioReviewSubmitBtn');
    const statusEl = document.getElementById('studioReviewFormStatus');
    const openBtn = document.getElementById('studioReviewsBtn');
    const promptWriteBtn = document.getElementById('reviewPromptWriteBtn');
    const promptLaterBtn = document.getElementById('reviewPromptLaterBtn');

    let reviews = [];
    let summary = { count: 0, average: 0 };
    let selectedRating = 0;
    let myReviewId = null;
    let canReview = false;
    let submitting = false;
    let loaded = false;
    let modalOpen = false;
    let promptOpen = false;
    let currentEmail = '';
    let loadSeq = 0;

    function syncScrollLock() {
        document.body.classList.toggle('sr-modal-open', modalOpen || promptOpen);
    }

    function getReviewAuth() {
        const stored = typeof getStoredSession === 'function' ? getStoredSession() : null;
        const email = stored && stored.email ? String(stored.email) : '';
        const remote = email && typeof getRemoteSession === 'function' ? getRemoteSession(email) : null;
        const token = remote && remote.token ? remote.token : '';
        const apiBase = typeof getApiBase === 'function' ? getApiBase() : '';
        return { email, token, apiBase };
    }

    function defaultDisplayName() {
        const local = String(currentEmail.split('@')[0] || '').replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (!local) return '';
        return local.replace(/\b[a-z]/g, (c) => c.toUpperCase()).slice(0, 40);
    }

    function formatDate(iso) {
        const date = new Date(iso);
        if (!iso || Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    function initials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '♥';
        const first = parts[0].charAt(0);
        const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
        return (first + last).toUpperCase() || '♥';
    }

    function summarize(list) {
        const count = list.length;
        if (!count) return { count: 0, average: 0 };
        const total = list.reduce((sum, item) => sum + (Number(item.rating) || 0), 0);
        return { count, average: Math.round((total / count) * 10) / 10 };
    }

    function sortReviews(list) {
        return list.slice().sort((a, b) => {
            const ta = String(b.updatedAt || b.createdAt || '');
            const tb = String(a.updatedAt || a.createdAt || '');
            if (ta !== tb) return ta < tb ? -1 : 1;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
    }

    function applyReviewGate(value) {
        canReview = Boolean(value);
        if (form) form.hidden = !canReview;
        if (bodyEl) bodyEl.classList.toggle('has-form', canReview);
    }

    function renderStarsDisplay(rating) {
        const value = Math.max(0, Math.min(5, Number(rating) || 0));
        const wrap = document.createElement('span');
        wrap.className = 'sr-stars-display';
        wrap.setAttribute('role', 'img');
        wrap.setAttribute('aria-label', `${value} out of 5 stars`);
        for (let i = 1; i <= 5; i++) {
            const star = document.createElement('span');
            star.textContent = '★';
            star.setAttribute('aria-hidden', 'true');
            if (i > value) star.className = 'is-off';
            wrap.appendChild(star);
        }
        return wrap;
    }

    function renderSummary() {
        if (!summaryEl) return;
        if (!summary.count) {
            summaryEl.hidden = true;
            summaryEl.textContent = '';
            return;
        }
        summaryEl.textContent = '';
        const star = document.createElement('span');
        star.className = 'summary-star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '★';
        const text = document.createElement('span');
        text.textContent = `${Number(summary.average || 0).toFixed(1)} / 5 · ${summary.count} review${summary.count === 1 ? '' : 's'}`;
        summaryEl.append(star, text);
        summaryEl.hidden = false;
    }

    function buildReviewCard(review) {
        const isMine = Boolean(review.mine);
        const card = document.createElement('article');
        card.className = `sr-card${isMine ? ' is-mine' : ''}`;
        if (review.id) card.dataset.reviewId = String(review.id);

        const head = document.createElement('div');
        head.className = 'sr-card-head';

        const avatar = document.createElement('span');
        avatar.className = 'sr-avatar';
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = initials(review.displayName);

        const meta = document.createElement('div');
        meta.className = 'sr-meta';

        const nameRow = document.createElement('div');
        nameRow.className = 'sr-name-row';
        const name = document.createElement('span');
        name.className = 'sr-name';
        name.textContent = review.displayName || 'LoveReel user';
        nameRow.appendChild(name);
        if (isMine) {
            const you = document.createElement('span');
            you.className = 'sr-you';
            you.textContent = 'You';
            nameRow.appendChild(you);
        }

        const date = document.createElement('span');
        date.className = 'sr-date';
        const when = formatDate(review.updatedAt || review.createdAt);
        if (when) {
            const edited = review.updatedAt && review.createdAt && review.updatedAt !== review.createdAt;
            date.textContent = edited ? `Updated ${when}` : when;
        }

        meta.append(nameRow, date);
        head.append(avatar, meta, renderStarsDisplay(review.rating));

        const comment = document.createElement('p');
        comment.className = 'sr-comment';
        comment.textContent = review.comment || '';

        card.append(head, comment);
        return card;
    }

    function renderList() {
        if (!listEl) return;
        listEl.textContent = '';

        if (!loaded) {
            const state = document.createElement('p');
            state.className = 'sr-state';
            state.id = 'studioReviewsLoading';
            state.textContent = 'Loading reviews…';
            listEl.appendChild(state);
            return;
        }

        if (!reviews.length) {
            const state = document.createElement('div');
            state.className = 'sr-state';
            state.id = 'studioReviewsEmpty';
            const icon = document.createElement('span');
            icon.className = 'sr-empty-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = '💬';
            const copy = document.createElement('p');
            copy.textContent = 'No reviews yet — be the first to share your LoveReel experience.';
            state.append(icon, copy);
            listEl.appendChild(state);
            return;
        }

        reviews.forEach((review) => listEl.appendChild(buildReviewCard(review)));
    }

    function renderUnavailable() {
        loaded = false;
        reviews = [];
        summary = { count: 0, average: 0 };
        renderSummary();
        if (!listEl) return;
        listEl.textContent = '';

        const box = document.createElement('div');
        box.className = 'sr-state';
        box.id = 'studioReviewsUnavailable';

        const copy = document.createElement('p');
        copy.textContent = "Reviews can't load right now. Please try again in a moment.";

        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'sr-retry';
        retry.id = 'studioReviewsRetryBtn';
        retry.textContent = 'Try again';
        retry.addEventListener('click', () => {
            loaded = false;
            renderList();
            loadReviews({ prefillForm: false });
        });

        box.append(copy, retry);
        listEl.appendChild(box);
    }

    function setStatus(message, kind = '') {
        if (!statusEl) return;
        statusEl.textContent = message || '';
        statusEl.classList.toggle('is-error', kind === 'error');
        statusEl.classList.toggle('is-success', kind === 'success');
    }

    function setRating(value, { silent = false } = {}) {
        const next = Math.max(0, Math.min(5, Number(value) || 0));
        selectedRating = next;
        stars.forEach((btn) => {
            const starValue = Number(btn.dataset.studioReviewStar) || 0;
            btn.classList.toggle('is-selected', starValue <= next);
            btn.setAttribute('aria-checked', starValue === next ? 'true' : 'false');
        });
        if (!silent) setStatus('');
    }

    function syncFormWithMine(mine) {
        if (!mine) return;
        myReviewId = mine.id || null;
        if (nameInput && !nameInput.value.trim()) nameInput.value = mine.displayName || '';
        if (commentInput && !commentInput.value.trim()) commentInput.value = mine.comment || '';
        if (!selectedRating) setRating(mine.rating, { silent: true });
        if (submitBtn) submitBtn.textContent = 'Update review';
    }

    async function loadReviews({ prefillForm = true, silent = false, focusForm = false } = {}) {
        const auth = getReviewAuth();
        currentEmail = auth.email;
        if (typeof apiRequest !== 'function' || !auth.apiBase) {
            if (!silent) renderUnavailable();
            return;
        }
        const seq = ++loadSeq;
        if (!silent) {
            loaded = false;
            renderList();
        }
        const res = await apiRequest('/reviews', auth.token ? { token: auth.token } : {});
        if (seq !== loadSeq) return;
        if (res.ok && res.data && res.data.ok) {
            reviews = Array.isArray(res.data.reviews) ? res.data.reviews : [];
            const serverSummary = res.data.summary && typeof res.data.summary === 'object' ? res.data.summary : null;
            summary = serverSummary
                ? { count: Number(serverSummary.count) || 0, average: Number(serverSummary.average) || 0 }
                : summarize(reviews);
            loaded = true;
            applyReviewGate(res.data.canReview === true);
            renderSummary();
            renderList();

            const mine = reviews.find((item) => item.mine);
            if (mine) {
                syncFormWithMine(mine);
            } else {
                myReviewId = null;
                if (nameInput && !nameInput.value.trim()) nameInput.value = defaultDisplayName();
                if (prefillForm && submitBtn) submitBtn.textContent = 'Post review';
            }
            if (focusForm) {
                if (canReview) {
                    if (!selectedRating && commentInput) {
                        stars[0]?.focus();
                    } else {
                        (commentInput || stars[0] || closeBtn)?.focus();
                    }
                } else {
                    closeBtn?.focus();
                }
            }
            return;
        }
        if (silent) return;
        renderUnavailable();
    }

    function validateForm() {
        let firstInvalid = null;
        const mark = (input, invalid) => {
            if (!input) return;
            input.classList.toggle('is-invalid', invalid);
            input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        };

        if (!selectedRating) {
            setStatus('Please pick a star rating first.', 'error');
            return null;
        }

        const displayName = String(nameInput?.value || '').replace(/\s+/g, ' ').trim();
        const nameInvalid = displayName.length < 2 || displayName.length > 40;
        mark(nameInput, nameInvalid);
        if (nameInvalid) {
            setStatus('Please enter a display name (2–40 characters).', 'error');
            firstInvalid = nameInput;
        }

        const comment = String(commentInput?.value || '').trim();
        const commentInvalid = comment.length < 3 || comment.length > 600;
        mark(commentInput, commentInvalid);
        if (commentInvalid) {
            if (!firstInvalid) setStatus('Please write a short review (3–600 characters).', 'error');
            firstInvalid = firstInvalid || commentInput;
        }

        if (firstInvalid) {
            firstInvalid.focus();
            return null;
        }
        return { displayName, rating: selectedRating, comment };
    }

    const submitMessages = {
        invalid_display_name: 'Please enter a display name (2–40 characters).',
        invalid_rating: 'Please pick a star rating.',
        invalid_comment: 'Please write a short review (3–600 characters).',
        unauthorized: 'Your session expired — please log in again to post your review.',
        payment_required: 'Reviews open after you unlock a keepsake. Unlock yours in Studio, then come back and share your experience.',
        keepsake_entitlements_unavailable: "Reviews aren't available right now. Please try again later.",
        reviews_unavailable: 'Reviews are not available right now. Please try again later.'
    };

    function openStudioReviewsModal({ focusForm = false } = {}) {
        closeReviewPrompt();
        modal.classList.remove('hidden');
        modal.setAttribute('aria-hidden', 'false');
        modalOpen = true;
        syncScrollLock();
        renderSummary();
        renderList();
        loadReviews({ prefillForm: true, focusForm });
        if (!focusForm) setTimeout(() => closeBtn?.focus(), 40);
    }

    function closeStudioReviewsModal() {
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
        modalOpen = false;
        syncScrollLock();
    }

    function showReviewPrompt() {
        if (!promptModal) {
            openStudioReviewsModal({ focusForm: true });
            return;
        }
        promptModal.classList.remove('hidden');
        promptModal.setAttribute('aria-hidden', 'false');
        promptOpen = true;
        syncScrollLock();
        setTimeout(() => promptWriteBtn?.focus(), 40);
    }

    function closeReviewPrompt() {
        if (!promptModal || !promptOpen) return;
        promptModal.classList.add('hidden');
        promptModal.setAttribute('aria-hidden', 'true');
        promptOpen = false;
        syncScrollLock();
    }

    function maybeShowReviewPrompt() {
        if (typeof currentUser !== 'undefined' && (!currentUser || (typeof isGuestQrView !== 'undefined' && isGuestQrView))) return;
        if (typeof modeChooserMandatory !== 'undefined' && modeChooserMandatory) return;
        if (typeof consumeReviewPromptPending !== 'function') return;
        if (!consumeReviewPromptPending()) return;
        showReviewPrompt();
    }

    form?.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submitting) return;

        nameInput?.classList.remove('is-invalid');
        commentInput?.classList.remove('is-invalid');
        nameInput?.setAttribute('aria-invalid', 'false');
        commentInput?.setAttribute('aria-invalid', 'false');

        const payload = validateForm();
        if (!payload) return;

        const auth = getReviewAuth();
        if (typeof apiRequest !== 'function' || !auth.apiBase) {
            setStatus('Reviews are not available right now. Please try again later.', 'error');
            return;
        }

        submitting = true;
        const isUpdate = Boolean(myReviewId);
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = isUpdate ? 'Updating…' : 'Posting…';
        }
        setStatus('');

        const res = await apiRequest('/reviews', { method: 'POST', body: payload, token: auth.token });
        submitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = myReviewId ? 'Update review' : 'Post review';
        }

        if (res.ok && res.data && res.data.ok) {
            const wasUpdate = Boolean(res.data.updated);
            const saved = res.data.review;
            if (saved) {
                const mineIndex = reviews.findIndex((item) => item.mine || (saved.id && Number(item.id) === Number(saved.id)));
                if (mineIndex >= 0) {
                    reviews[mineIndex] = { ...saved, mine: true };
                } else {
                    reviews.unshift({ ...saved, mine: true });
                }
                reviews = sortReviews(reviews);
                summary = summarize(reviews);
                loaded = true;
                myReviewId = saved.id || myReviewId || true;
                if (submitBtn) submitBtn.textContent = 'Update review';
                renderSummary();
                renderList();
            }
            setStatus(wasUpdate ? 'Your review was updated.' : 'Thanks! Your review is now live.', 'success');
            loadReviews({ prefillForm: false, silent: true });
            return;
        }

        if (res.network || res.status === 0) {
            setStatus("Couldn't reach LoveReel — check your connection and try again.", 'error');
            return;
        }
        const code = res.data && res.data.error;
        if (code === 'payment_required') applyReviewGate(false);
        setStatus(submitMessages[code] || "Couldn't post your review right now. Please try again.", 'error');
    });

    stars.forEach((btn) => {
        btn.addEventListener('click', () => {
            setRating(Number(btn.dataset.studioReviewStar) || 0);
        });
        btn.addEventListener('mouseenter', () => {
            const hoverValue = Number(btn.dataset.studioReviewStar) || 0;
            stars.forEach((item) => {
                item.classList.toggle('is-hover', (Number(item.dataset.studioReviewStar) || 0) <= hoverValue);
            });
        });
        btn.addEventListener('mouseleave', () => {
            stars.forEach((item) => item.classList.remove('is-hover'));
        });
    });
    starPicker?.addEventListener('focusout', () => {
        stars.forEach((item) => item.classList.remove('is-hover'));
    });

    nameInput?.addEventListener('input', () => {
        nameInput.classList.remove('is-invalid');
        nameInput.setAttribute('aria-invalid', 'false');
    });
    commentInput?.addEventListener('input', () => {
        commentInput.classList.remove('is-invalid');
        commentInput.setAttribute('aria-invalid', 'false');
    });

    openBtn?.addEventListener('click', () => openStudioReviewsModal());
    closeBtn?.addEventListener('click', closeStudioReviewsModal);
    modal.addEventListener('click', (event) => {
        if (event.target === modal) closeStudioReviewsModal();
    });
    promptWriteBtn?.addEventListener('click', () => {
        closeReviewPrompt();
        openStudioReviewsModal({ focusForm: true });
    });
    promptLaterBtn?.addEventListener('click', closeReviewPrompt);
    promptModal?.addEventListener('click', (event) => {
        if (event.target === promptModal) closeReviewPrompt();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (promptOpen) {
            event.preventDefault();
            closeReviewPrompt();
            return;
        }
        if (modalOpen) {
            event.preventDefault();
            closeStudioReviewsModal();
        }
    });

    window.openStudioReviewsModal = openStudioReviewsModal;
    window.closeStudioReviewsModal = closeStudioReviewsModal;
    window.maybeShowReviewPrompt = maybeShowReviewPrompt;
    window.closeReviewPrompt = closeReviewPrompt;
})();
