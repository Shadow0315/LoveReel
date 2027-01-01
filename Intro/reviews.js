(() => {
    const section = document.getElementById('introReviews');
    if (!section) return;

    const listEl = document.getElementById('reviewsList');
    const summaryEl = document.getElementById('introReviewsSummary');
    const modal = document.getElementById('introReviewsModal');
    const modalBody = document.getElementById('introReviewsModalBody');
    const modalListEl = document.getElementById('introReviewsModalList');
    const modalSummaryEl = document.getElementById('introReviewsModalSummary');
    const modalCloseBtn = document.getElementById('introReviewsModalCloseBtn');
    const overlay = document.getElementById('introOverlay');
    const form = document.getElementById('reviewForm');
    const starPicker = document.getElementById('reviewStarPicker');
    const stars = Array.from(document.querySelectorAll('[data-review-star]'));
    const nameInput = document.getElementById('reviewNameInput');
    const commentInput = document.getElementById('reviewCommentInput');
    const submitBtn = document.getElementById('reviewSubmitBtn');
    const statusEl = document.getElementById('reviewFormStatus');
    const jumpLink = document.getElementById('introReviewsJump');

    const listTargets = [];
    if (listEl) {
        listTargets.push({
            el: listEl,
            ids: { loading: 'reviewsLoading', empty: 'reviewsEmpty', unavailable: 'reviewsUnavailable', retry: 'reviewsRetryBtn' }
        });
    }
    if (modalListEl) {
        listTargets.push({
            el: modalListEl,
            ids: {
                loading: 'introReviewsModalLoading',
                empty: 'introReviewsModalEmpty',
                unavailable: 'introReviewsModalUnavailable',
                retry: 'introReviewsModalRetryBtn'
            }
        });
    }

    const stored = typeof getStoredSession === 'function' ? getStoredSession() : null;
    const email = stored?.email || '';
    const remote = email && typeof getRemoteSession === 'function' ? getRemoteSession(email) : null;
    const token = remote?.token || '';
    const apiBase = typeof getApiBase === 'function' ? getApiBase() : '';

    let reviews = [];
    let summary = { count: 0, average: 0 };
    let selectedRating = 0;
    let myReviewId = null;
    let canReview = false;
    let submitting = false;
    let loaded = false;
    let modalOpen = false;
    let lastFocused = null;

    function applyReviewGate(value) {
        canReview = Boolean(value);
        if (form) form.hidden = !canReview;
        if (modalBody) modalBody.classList.toggle('has-form', canReview);
    }

    function defaultDisplayName() {
        const local = String(email.split('@')[0] || '').replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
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

    function renderStarsDisplay(rating) {
        const value = Math.max(0, Math.min(5, Number(rating) || 0));
        const wrap = document.createElement('span');
        wrap.className = 'review-stars-display';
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

    function fillSummary(el) {
        if (!el) return;
        if (!summary.count) {
            el.hidden = true;
            el.textContent = '';
            return;
        }
        el.textContent = '';
        const star = document.createElement('span');
        star.className = 'summary-star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '★';
        const text = document.createElement('span');
        text.textContent = `${Number(summary.average || 0).toFixed(1)} / 5 · ${summary.count} review${summary.count === 1 ? '' : 's'}`;
        el.append(star, text);
        el.hidden = false;
    }

    function renderSummary() {
        fillSummary(summaryEl);
        fillSummary(modalSummaryEl);
    }

    function buildReviewCard(review) {
        const isMine = Boolean(review.mine);
        const card = document.createElement('article');
        card.className = `review-card${isMine ? ' is-mine' : ''}`;
        if (review.id) card.dataset.reviewId = String(review.id);

        const head = document.createElement('div');
        head.className = 'review-card-head';

        const avatar = document.createElement('span');
        avatar.className = 'review-avatar';
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = initials(review.displayName);

        const meta = document.createElement('div');
        meta.className = 'review-meta';

        const nameRow = document.createElement('div');
        nameRow.className = 'review-name-row';
        const name = document.createElement('span');
        name.className = 'review-name';
        name.textContent = review.displayName || 'LoveReel user';
        nameRow.appendChild(name);
        if (isMine) {
            const you = document.createElement('span');
            you.className = 'review-you';
            you.textContent = 'You';
            nameRow.appendChild(you);
        }

        const date = document.createElement('span');
        date.className = 'review-date';
        const when = formatDate(review.updatedAt || review.createdAt);
        if (when) {
            const edited = review.updatedAt && review.createdAt && review.updatedAt !== review.createdAt;
            date.textContent = edited ? `Updated ${when}` : when;
        }

        meta.append(nameRow, date);
        head.append(avatar, meta, renderStarsDisplay(review.rating));

        const comment = document.createElement('p');
        comment.className = 'review-comment';
        comment.textContent = review.comment || '';

        card.append(head, comment);
        return card;
    }

    function renderListInto(target) {
        const { el, ids } = target;
        el.textContent = '';

        if (!loaded) {
            const state = document.createElement('p');
            state.className = 'reviews-state';
            state.id = ids.loading;
            state.textContent = 'Loading reviews…';
            el.appendChild(state);
            return;
        }

        if (!reviews.length) {
            const state = document.createElement('div');
            state.className = 'reviews-state reviews-state--empty';
            state.id = ids.empty;
            const icon = document.createElement('span');
            icon.className = 'reviews-empty-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = '💬';
            const copy = document.createElement('p');
            copy.textContent = 'No reviews yet — be the first to share your LoveReel experience.';
            state.append(icon, copy);
            el.appendChild(state);
            return;
        }

        reviews.forEach((review) => el.appendChild(buildReviewCard(review)));
    }

    function renderList() {
        listTargets.forEach(renderListInto);
    }

    function renderUnavailable() {
        loaded = false;
        reviews = [];
        summary = { count: 0, average: 0 };
        renderSummary();
        listTargets.forEach((target) => {
            const { el, ids } = target;
            el.textContent = '';

            const box = document.createElement('div');
            box.className = 'reviews-state reviews-state--error';
            box.id = ids.unavailable;

            const copy = document.createElement('p');
            copy.textContent = "Reviews can't load right now. Please try again in a moment.";

            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'review-retry';
            retry.id = ids.retry;
            retry.textContent = 'Try again';
            retry.addEventListener('click', () => {
                loaded = false;
                renderList();
                loadReviews({ prefillForm: false });
            });

            box.append(copy, retry);
            el.appendChild(box);
        });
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
            const starValue = Number(btn.dataset.reviewStar) || 0;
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

    async function loadReviews({ prefillForm = true, silent = false } = {}) {
        if (typeof apiRequest !== 'function' || !apiBase) {
            if (!silent) renderUnavailable();
            return;
        }
        if (!silent) {
            loaded = false;
            renderList();
        }
        const res = await apiRequest('/reviews', token ? { token } : {});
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
            } else if (nameInput && !nameInput.value.trim()) {
                nameInput.value = defaultDisplayName();
            }
            if (prefillForm && !mine && submitBtn) submitBtn.textContent = 'Post review';
            return;
        }
        if (silent) return;
        renderUnavailable();
    }

    function openIntroReviewsModal() {
        if (!modal || modalOpen) return;
        modalOpen = true;
        lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : jumpLink;
        modal.classList.remove('hidden');
        modal.setAttribute('aria-hidden', 'false');
        overlay?.setAttribute('aria-hidden', 'true');
        document.body.classList.add('intro-reviews-modal-open');
        renderSummary();
        renderList();
        loadReviews({ prefillForm: false, silent: loaded });
        window.requestAnimationFrame(() => {
            if (canReview) {
                const firstStar = stars[0];
                if (firstStar) {
                    firstStar.focus();
                    return;
                }
            }
            modalCloseBtn?.focus();
        });
    }

    function closeIntroReviewsModal() {
        if (!modal || !modalOpen) return;
        modalOpen = false;
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
        overlay?.removeAttribute('aria-hidden');
        document.body.classList.remove('intro-reviews-modal-open');
        const target = lastFocused && lastFocused !== document.body ? lastFocused : jumpLink;
        lastFocused = null;
        if (target && typeof target.focus === 'function') {
            window.requestAnimationFrame(() => {
                if (!document.body.classList.contains('intro-reviews-inview')) target.focus({ preventScroll: true });
            });
        }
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

    form?.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submitting) return;

        nameInput?.classList.remove('is-invalid');
        commentInput?.classList.remove('is-invalid');
        nameInput?.setAttribute('aria-invalid', 'false');
        commentInput?.setAttribute('aria-invalid', 'false');

        const payload = validateForm();
        if (!payload) return;

        if (typeof apiRequest !== 'function' || !apiBase) {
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

        const res = await apiRequest('/reviews', { method: 'POST', body: payload, token });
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
            setRating(Number(btn.dataset.reviewStar) || 0);
        });
        btn.addEventListener('mouseenter', () => {
            const hoverValue = Number(btn.dataset.reviewStar) || 0;
            stars.forEach((item) => {
                item.classList.toggle('is-hover', (Number(item.dataset.reviewStar) || 0) <= hoverValue);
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

    jumpLink?.addEventListener('click', (event) => {
        event.preventDefault();
        openIntroReviewsModal();
    });

    modalCloseBtn?.addEventListener('click', closeIntroReviewsModal);
    modal?.addEventListener('click', (event) => {
        if (event.target === modal) closeIntroReviewsModal();
    });
    document.addEventListener('keydown', (event) => {
        if (!modalOpen) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            closeIntroReviewsModal();
            return;
        }
        const target = event.target;
        const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''));
        if (!typing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) event.stopPropagation();
    }, true);

    function updateOverlayControls() {
        const inReviews = section.getBoundingClientRect().top <= window.innerHeight * 0.45;
        document.body.classList.toggle('intro-reviews-inview', inReviews);
    }
    window.addEventListener('scroll', updateOverlayControls, { passive: true });
    window.addEventListener('resize', updateOverlayControls);
    updateOverlayControls();

    if (nameInput && !nameInput.value.trim()) nameInput.value = defaultDisplayName();
    renderSummary();
    renderList();
    loadReviews();
})();
