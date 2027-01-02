(async function initSubscriptionPage() {
    const PENDING_CHECKOUT_KEY = 'loverel_pending_checkout_v1';
    const POLL_ATTEMPTS = 8;
    const POLL_DELAY_MS = 2500;
    const PLAN_ORDER = ['yearly', 'lifetime'];
    const DEFAULT_PLANS = PLAN_ORDER.map((id) => {
        const meta = getKeepsakePlanMeta(id);
        return {
            id,
            duration: id,
            days: meta ? meta.days : 0,
            lifetime: Boolean(meta && meta.lifetime),
            label: meta ? meta.label : id,
            paypal: null,
            paymongo: null,
            manual: null
        };
    });

    const bootParams = new URLSearchParams(window.location.search);
    const bootEmbedded = bootParams.get('embed') === '1';

    // The rewind paywall embeds this page in a modal iframe; without a session, send the top
    // window to Login and come back to the keepsake with the subscription form reopened.
    function redirectEmbeddedToLogin() {
        if (!bootEmbedded) return false;
        let topWindow = null;
        try { if (window.top && window.top !== window.self) topWindow = window.top; } catch {}
        if (!topWindow) return false;
        const keepsakeId = String(bootParams.get('keepsake') || bootParams.get('keepsakeId') || bootParams.get('id') || '').trim();
        const plan = String(bootParams.get('plan') || bootParams.get('duration') || '').toLowerCase();
        const target = typeof buildRewindPayUrl === 'function'
            ? buildRewindPayUrl(keepsakeId, plan, bootParams.get('renew') === '1')
            : '';
        if (target) setPostAuthRedirect(target);
        try {
            topWindow.location.replace(new URL('../Login/', window.location.href).href);
            return true;
        } catch {
            return false;
        }
    }

    const saved = getStoredSession();
    if (!saved || saved.expiredRemote) {
        if (saved && saved.expiredRemote) {
            try { localStorage.removeItem(SESSION_KEY); } catch {}
            updateRegistryRemoteSession(saved.email, null);
        }
        if (!redirectEmbeddedToLogin()) setPostAuthRedirect(window.location.pathname + window.location.search);
        window.location.replace('../Login/');
        return;
    }
    const username = saved.email;
    if (!hasCompletedOnboarding(username)) {
        if (bootEmbedded) {
            let topWindow = null;
            try { if (window.top && window.top !== window.self) topWindow = window.top; } catch {}
            if (topWindow) {
                try { topWindow.location.replace(new URL('../Intro/', window.location.href).href); return; } catch {}
            }
        }
        setPostAuthRedirect(window.location.pathname + window.location.search);
        window.location.replace('../Intro/');
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const embedded = params.get('embed') === '1';
    if (embedded) document.body.classList.add('sub-embedded');
    let selectedKeepsakeId = String(params.get('keepsake') || params.get('keepsakeId') || params.get('id') || '').trim();
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(selectedKeepsakeId)) selectedKeepsakeId = '';
    let selectedDuration = normalizeKeepsakePlanId(params.get('plan') || params.get('duration') || '') || '';
    let autoPickedPlan = Boolean(selectedDuration);
    if (!selectedDuration) selectedDuration = 'yearly';
    const rawPkgParam = Math.floor(Number(params.get('pkg') || params.get('photoPackage') || params.get('photos') || 0));
    let selectedPackage = KEEPSAKE_PHOTO_PACKAGES.includes(rawPkgParam) ? rawPkgParam : 0;
    let packageExplicit = selectedPackage > 0;
    let keepsakePhotoCount = 0;
    let packageVerifyTarget = 0;
    let packageBusy = false;

    function getSelectedPackage() {
        return normalizeKeepsakePhotoPackage(selectedPackage, DEFAULT_KEEPSAKE_PHOTO_PACKAGE);
    }

    const el = {
        notice: document.getElementById('subNotice'),
        packageInfo: document.getElementById('subPackageInfo'),
        packageBtns: Array.from(document.querySelectorAll('[data-photo-package]')),
        packagePriceEls: Array.from(document.querySelectorAll('[data-package-price]')),
        packageVerify: document.getElementById('subPackageVerify'),
        packageVerifyTitle: document.getElementById('subPackageVerifyTitle'),
        packageVerifyText: document.getElementById('subPackageVerifyText'),
        packageVerifyCancelBtn: document.getElementById('subPackageVerifyCancelBtn'),
        packageVerifyGoBtn: document.getElementById('subPackageVerifyGoBtn'),
        durationBtns: Array.from(document.querySelectorAll('[data-plan-duration]')),
        planPriceEls: Array.from(document.querySelectorAll('[data-plan-price]')),
        selectedTitle: document.getElementById('subSelectedPlanTitle'),
        selectedPrice: document.getElementById('subSelectedPlanPrice'),
        selectedNote: document.getElementById('subSelectedPlanNote'),
        paypalBtn: document.getElementById('paypalCheckoutBtn'),
        paypalPrice: document.getElementById('paypalPriceLabel'),
        paymongoBtn: document.getElementById('paymongoCheckoutBtn'),
        paymongoPrice: document.getElementById('paymongoPriceLabel'),
        manualBtn: document.getElementById('manualCheckoutBtn'),
        manualPrice: document.getElementById('manualPriceLabel'),
        manualPanel: document.getElementById('manualCheckoutPanel'),
        manualPanelAmount: document.getElementById('manualPanelAmount'),
        manualCancelBtn: document.getElementById('manualCancelBtn'),
        manualQrImg: document.getElementById('manualQrImg'),
        manualQrMissing: document.getElementById('manualQrMissing'),
        manualQrOpenLink: document.getElementById('manualQrOpenLink'),
        manualQrDownloadBtn: document.getElementById('manualQrDownloadBtn'),
        manualAccountName: document.getElementById('manualAccountName'),
        manualAccountHandle: document.getElementById('manualAccountHandle'),
        manualPanelNote: document.getElementById('manualPanelNote'),
        manualFormBox: document.getElementById('manualFormBox'),
        manualPendingBox: document.getElementById('manualPendingBox'),
        manualFormPlan: document.getElementById('manualFormPlan'),
        manualFormAmount: document.getElementById('manualFormAmount'),
        manualSenderName: document.getElementById('manualSenderName'),
        manualWalletRef: document.getElementById('manualWalletRef'),
        manualFieldError: document.getElementById('manualFieldError'),
        manualSubmitBtn: document.getElementById('manualSubmitBtn'),
        manualPendingRef: document.getElementById('manualPendingRef'),
        manualPendingAmount: document.getElementById('manualPendingAmount'),
        hint: document.getElementById('subCheckoutHint'),
        giftOpenBtn: document.getElementById('subGiftOpenBtn'),
        giftModal: document.getElementById('subGiftModal'),
        giftCloseBtn: document.getElementById('subGiftCloseBtn'),
        giftCancelBtn: document.getElementById('subGiftCancelBtn'),
        giftForm: document.getElementById('subGiftForm'),
        giftInput: document.getElementById('subGiftInput'),
        giftSubmitBtn: document.getElementById('subGiftSubmitBtn'),
        giftError: document.getElementById('subGiftError')
    };

    let subscription = readSubscriptionCache(username);
    let statusLoaded = Boolean(subscription);
    let busy = false;
    let refreshing = false;
    let verifying = false;
    let pendingInitialKeepsakeLookup = false;
    let manualPanelOpen = false;
    let manualAutoOpenedRef = '';
    let manualFormBusy = false;
    let manualError = '';
    let manualDismissedPendingRef = '';
    let manualPollTimer = null;
    let giftBusy = false;
    let giftError = '';
    let giftModalOpen = false;
    const MANUAL_POLL_MS = 3500;
    const GIFT_ALPHABET_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

    function readPending() {
        try {
            const raw = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || !parsed.provider) return null;
            return parsed;
        } catch {
            return null;
        }
    }
    function writePending(pending) {
        try { sessionStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(pending)); } catch {}
    }
    function clearPending() {
        try { sessionStorage.removeItem(PENDING_CHECKOUT_KEY); } catch {}
    }
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function escapeText(value) {
        return String(value).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }

    function showNotice(message, tone = 'info') {
        if (!el.notice) return;
        el.notice.classList.remove('hidden', 'sub-notice--success', 'sub-notice--error', 'sub-notice--info', 'sub-notice--pending');
        el.notice.classList.add(`sub-notice--${tone}`);
        el.notice.textContent = message;
    }

    // PayPal/PayMongo refuse to load inside an iframe, so embedded checkout navigates the top window.
    function navigateTop(url) {
        let target = null;
        try {
            if (window.top && window.top !== window.self) target = window.top;
        } catch {}
        try {
            (target || window).location.href = url;
        } catch {
            window.location.href = url;
        }
    }

    function notifyParentUnlocked(keepsakeId, message) {
        if (!embedded) return false;
        try {
            if (window.parent && window.parent !== window.self) {
                window.parent.postMessage({
                    type: 'loverel-checkout-unlocked',
                    keepsakeId: String(keepsakeId || selectedKeepsakeId || ''),
                    message: String(message || '')
                }, window.location.origin);
                return true;
            }
        } catch {}
        return false;
    }

    function postToParent(payload) {
        if (!embedded) return false;
        try {
            if (window.parent && window.parent !== window.self) {
                window.parent.postMessage(payload, window.location.origin);
                return true;
            }
        } catch {}
        return false;
    }

    function notifyParentPackageApplied(keepsakeId, pkg, photoCount, trimmedCount, savedAt) {
        return postToParent({
            type: 'loverel-package-applied',
            keepsakeId: String(keepsakeId || selectedKeepsakeId || ''),
            photoPackage: pkg,
            photoCount: photoCount,
            trimmedCount: trimmedCount,
            savedAt: String(savedAt || '')
        });
    }

    function notifyParentGoToStep5(keepsakeId, pkg) {
        return postToParent({
            type: 'loverel-go-to-step5-for-package',
            keepsakeId: String(keepsakeId || selectedKeepsakeId || ''),
            photoPackage: pkg
        });
    }

    function readCheckoutOrigin() {
        try {
            return String(sessionStorage.getItem(CHECKOUT_ORIGIN_KEY) || '').trim();
        } catch {
            return '';
        }
    }

    function clearCheckoutOrigin() {
        try { sessionStorage.removeItem(CHECKOUT_ORIGIN_KEY); } catch {}
    }

    function hasCheckoutOrigin(keepsakeId) {
        const originId = readCheckoutOrigin();
        if (!originId) return false;
        return !keepsakeId || originId === String(keepsakeId).trim();
    }

    function getCheckoutReturnTargetFor(keepsakeId) {
        const target = getCheckoutReturnTarget();
        if (!target) return '';
        try {
            const url = new URL(target, window.location.origin);
            const targetId = String(url.searchParams.get('id') || url.searchParams.get('share') || '').trim();
            const currentId = String(keepsakeId || '').trim();
            // Ignore a stale viewer return target left over from a different keepsake.
            if (currentId && targetId && targetId !== currentId) return '';
            return target;
        } catch {
            return '';
        }
    }

    // After an unlock: hand control back to the Studio popup (embedded), return to the rewind
    // keepsake when checkout was opened from its paywall, or return to the Studio Step 7 preview
    // when checkout was opened from it so the buyer can download the QR and share the link right away.
    function goToStudioPreview(keepsakeId, message, delayMs = 1500) {
        const id = String(keepsakeId || selectedKeepsakeId || '').trim();
        if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return false;
        if (embedded) {
            markReviewPromptPending();
            clearCheckoutOrigin();
            clearCheckoutReturnTarget();
            return notifyParentUnlocked(id, message);
        }
        if (hasCheckoutOrigin(id)) {
            markReviewPromptPending();
            clearCheckoutOrigin();
            clearCheckoutReturnTarget();
            setTimeout(() => {
                window.location.href = `../Studio/?preview=1&fromCheckout=1&keepsake=${encodeURIComponent(id)}`;
            }, delayMs);
            return true;
        }
        const returnTarget = getCheckoutReturnTargetFor(id);
        if (returnTarget) {
            markReviewPromptPending();
            clearCheckoutOrigin();
            clearCheckoutReturnTarget();
            setTimeout(() => {
                window.location.href = returnTarget;
            }, delayMs);
            return true;
        }
        return false;
    }

    function formatDate(ts) {
        const d = new Date(Number(ts));
        if (!Number.isFinite(d.getTime())) return '';
        try {
            return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        } catch {
            return d.toDateString();
        }
    }

    function formatDateTime(ts) {
        const d = new Date(Number(ts));
        if (!Number.isFinite(d.getTime())) return '';
        try {
            return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        } catch {
            return d.toDateString();
        }
    }

    function formatPhp(cents) {
        const value = Number(cents);
        if (!Number.isFinite(value)) return '—';
        return `₱${(value / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
    }

    function formatPrice(provider, price) {
        if (!price) return '—';
        const currency = String(price.currency || '').toUpperCase();
        if (provider === 'paymongo' || provider === 'manual') {
            const cents = price.amountCents !== undefined ? Number(price.amountCents) : Number(price.amount);
            if (!Number.isFinite(cents)) return '—';
            return `${formatPhp(cents)} ${currency || 'PHP'}`.trim();
        }
        const amount = Number(price.amount);
        if (!Number.isFinite(amount)) return '—';
        const prefix = currency === 'USD' ? '$' : '';
        return `${prefix}${amount.toFixed(2)} ${currency}`.trim();
    }

    function getPricingPayload() {
        const pricing = subscription && subscription.pricing ? subscription.pricing : null;
        return normalizeKeepsakePricingPayload(pricing);
    }

    function formatDualPrice(plan) {
        if (!plan) return '—';
        const parts = [];
        const usd = plan.paypal ? Number(plan.paypal.amount) : NaN;
        const php = plan.manual
            ? Number(plan.manual.amountCents !== undefined ? plan.manual.amountCents : plan.manual.amount)
            : NaN;
        if (Number.isFinite(usd) && usd > 0) parts.push(formatKeepsakeUsd(usd));
        if (Number.isFinite(php) && php > 0) parts.push(formatKeepsakePhpCents(php));
        return parts.join(' · ') || '—';
    }

    function syncPackageFromSubscription() {
        const previousPackage = getSelectedPackage();
        const selected = subscription && subscription.selectedKeepsake && typeof subscription.selectedKeepsake === 'object'
            ? subscription.selectedKeepsake
            : null;
        if (selected) {
            selectedPackage = normalizeKeepsakePhotoPackage(
                selected.photoPackage ?? subscription.pricingPackage ?? selectedPackage,
                getSelectedPackage()
            );
            keepsakePhotoCount = Math.max(0, Math.floor(Number(selected.photoCount) || 0));
            packageExplicit = true;
        } else if (subscription && subscription.pricingPackage !== undefined) {
            selectedPackage = normalizeKeepsakePhotoPackage(subscription.pricingPackage, getSelectedPackage());
            packageExplicit = true;
        }
        const resolvedPackage = getSelectedPackage();
        if (resolvedPackage !== previousPackage) packageVerifyTarget = 0;
        if (packageVerifyTarget && packageVerifyTarget <= resolvedPackage) packageVerifyTarget = 0;
    }

    function getPackagePriceLabel(pkg, planId) {
        const price = getKeepsakePackagePrices(getPricingPayload(), pkg, planId);
        return `${formatKeepsakePhpCents(price.php)} · ${formatKeepsakeUsd(price.paypal)}`;
    }

    function trimStoredStateForPackage(stateObj, pkg) {
        if (!stateObj || typeof stateObj !== 'object') return false;
        let changed = false;
        if (Array.isArray(stateObj.memories) && stateObj.memories.length > pkg) {
            stateObj.memories = stateObj.memories.slice(0, pkg);
            changed = true;
        }
        if (stateObj.photoPackage !== pkg) {
            stateObj.photoPackage = pkg;
            changed = true;
        }
        return changed;
    }

    function applyPackageToLocalStorage(keepsakeId, pkg, savedAt) {
        const id = String(keepsakeId || '').trim();
        if (!id || !KEEPSAKE_PHOTO_PACKAGES.includes(pkg)) return;
        const matches = (shareId) => String(shareId || '').trim() === id;
        try {
            const key = `loverel_user_data_v1_${username.toLowerCase()}`;
            const raw = localStorage.getItem(key);
            if (raw) {
                const record = JSON.parse(raw);
                if (record && typeof record === 'object') {
                    let changed = false;
                    if (record.state && typeof record.state === 'object' && matches(record.shareId)) {
                        if (trimStoredStateForPackage(record.state, pkg)) changed = true;
                    }
                    if (record.modes && typeof record.modes === 'object') {
                        Object.values(record.modes).forEach((slot) => {
                            if (slot && typeof slot === 'object' && slot.state && typeof slot.state === 'object' && matches(slot.shareId)) {
                                if (trimStoredStateForPackage(slot.state, pkg)) changed = true;
                            }
                        });
                    }
                    if (changed) {
                        if (savedAt) record.savedAt = savedAt;
                        localStorage.setItem(key, JSON.stringify(record));
                    }
                }
            }
        } catch {}
        try {
            const shareKey = `loverel_share_${id}`;
            const rawShare = localStorage.getItem(shareKey);
            if (rawShare) {
                const payload = JSON.parse(rawShare);
                if (payload && typeof payload === 'object') {
                    let changed = false;
                    if (Array.isArray(payload.m) && payload.m.length > pkg) {
                        payload.m = payload.m.slice(0, pkg);
                        changed = true;
                    }
                    if (payload.pk !== pkg) {
                        payload.pk = pkg;
                        changed = true;
                    }
                    if (changed) localStorage.setItem(shareKey, JSON.stringify(payload));
                }
            }
        } catch {}
    }

    function getProviders() {
        const p = subscription && subscription.providers;
        return {
            paypal: Boolean(p && p.paypal),
            paymongo: Boolean(p && p.paymongo),
            manual: Boolean(p && p.manual)
        };
    }

    function getManualWallet() {
        const manual = subscription && subscription.manual;
        const wallets = manual && Array.isArray(manual.wallets) ? manual.wallets : [];
        return wallets.find((w) => w && w.id === 'qrph') || wallets[0] || null;
    }

    function resolveManualQrUrl(wallet) {
        if (!wallet) return '';
        if (wallet.qrPath && getApiBase()) return `${getApiBase()}${wallet.qrPath}`;
        if (wallet.qrStatic) {
            try { return new URL(wallet.qrStatic, window.location.href).href; } catch { return ''; }
        }
        return '';
    }

    function manualQrFilename(qrUrl) {
        const match = /\.(png|jpe?g|webp)(?:[?#]|$)/i.exec(String(qrUrl || ''));
        const ext = match ? match[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
        return `lovereel-qrph.${ext}`;
    }

    // Saves the QR Ph image to the buyer's device; falls back to opening it in a new tab
    // when the browser blocks the cross-origin fetch.
    async function downloadManualQr() {
        const qrUrl = resolveManualQrUrl(getManualWallet());
        if (!qrUrl || !el.manualQrDownloadBtn || el.manualQrDownloadBtn.disabled) return;
        const btn = el.manualQrDownloadBtn;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Preparing…';
        try {
            let href = qrUrl;
            let revoke = false;
            try {
                const res = await fetch(qrUrl, { credentials: 'omit' });
                if (!res.ok) throw new Error('qr_fetch_' + res.status);
                const blob = await res.blob();
                if (!blob || !blob.size) throw new Error('qr_empty');
                href = URL.createObjectURL(blob);
                revoke = true;
            } catch {
                href = qrUrl;
            }
            const a = document.createElement('a');
            a.href = href;
            a.download = manualQrFilename(qrUrl);
            if (!revoke) a.target = '_blank';
            a.rel = 'noopener';
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            a.remove();
            if (revoke) setTimeout(() => URL.revokeObjectURL(href), 4000);
        } finally {
            btn.disabled = false;
            btn.textContent = original;
        }
    }

    function getManualOrder() {
        if (!selectedKeepsakeId || !subscription) return null;
        const map = subscription.manualOrders && typeof subscription.manualOrders === 'object' ? subscription.manualOrders : {};
        const order = map[selectedKeepsakeId];
        return order && typeof order === 'object' ? order : null;
    }

    function isManualPending() {
        const order = getManualOrder();
        return Boolean(order && order.status === 'pending');
    }

    function manualOrderSignature() {
        const order = getManualOrder();
        return order ? `${order.orderRef || ''}:${order.status || ''}` : '';
    }

    function setManualError(message) {
        manualError = String(message || '');
    }

    function normalizeGiftCodeInput(raw) {
        let compact = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (compact.startsWith('LRGIFT')) compact = compact.slice(6);
        else if (compact.startsWith('GIFT')) compact = compact.slice(4);
        if (!GIFT_ALPHABET_PATTERN.test(compact)) return '';
        return `LRGIFT-${compact.slice(0, 4)}-${compact.slice(4)}`;
    }

    function setGiftError(message) {
        giftError = String(message || '');
    }

    function getLocalShareId() {
        try {
            const raw = localStorage.getItem(`loverel_user_data_v1_${username.toLowerCase()}`);
            if (!raw) return '';
            const parsed = JSON.parse(raw);
            const id = String((parsed && parsed.shareId) || '').trim();
            return /^[A-Za-z0-9_-]{4,40}$/.test(id) ? id : '';
        } catch {
            return '';
        }
    }

    async function fetchAccountShareId() {
        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) return '';
        const res = await apiRequest('/keepsakes/me', { token: remote.token });
        if (res.ok && res.data && typeof res.data === 'object') {
            const id = String(res.data.shareId || '').trim();
            if (/^[A-Za-z0-9_-]{4,40}$/.test(id)) return id;
        }
        return '';
    }

    async function ensureSelectedKeepsake() {
        if (selectedKeepsakeId) return selectedKeepsakeId;
        const localId = getLocalShareId();
        if (localId) {
            selectedKeepsakeId = localId;
            return selectedKeepsakeId;
        }
        if (pendingInitialKeepsakeLookup) return '';
        pendingInitialKeepsakeLookup = true;
        try {
            const remoteId = await fetchAccountShareId();
            if (remoteId && !selectedKeepsakeId) selectedKeepsakeId = remoteId;
        } catch {
        } finally {
            pendingInitialKeepsakeLookup = false;
        }
        return selectedKeepsakeId;
    }

    function getSelectedEntitlement() {
        return getKeepsakeEntitlement(subscription, selectedKeepsakeId);
    }

    function getPlanCatalog() {
        const serverPlans = subscription && Array.isArray(subscription.plans) ? subscription.plans : [];
        const serverById = {};
        serverPlans.forEach((plan) => {
            if (!plan || typeof plan !== 'object') return;
            const pid = normalizeKeepsakePlanId(plan.id || plan.duration);
            if (pid) serverById[pid] = plan;
        });
        const pricing = getPricingPayload();
        const pkg = getSelectedPackage();
        return DEFAULT_PLANS.map((fallback) => {
            const server = serverById[fallback.id] || null;
            const matrixPrice = getKeepsakePackagePrices(pricing, pkg, fallback.id);
            const paypalCurrency = (server && server.paypal && server.paypal.currency) || 'USD';
            const serverDays = server ? Number(server.days) : 0;
            return {
                id: fallback.id,
                duration: fallback.id,
                days: fallback.lifetime ? 0 : (serverDays > 0 ? serverDays : fallback.days),
                lifetime: fallback.lifetime,
                label: String((server && server.label) || fallback.label),
                photoPackage: pkg,
                paypal: { amount: matrixPrice.paypal, currency: paypalCurrency },
                paymongo: { amountCents: matrixPrice.php, currency: 'PHP' },
                manual: { amountCents: matrixPrice.php, currency: 'PHP' }
            };
        });
    }

    function getSelectedPlan(catalog) {
        const list = catalog || getPlanCatalog();
        return list.find((plan) => plan.id === selectedDuration) || list[0];
    }

    function describeCheckoutError(code, res) {
        switch (code) {
            case 'provider_not_configured':
                return 'That payment method is unavailable right now. Please choose another payment option or try again later.';
            case 'provider_unavailable':
                return 'The payment provider could not be reached right now. Please try again in a moment.';
            case 'invalid_provider':
                return 'That payment method is not supported.';
            case 'invalid_plan':
                return 'That plan is no longer available. Please pick a plan again and retry.';
            case 'keepsake_required':
                return 'Choose the keepsake you want to unlock first — open it in Studio and tap Unlock or Renew.';
            case 'keepsake_not_owned':
                return 'That keepsake belongs to another account. Open your own keepsake in Studio and subscribe from there.';
            case 'keepsake_already_lifetime':
                return 'This keepsake is already unlocked for life — no renewal is needed.';
            case 'keepsake_entitlements_unavailable':
                return 'We could not check this keepsake\'s plan right now. Please try again in a moment.';
            case 'keepsake_not_found':
                return 'This keepsake could not be found on the server anymore. Open it in Studio and try again.';
            case 'invalid_photo_package':
                return 'Choose a 3, 5, or 10 photo package.';
            case 'keepsake_package_too_large':
                return 'Go back to Step 5 and add more photos before choosing a bigger photo package.';
            case 'keepsake_photos_exceed_package':
                return 'This keepsake has more photos than the selected package allows. Remove extra photos or pick a bigger package.';
            case 'manual_not_configured':
                return 'QR Ph payment is unavailable right now. Please choose another payment method or try again later.';
            case 'invalid_sender_name':
                return 'Enter the name shown on your GCash / Maya / bank account.';
            case 'invalid_wallet_ref':
                return 'Enter the payment reference number from your receipt (4–40 letters, numbers, or dashes).';
            case 'too_many_requests':
                return 'Too many payment submissions in a short time. Please wait a bit or contact the seller.';
            case 'manual_tables_unavailable':
                return 'QR Ph payment is unavailable right now. Please choose another payment method or try again later.';
            case 'invalid_gift_code':
            case 'gift_code_required':
                return 'Enter a valid gift code like LRGIFT-XXXX-XXXX.';
            case 'gift_not_found':
                return "That gift code wasn't found. Check the code and try again.";
            case 'gift_already_used':
                return 'That gift code has already been redeemed. Each gift code is single-use.';
            case 'gift_revoked':
                return 'That gift code was cancelled by the seller and can no longer be redeemed.';
            case 'invalid_gift_plan':
                return 'That gift code is not usable right now. Please contact the seller.';
            case 'gift_tables_unavailable':
                return 'Gift code redemption is unavailable right now. Please try again in a moment.';
            case 'invalid_session':
            case 'invalid_token':
            case 'unauthorized':
                return 'Your cloud session expired — please log back in and try again.';
            default:
                if (res && res.status === 401) return 'Your cloud session expired — please log back in and try again.';
                if (res && res.network) return "Can't reach the payment server. Check your connection and try again.";
                if (res && res.data && typeof res.data.message === 'string' && res.data.message) return res.data.message;
                return 'Could not complete that request. Please try again.';
        }
    }

    function render() {
        const catalog = getPlanCatalog();
        const selectedPlan = getSelectedPlan(catalog);
        selectedDuration = selectedPlan.id;
        const ent = getSelectedEntitlement();
        const providers = getProviders();
        const remoteReady = Boolean(getApiBase() && getRemoteSession(username));
        const locked = busy || verifying || refreshing || giftBusy || packageBusy;
        const hasKeepsake = Boolean(selectedKeepsakeId);
        if (document.body) {
            document.body.dataset.subState = verifying ? 'verifying' : (locked ? 'busy' : (statusLoaded ? 'ready' : 'loading'));
        }

        const packageCount = getSelectedPackage();
        const verifyPkg = KEEPSAKE_PHOTO_PACKAGES.includes(packageVerifyTarget) && packageVerifyTarget > packageCount
            ? packageVerifyTarget
            : 0;
        if (el.packageInfo) {
            if (!hasKeepsake) {
                el.packageInfo.textContent = `Open or create a keepsake in Studio first — prices below are for the default ${packageCount}-photo package until a keepsake is selected.`;
            } else if (!statusLoaded) {
                el.packageInfo.textContent = 'Checking this keepsake\'s photo package…';
            } else {
                const countText = keepsakePhotoCount > 0
                    ? ` · ${keepsakePhotoCount} photo${keepsakePhotoCount === 1 ? '' : 's'} in this keepsake`
                    : '';
                el.packageInfo.textContent = `Photo package: ${packageCount} photos${countText}. Prices below are for this keepsake's ${packageCount}-photo package.`;
            }
        }

        el.packageBtns.forEach((btn) => {
            const pkg = normalizeKeepsakePhotoPackage(btn.dataset.photoPackage, packageCount);
            const on = pkg === packageCount;
            btn.classList.toggle('is-selected', on);
            btn.setAttribute('aria-pressed', String(on));
            btn.disabled = locked;
        });
        el.packagePriceEls.forEach((node) => {
            const pkg = Math.floor(Number(node.dataset.packagePrice || 0));
            if (!KEEPSAKE_PHOTO_PACKAGES.includes(pkg)) return;
            node.textContent = getPackagePriceLabel(pkg, selectedDuration);
        });
        if (el.packageVerify) {
            el.packageVerify.classList.toggle('hidden', !verifyPkg);
            if (verifyPkg) {
                if (el.packageVerifyTitle) {
                    el.packageVerifyTitle.textContent = `Go back to Step 5 to use the ${verifyPkg}-photo package`;
                }
                if (el.packageVerifyText) {
                    const countText = keepsakePhotoCount > 0
                        ? `${keepsakePhotoCount} photo${keepsakePhotoCount === 1 ? '' : 's'} added so far`
                        : 'no photos added yet';
                    el.packageVerifyText.textContent = `This keepsake currently uses the ${packageCount}-photo package with ${countText}. To switch to ${verifyPkg} photos, go back to Step 5, add the extra photos there, and choose the ${verifyPkg}-photo package before checkout.`;
                }
                if (el.packageVerifyCancelBtn) el.packageVerifyCancelBtn.disabled = locked;
                if (el.packageVerifyGoBtn) el.packageVerifyGoBtn.disabled = locked;
            }
        }

        el.durationBtns.forEach((btn) => {
            const on = btn.dataset.planDuration === selectedDuration;
            btn.classList.toggle('is-selected', on);
            btn.setAttribute('aria-pressed', String(on));
            btn.disabled = locked;
        });
        el.planPriceEls.forEach((node) => {
            const pid = normalizeKeepsakePlanId(node.dataset.planPrice || '');
            const plan = catalog.find((item) => item.id === pid);
            if (plan) node.textContent = formatDualPrice(plan);
        });

        if (el.selectedTitle) {
            el.selectedTitle.textContent = selectedPlan.lifetime
                ? 'Lifetime · viewable forever'
                : `${selectedPlan.label} · ${selectedPlan.days} days access`;
        }
        if (el.selectedPrice) {
            el.selectedPrice.textContent = formatDualPrice(selectedPlan);
        }
        if (el.selectedNote) {
            if (!hasKeepsake) {
                el.selectedNote.textContent = 'No keepsake selected yet. Open the keepsake you want to unlock in Studio first.';
            } else if (selectedPlan.lifetime) {
                if (ent.lifetime) el.selectedNote.textContent = 'This keepsake is already unlocked for life — no need to pay again.';
                else if (ent.active) el.selectedNote.textContent = `Lifetime replaces this keepsake's ${ent.label} plan and removes its expiry date forever (${packageCount}-photo package price).`;
                else if (ent.expired) el.selectedNote.textContent = `Pay once to reactivate this keepsake forever — no watermark and no expiry on its QR code & link (${packageCount}-photo package).`;
                else el.selectedNote.textContent = `Pay once — this keepsake stays viewable forever, with no watermark and no QR/link expiry (${packageCount}-photo package).`;
            } else if (ent.lifetime) {
                el.selectedNote.textContent = 'This keepsake already has Lifetime access — no renewal is needed.';
            } else if (ent.active) {
                el.selectedNote.textContent = `This keepsake's ${ent.label} plan is active until ${formatDate(ent.until)}. Paying extends it by ${selectedPlan.days} days from that date at the same ${packageCount}-photo package price.`;
            } else if (ent.expired) {
                el.selectedNote.textContent = `Renew at the same ${packageCount}-photo package price — this keepsake's new ${selectedPlan.label} plan starts now and lasts ${selectedPlan.days} days.`;
            } else {
                el.selectedNote.textContent = `Unlocks watermark-free viewing for this keepsake (${packageCount}-photo package) for ${selectedPlan.days} days. When it ends, viewers can still open it with a renew popup.`;
            }
        }

        const manualWallet = getManualWallet();
        const manualAvailable = providers.manual && Boolean(manualWallet);
        const manualOrder = getManualOrder();
        const manualPending = Boolean(manualOrder && manualOrder.status === 'pending');
        const manualRejected = Boolean(manualOrder && manualOrder.status === 'rejected');
        const pendingRef = manualPending ? String(manualOrder.orderRef || '') : '';
        if (manualPending && manualAvailable && hasKeepsake && !ent.lifetime && pendingRef !== manualDismissedPendingRef) {
            if (!manualPanelOpen) manualAutoOpenedRef = pendingRef;
            manualPanelOpen = true;
        } else if (manualPanelOpen && manualAutoOpenedRef && (!manualPending || pendingRef !== manualAutoOpenedRef)) {
            manualPanelOpen = false;
            manualAutoOpenedRef = '';
        }
        if (!manualAvailable || ent.lifetime || !hasKeepsake || verifyPkg) {
            manualPanelOpen = false;
            manualAutoOpenedRef = '';
        }

        const payDisabled = locked || !remoteReady || !hasKeepsake || ent.lifetime || Boolean(verifyPkg);
        if (el.paypalBtn) el.paypalBtn.disabled = payDisabled || !providers.paypal;
        if (el.paymongoBtn) el.paymongoBtn.disabled = payDisabled || !providers.paymongo;
        if (el.manualBtn) el.manualBtn.disabled = payDisabled || !manualAvailable;
        if (el.paypalPrice) el.paypalPrice.textContent = providers.paypal ? formatPrice('paypal', selectedPlan.paypal) : 'Unavailable';
        if (el.paymongoPrice) el.paymongoPrice.textContent = providers.paymongo ? formatPrice('paymongo', selectedPlan.paymongo) : 'Unavailable';
        if (el.manualPrice) el.manualPrice.textContent = manualAvailable ? formatPrice('manual', selectedPlan.manual) : 'Unavailable';

        if (el.manualPanel) el.manualPanel.classList.toggle('hidden', !manualPanelOpen);
        if (el.manualFormBox) el.manualFormBox.classList.toggle('hidden', manualPending);
        if (el.manualPendingBox) el.manualPendingBox.classList.toggle('hidden', !manualPending);
        if (manualPanelOpen && manualAvailable && !ent.lifetime) {
            const manualAmountText = formatPhp(selectedPlan.manual && selectedPlan.manual.amountCents);
            const qrUrl = resolveManualQrUrl(manualWallet);
            if (el.manualPanelAmount) el.manualPanelAmount.textContent = manualAmountText;
            if (el.manualFormAmount) el.manualFormAmount.textContent = manualAmountText;
            if (el.manualPendingAmount) el.manualPendingAmount.textContent = formatPhp(manualOrder && manualOrder.amount);
            if (el.manualPendingRef) el.manualPendingRef.textContent = String((manualOrder && manualOrder.orderRef) || '—');
            if (el.manualFormPlan) {
                el.manualFormPlan.textContent = selectedPlan.lifetime
                    ? `Lifetime · ${packageCount} photos · keepsake ${selectedKeepsakeId}`
                    : `${selectedPlan.label} · ${selectedPlan.days} days · ${packageCount} photos · keepsake ${selectedKeepsakeId}`;
            }
            if (el.manualQrImg) {
                if (qrUrl) {
                    if (el.manualQrImg.getAttribute('src') !== qrUrl) el.manualQrImg.setAttribute('src', qrUrl);
                    el.manualQrImg.classList.remove('hidden');
                } else {
                    el.manualQrImg.removeAttribute('src');
                    el.manualQrImg.classList.add('hidden');
                }
            }
            if (el.manualQrMissing) el.manualQrMissing.classList.toggle('hidden', Boolean(qrUrl));
            if (el.manualQrOpenLink) {
                el.manualQrOpenLink.classList.toggle('hidden', !qrUrl);
                if (qrUrl) el.manualQrOpenLink.setAttribute('href', qrUrl);
            }
            if (el.manualQrDownloadBtn) el.manualQrDownloadBtn.classList.toggle('hidden', !qrUrl);
            if (el.manualAccountName) el.manualAccountName.textContent = String(manualWallet.accountName || manualWallet.label || 'QR Ph');
            if (el.manualAccountHandle) el.manualAccountHandle.textContent = String(manualWallet.accountHandle || '');
            if (el.manualPanelNote) el.manualPanelNote.textContent = String(manualWallet.note || '');

            const formLocked = locked || manualFormBusy || !remoteReady || manualPending;
            if (el.manualSenderName) el.manualSenderName.disabled = formLocked;
            if (el.manualWalletRef) el.manualWalletRef.disabled = formLocked;
            if (el.manualSubmitBtn) {
                el.manualSubmitBtn.disabled = formLocked;
                el.manualSubmitBtn.textContent = manualFormBusy ? 'Submitting…' : "I've sent the payment — notify seller";
            }
            let errorText = manualPending ? '' : manualError;
            if (!errorText && manualRejected) {
                const ref = String(manualOrder.orderRef || '');
                const note = manualOrder.adminNote ? ` (${manualOrder.adminNote})` : '';
                errorText = `Order ${ref} could not be verified${note}. Check your reference number and submit again, or contact the seller.`;
            }
            if (el.manualFieldError) {
                el.manualFieldError.textContent = errorText;
                el.manualFieldError.classList.toggle('hidden', !errorText);
            }
        }
        syncManualPolling();

        const giftDisabled = giftBusy || locked || !remoteReady || !hasKeepsake || ent.lifetime || !statusLoaded || Boolean(verifyPkg);
        if (giftModalOpen && (!remoteReady || !hasKeepsake || ent.lifetime || !statusLoaded || verifyPkg)) {
            giftModalOpen = false;
            setGiftError('');
        }
        if (el.giftOpenBtn) {
            el.giftOpenBtn.disabled = giftDisabled;
        }
        if (el.giftModal) {
            el.giftModal.classList.toggle('hidden', !giftModalOpen);
            if (giftModalOpen && el.giftModal.parentElement !== document.body) {
                document.body.appendChild(el.giftModal);
            }
        }
        document.body.classList.toggle('sub-gift-modal-open', giftModalOpen);
        if (el.giftInput) el.giftInput.disabled = giftDisabled;
        if (el.giftSubmitBtn) {
            el.giftSubmitBtn.disabled = giftDisabled;
            el.giftSubmitBtn.textContent = giftBusy ? 'Redeeming…' : 'Redeem gift code';
        }
        if (el.giftError) {
            el.giftError.textContent = giftError;
            el.giftError.classList.toggle('hidden', !giftError);
        }

        if (el.hint) {
            let hintText = '';
            if (verifying) {
                hintText = 'Waiting for the payment provider to confirm. This page updates automatically.';
            } else if (!remoteReady) {
                hintText = 'Cloud sign-in is required to purchase a keepsake plan. Log out and log back in with an internet connection.';
            } else if (!statusLoaded) {
                hintText = 'Checking which payment methods are available…';
            } else if (!hasKeepsake) {
                hintText = 'Open the keepsake you want to unlock in Studio (Step 7 → Unlock this keepsake), or use the Renew button from its expired page.';
            } else if (verifyPkg) {
                hintText = `Add more photos in Step 5 before switching to the ${verifyPkg}-photo package. Payment is paused until you go back to Step 5.`;
            } else if (!providers.paypal && !providers.paymongo && !providers.manual) {
                hintText = 'No payment method is enabled right now. Please contact the seller or try again later.';
            } else if (ent.lifetime) {
                hintText = 'This keepsake already has Lifetime access. Start a new keepsake in Studio if you want to subscribe another result.';
            } else if (manualPending) {
                hintText = `Order ${manualOrder.orderRef} is waiting for the seller to verify your QR Ph payment. This page updates automatically once approved.`;
            } else if (ent.active && selectedPlan.lifetime) {
                hintText = 'Lifetime replaces this keepsake\'s current plan and removes its expiry date forever.';
            } else if (ent.active) {
                hintText = `This keepsake is active until ${formatDate(ent.until)}. Paying extends it by ${selectedPlan.days} days from its current end date — same price.`;
            } else if (ent.expired) {
                hintText = `Renewing charges the same price for ${selectedPlan.label} and reactivates this keepsake's QR & link from now.`;
            } else {
                hintText = `You're subscribing this keepsake only. ${selectedPlan.lifetime ? 'Lifetime never expires — pay once and it stays viewable forever.' : `Access lasts ${selectedPlan.days} days, then you can renew at the same price.`}`;
            }
            el.hint.textContent = hintText;
            el.hint.classList.toggle('hidden', !hintText);
        }
    }

    async function choosePackage(rawValue) {
        if (packageBusy || busy || verifying || refreshing || giftBusy) return;
        const currentPkg = getSelectedPackage();
        const nextPkg = normalizeKeepsakePhotoPackage(rawValue, currentPkg);
        if (nextPkg === currentPkg) {
            packageVerifyTarget = 0;
            setManualError('');
            render();
            return;
        }
        if (!selectedKeepsakeId) {
            showNotice('Choose the keepsake you want to unlock first — open it in Studio and tap Unlock or Renew.', 'error');
            return;
        }
        if (!statusLoaded) {
            showNotice('Still checking this keepsake\'s photo package — please try again in a moment.', 'info');
            return;
        }
        if (nextPkg > currentPkg) {
            packageVerifyTarget = nextPkg;
            manualPanelOpen = false;
            manualAutoOpenedRef = '';
            setManualError('');
            render();
            try { el.packageVerify?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
            return;
        }
        packageVerifyTarget = 0;
        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) {
            showNotice('Cloud sign-in is required to change the photo package. Log back in with an internet connection and try again.', 'error');
            return;
        }
        packageBusy = true;
        setManualError('');
        render();
        try {
            const res = await apiRequest('/subscription/package', {
                method: 'POST',
                token: remote.token,
                body: { keepsakeId: selectedKeepsakeId, photoPackage: nextPkg }
            });
            if (!res.ok || !res.data || !res.data.ok) {
                showNotice(describeCheckoutError(res.data && res.data.error, res), 'error');
                return;
            }
            const beforeCount = keepsakePhotoCount;
            const parsedCount = Math.floor(Number(res.data.photoCount));
            const nextCount = Number.isFinite(parsedCount) && parsedCount >= 0
                ? Math.min(parsedCount, nextPkg)
                : Math.min(beforeCount || nextPkg, nextPkg);
            const trimmedCount = Math.max(0, Math.floor(Number(res.data.trimmedCount) || 0)) || Math.max(0, (beforeCount || 0) - nextCount);
            const savedAt = String(res.data.savedAt || new Date().toISOString());
            selectedPackage = nextPkg;
            packageExplicit = true;
            keepsakePhotoCount = nextCount;
            if (subscription) {
                if (subscription.selectedKeepsake && typeof subscription.selectedKeepsake === 'object') {
                    subscription.selectedKeepsake = {
                        ...subscription.selectedKeepsake,
                        photoPackage: nextPkg,
                        photoCount: nextCount
                    };
                }
                subscription.pricingPackage = nextPkg;
                if (username) writeSubscriptionCache(username, subscription);
            }
            try {
                const nextUrl = new URL(window.location.href);
                nextUrl.searchParams.set('pkg', String(nextPkg));
                history.replaceState(null, '', nextUrl.pathname + nextUrl.search + nextUrl.hash);
            } catch {}
            applyPackageToLocalStorage(selectedKeepsakeId, nextPkg, savedAt);
            notifyParentPackageApplied(selectedKeepsakeId, nextPkg, nextCount, trimmedCount, savedAt);
            const trimNote = trimmedCount > 0
                ? ` ${trimmedCount} extra photo${trimmedCount === 1 ? '' : 's'} hidden — only ${nextCount} photo${nextCount === 1 ? '' : 's'} remain in this keepsake.`
                : '';
            showNotice(`Photo package updated to ${nextPkg} photos — prices now use the ${nextPkg}-photo package.${trimNote}`, 'success');
        } catch {
            showNotice("Can't reach the payment server. Check your connection and try again.", 'error');
        } finally {
            packageBusy = false;
            render();
        }
    }

    function goToStep5ForPackage() {
        if (!KEEPSAKE_PHOTO_PACKAGES.includes(packageVerifyTarget)) return;
        const target = packageVerifyTarget;
        const id = String(selectedKeepsakeId || '').trim();
        packageVerifyTarget = 0;
        const url = `../Studio/?step=5&pkg=${target}`;
        if (embedded && id && notifyParentGoToStep5(id, target)) {
            showNotice(`Opening Step 5 so you can add more photos for the ${target}-photo package.`, 'info');
            render();
            return;
        }
        window.location.href = url;
    }

    function stopManualPolling() {
        if (manualPollTimer) {
            clearInterval(manualPollTimer);
            manualPollTimer = null;
        }
    }

    function handleManualOrderUpdate(beforeOrder, afterOrder) {
        if (!afterOrder) return;
        const ref = String(afterOrder.orderRef || '');
        if (beforeOrder && beforeOrder.status === 'pending' && afterOrder.status === 'approved') {
            manualPanelOpen = false;
            manualAutoOpenedRef = '';
            setManualError('');
            const ent = getSelectedEntitlement();
            let approvedNotice = '';
            if (ent.lifetime) {
                approvedNotice = `Payment verified — order ${ref} approved! Lifetime is active for this keepsake: watermark removed and QR & link unlocked forever.`;
            } else if (ent.active) {
                approvedNotice = `Payment verified — order ${ref} approved! ${ent.label} is active until ${formatDate(ent.until)} for this keepsake.`;
            } else {
                approvedNotice = `Payment verified — order ${ref} approved! This keepsake is unlocked.`;
            }
            showNotice(approvedNotice, 'success');
            goToStudioPreview(selectedKeepsakeId, approvedNotice);
        } else if (beforeOrder && beforeOrder.status === 'pending' && afterOrder.status === 'rejected') {
            const note = afterOrder.adminNote ? ` (${afterOrder.adminNote})` : '';
            showNotice(`Payment submission ${ref} was rejected${note}. Check your reference number and submit again, or contact the seller.`, 'error');
        }
    }

    function syncManualPolling() {
        if (!isManualPending()) {
            stopManualPolling();
            return;
        }
        if (manualPollTimer) return;
        manualPollTimer = setInterval(async () => {
            if (!isManualPending()) {
                stopManualPolling();
                return;
            }
            if (busy || verifying || refreshing || manualFormBusy || giftBusy) return;
            const beforeOrder = getManualOrder();
            const beforeSig = manualOrderSignature();
            await loadStatus({ force: true, silent: true });
            const afterOrder = getManualOrder();
            if (manualOrderSignature() !== beforeSig) {
                handleManualOrderUpdate(beforeOrder, afterOrder);
                render();
            }
        }, MANUAL_POLL_MS);
    }

    async function submitManualOrder() {
        if (manualFormBusy || giftBusy || busy || verifying || refreshing || packageBusy || packageVerifyTarget) return;
        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) {
            showNotice('Cloud sign-in is required to purchase a keepsake plan. Please log back in with an internet connection and try again.', 'error');
            return;
        }
        const plan = getSelectedPlan();
        if (!plan) return;
        if (!selectedKeepsakeId) {
            showNotice('Choose the keepsake you want to unlock first — open it in Studio and tap Unlock or Renew.', 'error');
            return;
        }
        const ent = getSelectedEntitlement();
        if (ent.lifetime) {
            showNotice('This keepsake is already unlocked for life — no renewal is needed.', 'info');
            return;
        }
        const wallet = getManualWallet();
        if (!getProviders().manual || !wallet) {
            setManualError(describeCheckoutError('manual_not_configured'));
            render();
            return;
        }
        if (isManualPending()) return;
        const senderName = String(el.manualSenderName?.value || '').trim().replace(/\s+/g, ' ');
        const walletRef = String(el.manualWalletRef?.value || '').trim();
        if (senderName.length < 2) {
            setManualError('Enter the name shown on your GCash / Maya / bank account.');
            render();
            el.manualSenderName?.focus();
            return;
        }
        if (!/^[A-Za-z0-9-]{4,40}$/.test(walletRef)) {
            setManualError('Enter the payment reference number from your receipt (4–40 letters, numbers, or dashes).');
            render();
            el.manualWalletRef?.focus();
            return;
        }
        setManualError('');
        manualFormBusy = true;
        render();
        try {
            const siteBase = new URL('../', window.location.href).href;
            const res = await apiRequest('/subscription/manual/order', {
                method: 'POST',
                token: remote.token,
                body: { plan: plan.id, keepsakeId: selectedKeepsakeId, photoPackage: getSelectedPackage(), senderName, walletRef, siteBase }
            });
            if (!res.ok || !res.data || !res.data.ok) {
                setManualError(describeCheckoutError(res.data && res.data.error, res));
                return;
            }
            const order = res.data.order && typeof res.data.order === 'object' ? res.data.order : null;
            if (order) {
                const nextOrders = { ...((subscription && subscription.manualOrders) || {}), [selectedKeepsakeId]: order };
                subscription = { ...(subscription || {}), manualOrders: nextOrders };
                manualDismissedPendingRef = '';
                manualPanelOpen = true;
                if (el.manualSenderName) el.manualSenderName.value = '';
                if (el.manualWalletRef) el.manualWalletRef.value = '';
                showNotice(`Payment submitted — order ${order.orderRef} is waiting for the seller to verify${res.data.duplicate ? '' : ' (email alert sent)'}. Keep this page open; it unlocks automatically once approved.`, 'pending');
            }
        } catch {
            setManualError("Can't reach the payment server. Check your connection and try again.");
        } finally {
            manualFormBusy = false;
            render();
        }
        if (getManualOrder() && getManualOrder().status === 'pending') {
            await loadStatus({ force: true, silent: true });
            render();
        }
    }

    async function submitGiftCode() {
        if (giftBusy || busy || verifying || refreshing || packageBusy || packageVerifyTarget) return;
        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) {
            showNotice('Cloud sign-in is required to redeem a gift code. Please log back in with an internet connection and try again.', 'error');
            return;
        }
        if (!selectedKeepsakeId) {
            showNotice('Choose the keepsake you want to unlock first — open it in Studio and tap Unlock or Renew.', 'error');
            return;
        }
        const ent = getSelectedEntitlement();
        if (ent.lifetime) {
            showNotice('This keepsake is already unlocked for life — no gift code is needed.', 'info');
            return;
        }
        const code = normalizeGiftCodeInput(el.giftInput && el.giftInput.value);
        if (!code) {
            setGiftError('Enter a valid gift code like LRGIFT-XXXX-XXXX.');
            render();
            try { el.giftInput?.focus(); } catch {}
            return;
        }
        setGiftError('');
        giftBusy = true;
        render();
        let succeeded = false;
        let redeemedNotice = '';
        try {
            const res = await apiRequest('/subscription/gift/redeem', {
                method: 'POST',
                token: remote.token,
                body: { code, keepsakeId: selectedKeepsakeId }
            });
            if (!res.ok || !res.data || !res.data.ok) {
                const errCode = res.data && res.data.error;
                setGiftError(describeCheckoutError(errCode, res));
                if (errCode === 'gift_tables_unavailable' || res.network) {
                    showNotice(describeCheckoutError(errCode, res), 'error');
                }
                return;
            }
            const payload = res.data.subscription && typeof res.data.subscription === 'object' ? res.data.subscription : null;
            if (payload) {
                subscription = { ...(subscription || {}), ...payload };
                const freshSelected = selectedKeepsakeId && subscription.keepsakes && subscription.keepsakes[selectedKeepsakeId];
                if (freshSelected) {
                    const prevSelected = subscription.selectedKeepsake && typeof subscription.selectedKeepsake === 'object' ? subscription.selectedKeepsake : {};
                    const topSelected = res.data.selectedKeepsake && typeof res.data.selectedKeepsake === 'object'
                        && String(res.data.selectedKeepsake.id || res.data.selectedKeepsake.keepsakeId || '') === selectedKeepsakeId
                        ? res.data.selectedKeepsake
                        : null;
                    subscription.selectedKeepsake = {
                        ...prevSelected,
                        ...freshSelected,
                        ...(topSelected || {}),
                        id: selectedKeepsakeId,
                        owned: true
                    };
                }
                if (username) writeSubscriptionCache(username, subscription);
                statusLoaded = true;
            }
            const gift = res.data.gift && typeof res.data.gift === 'object' ? res.data.gift : {};
            if (el.giftInput) el.giftInput.value = '';
            setGiftError('');
            giftModalOpen = false;
            succeeded = true;
            const updated = getSelectedEntitlement();
            const label = gift.label || updated.label || 'Gift';
            if (updated.lifetime || gift.lifetime) {
                redeemedNotice = `Gift code redeemed — Lifetime is active forever for this keepsake! Watermark removed and QR & link unlocked.`;
            } else if (updated.active) {
                redeemedNotice = `Gift code redeemed — ${label} is active until ${formatDate(updated.until)} for this keepsake! Watermark removed and QR & link unlocked.`;
            } else {
                redeemedNotice = `Gift code redeemed — ${label} is now active for this keepsake! Watermark removed and QR & link unlocked.`;
            }
            showNotice(redeemedNotice, 'success');
        } catch {
            setGiftError("Can't reach the payment server. Check your connection and try again.");
        } finally {
            giftBusy = false;
            render();
        }
        if (succeeded) {
            await loadStatus({ force: true, silent: true });
            render();
            goToStudioPreview(selectedKeepsakeId, redeemedNotice);
        }
    }

    function applyPlanFromEntitlement(ent) {
        if (autoPickedPlan || !ent) return;
        const normalized = normalizeKeepsakePlanId(ent.plan || ent.duration || '');
        if (normalized) {
            selectedDuration = normalized;
            autoPickedPlan = true;
        }
    }

    async function loadStatus({ force = true, silent = false } = {}) {
        if (!getApiBase() || !getRemoteSession(username)) {
            statusLoaded = true;
            if (!subscription && !silent) {
                showNotice('Cloud sync is unavailable right now, so your keepsake plan status could not be checked. Check your connection and refresh the page.', 'error');
            }
            render();
            return subscription;
        }
        refreshing = true;
        render();
        try {
            await ensureSelectedKeepsake();
            const res = await fetchSubscriptionStatus(username, {
                force,
                keepsakeId: selectedKeepsakeId,
                pkg: packageExplicit ? getSelectedPackage() : 0
            });
            if (res && res.ok && res.data) {
                subscription = res.data;
                statusLoaded = true;
                await ensureSelectedKeepsake();
                syncPackageFromSubscription();
                applyPlanFromEntitlement(getSelectedEntitlement());
            } else {
                statusLoaded = true;
                if (!silent) {
                    if (res && res.status === 401) {
                        showNotice('Your cloud session expired — please log back in to manage your keepsake plans.', 'error');
                    } else if (res && res.network) {
                        if (!subscription) showNotice("Can't reach the payment server. Check your connection and refresh the page.", 'error');
                    } else {
                        showNotice('Could not check your keepsake plan status. Please try again.', 'error');
                    }
                }
            }
            return subscription;
        } finally {
            refreshing = false;
            render();
        }
    }

    async function startCheckout(provider) {
        if (busy || verifying || giftBusy || packageBusy || packageVerifyTarget) return;
        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) {
            showNotice('Cloud sign-in is required to purchase a keepsake plan. Please log back in with an internet connection and try again.', 'error');
            return;
        }
        const plan = getSelectedPlan();
        if (!plan) return;
        if (!selectedKeepsakeId) {
            showNotice('Choose the keepsake you want to unlock first — open it in Studio and tap Unlock or Renew.', 'error');
            return;
        }
        const ent = getSelectedEntitlement();
        if (ent.lifetime) {
            showNotice('This keepsake is already unlocked for life — no renewal is needed.', 'info');
            return;
        }
        busy = true;
        render();
        try {
            const siteBase = new URL('../', window.location.href).href;
            const res = await apiRequest('/subscription/checkout', {
                method: 'POST',
                token: remote.token,
                body: { provider, plan: plan.id, keepsakeId: selectedKeepsakeId, photoPackage: getSelectedPackage(), siteBase }
            });
            if (!res.ok || !res.data || !res.data.ok) {
                showNotice(describeCheckoutError(res.data && res.data.error, res), 'error');
                return;
            }
            const data = res.data;
            const redirectUrl = String(data.approveUrl || data.checkoutUrl || '');
            if (!/^https?:\/\//i.test(redirectUrl)) {
                showNotice('The payment server did not return a valid checkout link. Please try again.', 'error');
                return;
            }
            writePending({
                provider,
                ref: String(data.ref || data.id || ''),
                plan: normalizeKeepsakePlanId(data.plan || plan.id) || plan.id,
                duration: normalizeKeepsakePlanId(data.duration || plan.duration) || plan.id,
                keepsakeId: String(data.keepsakeId || selectedKeepsakeId),
                photoPackage: normalizeKeepsakePhotoPackage(data.photoPackage ?? getSelectedPackage(), getSelectedPackage()),
                lifetime: Boolean(data.lifetime || plan.lifetime),
                createdAt: Date.now()
            });
            showNotice(`Opening ${provider === 'paypal' ? 'PayPal' : 'PayMongo'} checkout for this keepsake (${plan.label} · ${getSelectedPackage()} photos)…`, 'info');
            navigateTop(redirectUrl);
        } catch {
            showNotice("Can't reach the payment server. Check your connection and try again.", 'error');
        } finally {
            busy = false;
            render();
        }
    }

    function stripQuery() {
        try { history.replaceState(null, '', window.location.pathname + window.location.hash); } catch {}
    }

    function pendingKeepsakeNotice() {
        const ent = getSelectedEntitlement();
        if (ent.lifetime) {
            return 'This keepsake is already unlocked for life. If you were charged for a renewal, it will appear once the provider confirms.';
        }
        if (ent.active) {
            return `This keepsake's ${ent.label} plan is already active until ${formatDate(ent.until)}. If you were charged for a renewal, it will appear once the provider confirms.`;
        }
        if (ent.expired) {
            return `This keepsake's ${ent.label} plan expired on ${formatDate(ent.until)}. If you were just charged for a renewal, wait a moment and reload this page.`;
        }
        return 'No completed payment was found yet. If you were charged, wait a minute and reload this page.';
    }

    async function verifyReturn(provider) {
        const pending = readPending();
        if (pending) {
            const pendingPlan = normalizeKeepsakePlanId(pending.plan || pending.duration || '');
            if (pendingPlan) {
                selectedDuration = pendingPlan;
                autoPickedPlan = true;
            }
            const pendingKeepsake = String(pending.keepsakeId || '').trim();
            if (/^[A-Za-z0-9_-]{4,40}$/.test(pendingKeepsake)) selectedKeepsakeId = pendingKeepsake;
            const pendingPkg = Math.floor(Number(pending.photoPackage || 0));
            if (KEEPSAKE_PHOTO_PACKAGES.includes(pendingPkg)) {
                selectedPackage = pendingPkg;
                packageExplicit = true;
            }
        }
        if (!pending || pending.provider !== provider || !pending.ref) {
            showNotice('We could not find the checkout details on this device. Checking your keepsake plan status instead…', 'pending');
            await loadStatus({ force: true, silent: true });
            await ensureSelectedKeepsake();
            showNotice(pendingKeepsakeNotice(), 'pending');
            stripQuery();
            clearCheckoutReturnTarget();
            render();
            return;
        }

        const remote = getRemoteSession(username);
        if (!getApiBase() || !remote) {
            showNotice('Your cloud session expired before the payment could be verified. Log back in and reload this page — your payment is not lost.', 'error');
            stripQuery();
            render();
            return;
        }

        verifying = true;
        render();
        let confirmed = false;
        let paidData = null;
        let failureMessage = '';
        try {
            for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
                if (attempt > 0) await sleep(POLL_DELAY_MS);
                const res = await apiRequest('/subscription/verify', {
                    method: 'POST',
                    token: remote.token,
                    body: { provider, ref: pending.ref }
                });
                if (res.status === 401) {
                    failureMessage = 'Your cloud session expired — log back in and reload this page to see if the payment went through.';
                    break;
                }
                if (!res.ok || !res.data || !res.data.ok) {
                    const code = res.data && res.data.error;
                    if (res.network || code === 'provider_unavailable') continue;
                    failureMessage = describeCheckoutError(code, res);
                    break;
                }
                const data = res.data;
                if (data.paid === true) {
                    confirmed = true;
                    paidData = data;
                    break;
                }
                const st = String(data.status || '').toLowerCase();
                if (st === 'failed' || st === 'cancelled' || st === 'canceled' || st === 'expired' || st === 'refunded') {
                    failureMessage = 'The payment was not completed, so this keepsake was not unlocked. You can try again whenever you are ready.';
                    break;
                }
            }
        } finally {
            verifying = false;
        }

        clearPending();
        stripQuery();

        if (confirmed) {
            subscription = paidData ? { ...(subscription || {}), ...paidData } : subscription;
            statusLoaded = true;
            syncPackageFromSubscription();
            const paidPlanId = normalizeKeepsakePlanId((paidData && paidData.plan) || pending.plan || pending.duration || '');
            if (paidPlanId) {
                selectedDuration = paidPlanId;
                autoPickedPlan = true;
            }
            const paidKeepsake = String((paidData && paidData.keepsakeId) || pending.keepsakeId || selectedKeepsakeId || '').trim();
            if (/^[A-Za-z0-9_-]{4,40}$/.test(paidKeepsake)) selectedKeepsakeId = paidKeepsake;
            if (username && subscription) writeSubscriptionCache(username, subscription);
            const ent = getSelectedEntitlement();
            const paidLifetime = Boolean((paidData && paidData.lifetime) || ent.lifetime || paidPlanId === 'lifetime');
            const planMeta = getKeepsakePlanMeta(paidPlanId);
            const planLabel = planMeta ? planMeta.label : (ent.label || 'plan');
            let confirmedNotice = '';
            if (paidLifetime) {
                confirmedNotice = 'Payment confirmed — Lifetime is active for this keepsake! It stays viewable forever, watermark removed and QR & link unlocked.';
            } else if (ent.active) {
                confirmedNotice = `Payment confirmed — ${planLabel} is active until ${formatDate(ent.until)} for this keepsake! Watermark removed and QR & link unlocked. You can renew at the same price when it ends.`;
            } else {
                confirmedNotice = 'Payment confirmed — this keepsake is unlocked! Watermark removed and QR & link ready to share.';
            }
            const willReturn = embedded || hasCheckoutOrigin(paidKeepsake) || Boolean(getCheckoutReturnTargetFor(paidKeepsake));
            const returnLabel = embedded || hasCheckoutOrigin(paidKeepsake) ? 'preview' : 'keepsake';
            showNotice(willReturn ? `${confirmedNotice} Returning you to the ${returnLabel}…` : confirmedNotice, 'success');
            render();
            goToStudioPreview(paidKeepsake, confirmedNotice, 1600);
            return;
        }

        clearCheckoutReturnTarget();
        await loadStatus({ force: true, silent: true });
        if (failureMessage) {
            showNotice(failureMessage, 'error');
        } else {
            showNotice("We haven't received confirmation from the payment provider yet. If you already paid, wait a minute and reload this page.", 'pending');
        }
        render();
    }

    async function handleCancel(provider) {
        const pending = readPending();
        if (pending && pending.provider === provider) clearPending();
        stripQuery();
        const returnTarget = getCheckoutReturnTargetFor((pending && pending.keepsakeId) || selectedKeepsakeId);
        if (returnTarget) {
            clearCheckoutReturnTarget();
            window.location.href = returnTarget;
            return;
        }
        showNotice('Checkout canceled — no charge was made. Pick a plan for this keepsake whenever you are ready.', 'info');
        render();
    }

    el.packageBtns.forEach((btn) => {
        btn.addEventListener('click', () => { choosePackage(btn.dataset.photoPackage || ''); });
    });
    el.packageVerifyCancelBtn?.addEventListener('click', () => {
        if (packageBusy) return;
        packageVerifyTarget = 0;
        setManualError('');
        render();
    });
    el.packageVerifyGoBtn?.addEventListener('click', () => {
        if (packageBusy || busy || verifying || refreshing || giftBusy) return;
        goToStep5ForPackage();
    });
    el.durationBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (busy || verifying || refreshing || giftBusy || packageBusy) return;
            const next = normalizeKeepsakePlanId(btn.dataset.planDuration || '');
            if (!next || next === selectedDuration) return;
            selectedDuration = next;
            setManualError('');
            render();
        });
    });
    el.paypalBtn?.addEventListener('click', () => startCheckout('paypal'));
    el.paymongoBtn?.addEventListener('click', () => startCheckout('paymongo'));
    el.manualBtn?.addEventListener('click', () => {
        if (busy || verifying || refreshing || giftBusy || packageBusy || packageVerifyTarget) return;
        if (!getProviders().manual || !getManualWallet()) {
            showNotice(describeCheckoutError('manual_not_configured'), 'error');
            return;
        }
        if (getSelectedEntitlement().lifetime) return;
        manualPanelOpen = true;
        manualAutoOpenedRef = '';
        if (isManualPending()) manualDismissedPendingRef = '';
        else setManualError('');
        render();
        try { el.manualPanel?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    });
    el.manualCancelBtn?.addEventListener('click', () => {
        manualPanelOpen = false;
        manualAutoOpenedRef = '';
        const current = getManualOrder();
        if (current && current.status === 'pending') manualDismissedPendingRef = String(current.orderRef || '');
        setManualError('');
        render();
    });
    el.manualQrDownloadBtn?.addEventListener('click', () => { downloadManualQr(); });
    el.manualSubmitBtn?.addEventListener('click', () => { submitManualOrder(); });
    [el.manualSenderName, el.manualWalletRef].forEach((input) => {
        input?.addEventListener('input', () => {
            if (manualError) {
                setManualError('');
                render();
            }
        });
        input?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                submitManualOrder();
            }
        });
    });
    el.giftOpenBtn?.addEventListener('click', () => {
        if (!el.giftModal || el.giftOpenBtn.disabled) return;
        giftModalOpen = true;
        setGiftError('');
        render();
        try { el.giftInput?.focus({ preventScroll: true }); } catch {}
    });
    const closeGiftModal = () => {
        if (!giftModalOpen) return;
        giftModalOpen = false;
        setGiftError('');
        render();
        try { el.giftOpenBtn?.focus({ preventScroll: true }); } catch {}
    };
    el.giftCloseBtn?.addEventListener('click', closeGiftModal);
    el.giftCancelBtn?.addEventListener('click', closeGiftModal);
    document.querySelectorAll('[data-sub-gift-close]').forEach((node) => {
        node.addEventListener('click', closeGiftModal);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && giftModalOpen) {
            event.preventDefault();
            closeGiftModal();
        }
    });
    el.giftForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        submitGiftCode();
    });
    el.giftInput?.addEventListener('input', () => {
        if (giftError) {
            setGiftError('');
            render();
        }
    });
    window.addEventListener('pagehide', stopManualPolling);

    render();
    const paypalParam = params.get('paypal');
    const paymongoParam = params.get('paymongo');
    const returnProvider = paypalParam === 'return' ? 'paypal' : (paymongoParam === 'return' ? 'paymongo' : '');
    const cancelProvider = paypalParam === 'cancel' ? 'paypal' : (paymongoParam === 'cancel' ? 'paymongo' : '');

    if (returnProvider) {
        await verifyReturn(returnProvider);
        return;
    }
    if (cancelProvider) {
        await loadStatus({ force: true, silent: true });
        await handleCancel(cancelProvider);
        return;
    }
    await loadStatus({ force: true });
})();
