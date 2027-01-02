(function initManualAdmin() {
    'use strict';

    const ADMIN_KEY_STORAGE = 'loverel_admin_key_v1';
    const MAX_QR_FILE_BYTES = 680 * 1024;
    const PLAN_LABELS = { monthly: '1 month', semiannual: '6 months', yearly: '1 year', lifetime: 'Lifetime' };
    const ADMIN_PAGES = {
        pending: {
            eyebrow: 'Overview',
            title: 'Pending payments',
            desc: 'Review QR Ph submissions, approve or reject payments, and see your totals at a glance.',
            stats: true
        },
        accounts: {
            eyebrow: 'Workspace',
            title: 'Accounts',
            desc: 'Every LoveReel account — paid, gift, and free. Paid covers accounts that bought access; Gift covers accounts unlocked only by a gift code. Search, filter, or delete an account together with its keepsakes.',
            stats: false
        },
        subscriptions: {
            eyebrow: 'Workspace',
            title: 'Subscriptions',
            desc: 'Every keepsake subscription record — give, renew, or remove access manually as a backup.',
            stats: false
        },
        gifts: {
            eyebrow: 'Workspace',
            title: 'Gift codes',
            desc: 'Generate single-use gift codes for 1 year or Lifetime and manage existing codes.',
            stats: false
        },
        pricing: {
            eyebrow: 'Workspace',
            title: 'Keepsake prices',
            desc: 'Set the USD (PayPal) and PHP (QR Ph) price for each photo package and plan.',
            stats: false
        },
        wallet: {
            eyebrow: 'Workspace',
            title: 'QR Ph settings',
            desc: 'Update the QR Ph image, account name, and note buyers see on the Subscription page.',
            stats: false
        },
        history: {
            eyebrow: 'Workspace',
            title: 'History',
            desc: 'Recently approved and rejected payment submissions.',
            stats: false
        }
    };

    const el = {
        emailStatus: document.getElementById('adminEmailStatus'),
        topRefreshBtn: document.getElementById('adminRefreshBtn'),
        lockBtn: document.getElementById('adminLockBtn'),
        loginCard: document.getElementById('adminLoginCard'),
        loginForm: document.getElementById('adminLoginForm'),
        keyInput: document.getElementById('adminKeyInput'),
        unlockBtn: document.getElementById('adminUnlockBtn'),
        loginError: document.getElementById('adminLoginError'),
        dashboard: document.getElementById('adminDashboard'),
        toast: document.getElementById('adminToast'),
        pageEyebrow: document.getElementById('adminPageEyebrow'),
        pageTitle: document.getElementById('adminPageTitle'),
        pageDesc: document.getElementById('adminPageDesc'),
        stats: document.getElementById('adminStats'),
        statPending: document.getElementById('adminStatPending'),
        statSubsPurchased: document.getElementById('adminStatSubsPurchased'),
        statSubsGift: document.getElementById('adminStatSubsGift'),
        statGifts: document.getElementById('adminStatGifts'),
        statBuyers: document.getElementById('adminStatBuyers'),
        statKeepsakes: document.getElementById('adminStatKeepsakes'),
        statPurchases: document.getElementById('adminStatPurchases'),
        statAmountPhp: document.getElementById('adminStatAmountPhp'),
        statAmountUsd: document.getElementById('adminStatAmountUsd'),
        statAmountCombined: document.getElementById('adminStatAmountCombined'),
        walletState: document.getElementById('adminWalletState'),
        qrPreview: document.getElementById('adminQrPreview'),
        qrHint: document.getElementById('adminQrHint'),
        walletForm: document.getElementById('adminWalletForm'),
        accountName: document.getElementById('adminAccountName'),
        note: document.getElementById('adminNote'),
        enabled: document.getElementById('adminEnabled'),
        qrFile: document.getElementById('adminQrFile'),
        removeQrBtn: document.getElementById('adminRemoveQrBtn'),
        saveWalletBtn: document.getElementById('adminSaveWalletBtn'),
        walletError: document.getElementById('adminWalletError'),
        walletSaved: document.getElementById('adminWalletSaved'),
        pricingForm: document.getElementById('adminPricingForm'),
        pricingGrid: document.getElementById('adminPricingGrid'),
        pricingSummary: document.getElementById('adminPricingSummary'),
        savePricingBtn: document.getElementById('adminSavePricingBtn'),
        reloadPricingBtn: document.getElementById('adminReloadPricingBtn'),
        pricingError: document.getElementById('adminPricingError'),
        pricingSaved: document.getElementById('adminPricingSaved'),
        pendingCount: document.getElementById('adminPendingCount'),
        pendingList: document.getElementById('adminPendingList'),
        pendingSearch: document.getElementById('adminPendingSearch'),
        ordersEmpty: document.getElementById('adminOrdersEmpty'),
        historyList: document.getElementById('adminHistoryList'),
        historyEmpty: document.getElementById('adminHistoryEmpty'),
        historySearch: document.getElementById('adminHistorySearch'),
        refreshBtn2: document.getElementById('adminRefreshBtn2'),
        giftForm: document.getElementById('adminGiftForm'),
        giftPlan: document.getElementById('adminGiftPlan'),
        giftNote: document.getElementById('adminGiftNote'),
        generateGiftBtn: document.getElementById('adminGenerateGiftBtn'),
        giftCreated: document.getElementById('adminGiftCreated'),
        giftCreatedCode: document.getElementById('adminGiftCreatedCode'),
        giftCreatedMeta: document.getElementById('adminGiftCreatedMeta'),
        giftCopyBtn: document.getElementById('adminGiftCopyBtn'),
        giftError: document.getElementById('adminGiftError'),
        giftEmpty: document.getElementById('adminGiftEmpty'),
        giftList: document.getElementById('adminGiftList'),
        giftCount: document.getElementById('adminGiftCount'),
        giftSummary: document.getElementById('adminGiftSummary'),
        giftSearch: document.getElementById('adminGiftSearch'),
        subSummary: document.getElementById('adminSubSummary'),
        subError: document.getElementById('adminSubError'),
        subSearch: document.getElementById('adminSubSearch'),
        subPurchasedEmpty: document.getElementById('adminSubPurchasedEmpty'),
        subPurchasedWrap: document.getElementById('adminSubPurchasedWrap'),
        subPurchasedList: document.getElementById('adminSubPurchasedList'),
        subPurchasedCount: document.getElementById('adminSubPurchasedCount'),
        subGiftEmpty: document.getElementById('adminSubGiftEmpty'),
        subGiftWrap: document.getElementById('adminSubGiftWrap'),
        subGiftList: document.getElementById('adminSubGiftList'),
        subGiftCount: document.getElementById('adminSubGiftCount'),
        accountsSummary: document.getElementById('adminAccountsSummary'),
        accountsSearch: document.getElementById('adminAccountsSearch'),
        accountsFilters: document.getElementById('adminAccountsFilters'),
        accountsError: document.getElementById('adminAccountsError'),
        accountsEmpty: document.getElementById('adminAccountsEmpty'),
        accountsWrap: document.getElementById('adminAccountsWrap'),
        accountsList: document.getElementById('adminAccountsList')
    };

    if (!el.loginForm) return;

    let adminKey = '';
    let orders = [];
    let wallet = null;
    let pricing = null;
    let pricingTableReady = null;
    let pricingBusy = false;
    let pricingSavedTimer = null;
    let giftCodes = [];
    let subscriptions = [];
    let subPlans = [
        { id: 'yearly', label: '1 year', days: 365, lifetime: false },
        { id: 'lifetime', label: 'Lifetime', days: 0, lifetime: true }
    ];
    let giftGenerated = null;
    let giftBusy = false;
    let subBusy = false;
    let pendingQuery = '';
    let historyQuery = '';
    let giftQuery = '';
    let subQuery = '';
    let accounts = [];
    let accountCounts = null;
    let accountsTruncated = false;
    let accountQuery = '';
    let accountFilter = 'all';
    let accountsReqSeq = 0;
    let accountDeleteBusy = false;
    let accountSearchTimer = null;
    let actionBusy = false;
    let refreshingAll = false;
    let pendingQrDataUrl = '';
    let removeQrFlag = false;
    let toastTimer = null;
    let savedTimer = null;

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }

    function formatPhp(cents) {
        const value = Number(cents);
        if (!Number.isFinite(value)) return '—';
        return `₱${(value / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
    }

    function formatUsd(cents) {
        const value = Number(cents);
        if (!Number.isFinite(value)) return '—';
        return `$${(value / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
    }

    function formatDateTime(value) {
        if (!value) return '—';
        const d = new Date(value);
        if (!Number.isFinite(d.getTime())) return String(value);
        try {
            return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        } catch {
            return d.toLocaleString();
        }
    }

    function formatPlan(order) {
        const label = PLAN_LABELS[order && order.plan] || String((order && order.plan) || 'Plan');
        if (order && (order.isLifetime || order.plan === 'lifetime')) return `${label} · never expires`;
        return `${label} · ${Number((order && order.days) || 0)} days`;
    }

    function normalizeSearchQuery(value) {
        return String(value || '').trim().toLowerCase();
    }

    function filterBySearch(list, query, getText) {
        const q = normalizeSearchQuery(query);
        if (!q) return list;
        return list.filter((item) => String(getText(item) || '').toLowerCase().includes(q));
    }

    function getDefaultQrStaticUrl() {
        try { return new URL('assets/qrph-maya.jpg', window.location.href).href; } catch { return 'assets/qrph-maya.jpg'; }
    }

    function getWalletQrUrl(w) {
        if (!w) return '';
        if (w.hasQr && w.qrPath && getApiBase()) return `${getApiBase()}${w.qrPath}`;
        if (w.qrStatic) {
            try { return new URL(w.qrStatic, window.location.href).href; } catch { return ''; }
        }
        if (!w.hasQr) return getDefaultQrStaticUrl();
        return '';
    }

    function readStoredKey() {
        try { return sessionStorage.getItem(ADMIN_KEY_STORAGE) || ''; } catch { return ''; }
    }
    function storeKey(key) {
        try { sessionStorage.setItem(ADMIN_KEY_STORAGE, key); } catch {}
    }
    function clearStoredKey() {
        try { sessionStorage.removeItem(ADMIN_KEY_STORAGE); } catch {}
    }

    function describeAdminError(code, res) {
        switch (code) {
            case 'admin_not_configured':
                return 'ADMIN_KEY is not set on the Cloudflare Worker. Add it under Worker Settings → Variables, redeploy, then try again.';
            case 'unauthorized':
                return 'That admin key is incorrect. Check the ADMIN_KEY value in Cloudflare and try again.';
            case 'manual_tables_unavailable':
                return 'The QR Ph database tables are missing. Run migration_manual_qrph.sql in the Cloudflare D1 console, then try again.';
            case 'gift_tables_unavailable':
                return 'The gift code table is missing. Run migration_gift_codes.sql in the Cloudflare D1 console, then try again.';
            case 'invalid_pricing':
                return 'Enter a price for every photo package and plan before saving.';
            case 'invalid_price':
                return 'Every price must be a positive number (for example 149 or 149.50 in PHP, or 2.99 in USD).';
            case 'pricing_tables_unavailable':
                return 'The keepsake_prices table is missing. Run migration_pricing.sql in the Cloudflare D1 console, then try again.';
            case 'db_not_configured':
                return 'The D1 database is not connected to the Cloudflare Worker. Check the Worker D1 binding, then try again.';
            case 'invalid_gift_plan':
            case 'invalid_plan':
                return 'Choose a gift plan: 1 year or Lifetime.';
            case 'invalid_gift_code':
            case 'gift_code_required':
                return 'That gift code format is invalid. Refresh the list and try again.';
            case 'gift_not_found':
                return 'That gift code was not found. Refreshing the list…';
            case 'gift_already_used':
                return 'This gift code has already been redeemed, so it cannot be revoked. Use Remove instead to delete it and its access.';
            case 'keepsake_entitlements_unavailable':
                return 'Could not reach keepsake_entitlements. Run migration_keepsake_plans.sql in the Cloudflare D1 console, then try again.';
            case 'payments_unavailable':
                return 'Could not read the payments table, so the sales totals are unavailable. Check the Cloudflare D1 database, then try again.';
            case 'invalid_keepsake_id':
                return 'That keepsake ID is invalid. Refresh the list and try again.';
            case 'invalid_access_action':
            case 'invalid_access_plan':
                return 'Choose a plan: 1 year or Lifetime.';
            case 'subscription_not_found':
                return 'That subscription record was not found. Refreshing the list…';
            case 'subscription_owner_missing':
                return 'This subscription has no owner account, so access cannot be changed manually.';
            case 'keepsake_not_owned':
                return 'This keepsake belongs to a different account, so it cannot be approved from here.';
            case 'order_not_found':
                return 'That order was not found. Refreshing the list…';
            case 'order_already_approved':
                return 'This order was already approved — approved orders cannot be rejected.';
            case 'invalid_qr_image':
                return 'Choose a PNG, JPG, or WEBP image for the QR code.';
            case 'qr_too_large':
                return 'That QR image is too large. Use a PNG/JPG under 680 KB.';
            case 'invalid_filter':
                return 'That account filter is invalid. Refresh the page and try again.';
            case 'invalid_user_id':
            case 'email_required':
                return 'Choose an account to delete, then try again.';
            case 'account_not_found':
                return 'That account was already deleted or no longer exists. Refreshing the list…';
            case 'email_mismatch':
                return 'That account changed before deletion. Refreshing the list — check the row and try again.';
            case 'accounts_unavailable':
                return 'Could not read the accounts table. Check the Cloudflare D1 database, then try again.';
            case 'account_delete_failed':
                return 'Could not finish deleting the account. Refresh the list to check its state, then try again.';
            case 'invalid_json':
            case 'order_ref_required':
                return 'The request was incomplete. Refresh the list and try again.';
            default:
                if (res && res.network) return "Can't reach the server. Check your connection and try again.";
                if (res && res.status === 401) return 'That admin key is incorrect. Check the ADMIN_KEY value in Cloudflare and try again.';
                if (res && res.status === 404) return 'The admin endpoint was not found. Make sure the latest worker.js is deployed in Cloudflare.';
                if (res && res.data && typeof res.data.message === 'string' && res.data.message) return res.data.message;
                return 'Something went wrong. Please try again.';
        }
    }

    async function adminRequest(path, { method = 'GET', body } = {}) {
        const base = getApiBase();
        if (!base) return { ok: false, network: true, status: 0, data: null };
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
        try {
            const res = await fetch(`${base}${path}`, {
                method,
                headers: {
                    'X-Admin-Key': adminKey,
                    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
                },
                body: body !== undefined ? JSON.stringify(body) : undefined,
                cache: 'no-store',
                ...(controller ? { signal: controller.signal } : {})
            });
            let data = null;
            try { data = await res.json(); } catch {}
            return { ok: res.ok, network: false, status: res.status, data };
        } catch {
            return { ok: false, network: true, status: 0, data: null };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    function showLoginError(message) {
        el.loginError.textContent = message;
        el.loginError.classList.toggle('hidden', !message);
    }

    function showToast(message, tone = 'info') {
        if (!el.toast) return;
        if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
        el.toast.classList.remove('hidden', 'admin-alert--success', 'admin-alert--error', 'admin-alert--info');
        el.toast.classList.add(`admin-alert--${tone}`);
        el.toast.textContent = message;
        toastTimer = setTimeout(() => { el.toast.classList.add('hidden'); }, tone === 'error' ? 8000 : 5000);
    }

    function renderEmailStatus(configured) {
        if (!el.emailStatus) return;
        el.emailStatus.classList.remove('hidden', 'admin-pill--ok', 'admin-pill--bad', 'admin-pill--muted');
        if (configured === true) {
            el.emailStatus.classList.add('admin-pill--ok');
            el.emailStatus.textContent = 'Email alerts ON';
            el.emailStatus.title = 'New buyer submissions are emailed to NOTIFY_EMAIL_TO via Resend.';
        } else if (configured === false) {
            el.emailStatus.classList.add('admin-pill--bad');
            el.emailStatus.textContent = 'Email alerts OFF';
            el.emailStatus.title = 'Add RESEND_API_KEY and NOTIFY_EMAIL_TO in Cloudflare Worker variables, then redeploy.';
        } else {
            el.emailStatus.classList.add('admin-pill--muted');
            el.emailStatus.textContent = 'Email alerts: checking…';
        }
    }

    function renderOrderCard(order, actionable) {
        const ref = escapeHtml(order.orderRef || '');
        const status = String(order.status || 'pending');
        const statusLabel = status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Pending';
        const statusClass = status === 'approved' ? 'admin-pill--ok' : status === 'rejected' ? 'admin-pill--bad' : 'admin-pill--pending';
        const facts = [
            ['Buyer', `${order.email || 'unknown'} · user ${order.userId}`],
            ['Keepsake', order.keepsakeId || '—'],
            ['Plan', formatPlan(order)],
            ['Sender name', order.senderName || '—'],
            ['Reference no.', order.walletRef || '—'],
            ['Submitted', formatDateTime(order.createdAt)]
        ];
        if (status === 'approved') facts.push(['Approved', formatDateTime(order.approvedAt || order.updatedAt)]);
        if (status === 'rejected') {
            facts.push(['Rejected', formatDateTime(order.updatedAt)]);
            if (order.adminNote) facts.push(['Note', order.adminNote]);
        }
        const factsHtml = facts
            .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
            .join('');
        const actionsHtml = actionable
            ? `<div class="admin-order-actions">`
                + `<button type="button" class="admin-btn admin-btn--approve" data-approve-ref="${ref}">✓ Approve &amp; unlock</button>`
                + `<button type="button" class="admin-btn admin-btn--reject" data-reject-ref="${ref}">Reject</button>`
                + `</div>`
            : '';
        return `<article class="admin-order" data-order-ref="${ref}" data-order-status="${escapeHtml(status)}">`
            + `<div class="admin-order-head">`
            + `<div class="admin-order-title"><strong class="admin-order-ref">${ref}</strong><span class="admin-pill ${statusClass}">${statusLabel}</span></div>`
            + `<strong class="admin-order-amount">${escapeHtml(formatPhp(order.amount))}</strong>`
            + `</div>`
            + `<dl class="admin-order-facts">${factsHtml}</dl>`
            + actionsHtml
            + `</article>`;
    }

    function orderSearchText(order) {
        if (!order) return '';
        return [
            order.orderRef,
            order.status,
            order.email,
            order.userId,
            order.keepsakeId,
            order.plan,
            formatPlan(order),
            order.senderName,
            order.walletRef,
            order.adminNote,
            formatPhp(order.amount)
        ].join(' ');
    }

    function renderOrders() {
        const pendingAll = orders.filter((o) => o && o.status === 'pending');
        const historyAll = orders.filter((o) => o && o.status !== 'pending').slice(0, 40);
        const pending = filterBySearch(pendingAll, pendingQuery, orderSearchText);
        const history = filterBySearch(historyAll, historyQuery, orderSearchText);
        if (el.pendingCount) el.pendingCount.textContent = pendingQuery ? `${pending.length} of ${pendingAll.length}` : String(pendingAll.length);
        if (el.statPending) el.statPending.textContent = String(pendingAll.length);
        if (el.pendingList) el.pendingList.innerHTML = pending.map((o) => renderOrderCard(o, true)).join('');
        if (el.ordersEmpty) {
            el.ordersEmpty.classList.toggle('hidden', pending.length > 0);
            el.ordersEmpty.textContent = !pending.length && pendingQuery ? `No pending payments match “${pendingQuery}”.` : 'No pending payments right now.';
        }
        if (el.pendingList) el.pendingList.classList.toggle('hidden', pending.length === 0);
        if (el.historyList) el.historyList.innerHTML = history.map((o) => renderOrderCard(o, false)).join('');
        if (el.historyEmpty) {
            el.historyEmpty.classList.toggle('hidden', history.length > 0);
            el.historyEmpty.textContent = !history.length && historyQuery ? `No processed payments match “${historyQuery}”.` : 'No processed payments yet.';
        }
        if (el.historyList) el.historyList.classList.toggle('hidden', history.length === 0);
    }

    function giftPlanLabel(plan) {
        return PLAN_LABELS[plan] || String(plan || 'Gift');
    }

    function formatGiftPlan(code) {
        const label = (code && code.label) || giftPlanLabel(code && code.plan);
        const days = Number(code && code.days) || 0;
        return days > 0 ? `${label} · ${days} days` : label;
    }

    function showGiftError(message) {
        if (!el.giftError) return;
        el.giftError.textContent = message;
        el.giftError.classList.toggle('hidden', !message);
    }

    function hideGiftError() {
        if (!el.giftError) return;
        el.giftError.classList.add('hidden');
        el.giftError.textContent = '';
    }

    function setGiftGenerated(code) {
        giftGenerated = code && typeof code === 'object' && code.code ? code : null;
        if (!el.giftCreated) return;
        if (!giftGenerated) {
            el.giftCreated.classList.add('hidden');
            if (el.giftCreatedCode) el.giftCreatedCode.textContent = 'LRGIFT-XXXX-XXXX';
            if (el.giftCreatedMeta) el.giftCreatedMeta.textContent = '—';
            return;
        }
        if (el.giftCreatedCode) el.giftCreatedCode.textContent = giftGenerated.code;
        if (el.giftCreatedMeta) {
            el.giftCreatedMeta.textContent = formatGiftPlan(giftGenerated)
                + (giftGenerated.note ? ` · ${giftGenerated.note}` : '');
        }
        el.giftCreated.classList.remove('hidden');
    }

    function renderGiftCodeCard(g) {
        const code = escapeHtml(g.code || '');
        const status = String(g.status || 'unused');
        const statusLabel = status === 'used' ? 'Used' : status === 'revoked' ? 'Revoked' : 'Unused';
        const statusClass = status === 'used' ? 'admin-pill--ok' : status === 'revoked' ? 'admin-pill--bad' : 'admin-pill--pending';
        const facts = [
            ['Plan', formatGiftPlan(g)],
            ['Created', formatDateTime(g.createdAt)]
        ];
        if (g.note) facts.push(['Note', g.note]);
        if (status === 'used') {
            const uid = g.usedByUserId == null || g.usedByUserId === '' ? '—' : g.usedByUserId;
            facts.push(['Used by', `${g.usedByEmail || 'unknown'} · user ${uid}`]);
            facts.push(['Keepsake', g.usedKeepsakeId || '—']);
            facts.push(['Redeemed', formatDateTime(g.usedAt)]);
            if (g.usedUntil) facts.push(['Access until', formatDateTime(g.usedUntil)]);
            else if (g.lifetime) facts.push(['Access', 'Lifetime — never expires']);
        }
        if (status === 'revoked') facts.push(['Revoked', formatDateTime(g.revokedAt || g.updatedAt)]);
        const factsHtml = facts
            .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
            .join('');
        const removeBtn = `<button type="button" class="admin-btn admin-btn--reject" data-remove-gift="${code}" title="Delete this gift code row${status === 'used' ? ' and immediately remove its keepsake access' : ''}">Remove</button>`;
        const actionsHtml = `<div class="admin-order-actions">`
            + (status === 'unused' ? `<button type="button" class="admin-btn admin-btn--ghost" data-revoke-gift="${code}">Revoke code</button>` : '')
            + removeBtn
            + `</div>`;
        return `<article class="admin-order admin-gift-item" data-gift-code="${code}" data-gift-status="${escapeHtml(status)}">`
            + `<div class="admin-order-head">`
            + `<div class="admin-order-title"><strong class="admin-order-ref">${code}</strong><span class="admin-pill ${statusClass}">${statusLabel}</span></div>`
            + `<span class="admin-gift-duration">${escapeHtml(giftPlanLabel(g.plan))}</span>`
            + `</div>`
            + `<dl class="admin-order-facts">${factsHtml}</dl>`
            + actionsHtml
            + `</article>`;
    }

    function giftSearchText(g) {
        if (!g) return '';
        return [
            g.code,
            g.status,
            g.plan,
            g.duration,
            g.label,
            formatGiftPlan(g),
            g.note,
            g.usedByEmail,
            g.usedByUserId,
            g.usedKeepsakeId
        ].join(' ');
    }

    function renderGiftCodes() {
        const unused = giftCodes.filter((g) => g && g.status === 'unused').length;
        const used = giftCodes.filter((g) => g && g.status === 'used').length;
        const revoked = giftCodes.filter((g) => g && g.status === 'revoked').length;
        const visible = filterBySearch(giftCodes, giftQuery, giftSearchText);
        if (el.giftCount) el.giftCount.textContent = giftQuery ? `${visible.length} of ${giftCodes.length}` : String(giftCodes.length);
        if (el.statGifts) el.statGifts.textContent = String(unused);
        if (el.giftSummary) {
            el.giftSummary.classList.remove('admin-pill--muted', 'admin-pill--pending', 'admin-pill--ok');
            if (!giftCodes.length) {
                el.giftSummary.classList.add('admin-pill--muted');
                el.giftSummary.textContent = 'No codes yet';
            } else {
                el.giftSummary.classList.add(unused > 0 ? 'admin-pill--pending' : 'admin-pill--muted');
                el.giftSummary.textContent = `${unused} unused · ${used} used${revoked ? ` · ${revoked} revoked` : ''}`;
            }
        }
        if (el.giftList) el.giftList.innerHTML = visible.map(renderGiftCodeCard).join('');
        if (el.giftEmpty) {
            el.giftEmpty.classList.toggle('hidden', visible.length > 0);
            el.giftEmpty.textContent = !visible.length && giftQuery ? `No gift codes match “${giftQuery}”.` : 'No gift codes generated yet.';
        }
        if (el.giftList) el.giftList.classList.toggle('hidden', visible.length === 0);
    }

    async function loadGiftCodes({ silent = false } = {}) {
        if (!adminKey) return false;
        const res = await adminRequest('/admin/gift/codes');
        if (!res.ok || !res.data || !res.data.ok) {
            const code = res.data && res.data.error;
            if (!silent || code === 'gift_tables_unavailable') {
                showGiftError(describeAdminError(code, res));
            }
            return false;
        }
        hideGiftError();
        giftCodes = Array.isArray(res.data.codes) ? res.data.codes : [];
        renderGiftCodes();
        return true;
    }

    function showSubError(message) {
        if (!el.subError) return;
        el.subError.textContent = message || '';
        el.subError.classList.toggle('hidden', !message);
    }

    function hideSubError() {
        if (!el.subError) return;
        el.subError.classList.add('hidden');
        el.subError.textContent = '';
    }

    function formatSubPlan(sub) {
        if (!sub) return '—';
        if (String(sub.plan || '').toLowerCase() === 'removed') return 'Removed';
        if (sub.lifetime) return 'Lifetime · forever';
        const label = sub.planLabel || PLAN_LABELS[sub.plan] || String(sub.plan || 'Plan');
        const days = Number(sub.days || 0);
        return days > 0 ? `${label} · ${days} days` : label;
    }

    function renderSubscriptionRow(sub) {
        const id = escapeHtml(sub.keepsakeId || '');
        const rawId = String(sub.keepsakeId || '');
        const email = String(sub.email || '');
        const state = String(sub.state || (sub.active ? 'active' : sub.expired ? 'expired' : 'free'));
        const isRemoved = state === 'removed' || String(sub.plan || '').toLowerCase() === 'removed';
        const statusLabel = isRemoved ? 'Removed' : state === 'active' ? (sub.lifetime ? 'Lifetime' : 'Active') : state === 'expired' ? 'Expired' : 'Free';
        const statusClass = isRemoved || state === 'expired' ? 'admin-pill--bad' : state === 'active' ? 'admin-pill--ok' : 'admin-pill--muted';
        const userCell = email ? `${escapeHtml(email)}<small>user ${escapeHtml(sub.userId == null ? '—' : sub.userId)}</small>` : `user ${escapeHtml(sub.userId == null ? '—' : sub.userId)}`;
        const titleLine = sub.title ? `<span class="admin-sub-title">${escapeHtml(sub.title)}</span>` : '';
        const keepsakeCell = `${titleLine}<code class="admin-sub-id">${id}</code>`;
        const planCell = `<span class="admin-sub-plan-label">${escapeHtml(formatSubPlan(sub))}</span><span class="admin-pill ${statusClass}">${statusLabel}</span>`;
        let untilText = '—';
        if (isRemoved) untilText = 'No access';
        else if (sub.lifetime) untilText = 'Never expires';
        else if (sub.until && Number(sub.until) > Date.now()) untilText = formatDateTime(sub.until);
        else if (sub.until) untilText = `Expired ${formatDateTime(sub.until)}`;
        const sourceText = [sub.provider ? String(sub.provider) : '', sub.ref ? String(sub.ref) : ''].filter(Boolean).join(' · ') || '—';
        const selectedPlan = ['yearly', 'lifetime'].includes(String(sub.plan || '')) ? String(sub.plan) : 'yearly';
        const planOptions = subPlans.map((plan) => {
            const value = String(plan.id || '');
            const label = String(plan.label || PLAN_LABELS[value] || value);
            const suffix = plan.lifetime ? ' · forever' : (Number(plan.days) > 0 ? ` · ${Number(plan.days)} days` : '');
            return `<option value="${escapeHtml(value)}"${value === selectedPlan ? ' selected' : ''}>${escapeHtml(label + suffix)}</option>`;
        }).join('');
        const controls = `<div class="admin-sub-controls">`
            + `<select class="admin-sub-plan" data-sub-plan="${id}" aria-label="Manual plan for keepsake ${id}">${planOptions}</select>`
            + `<div class="admin-sub-buttons">`
            + `<button type="button" class="admin-btn admin-btn--approve" data-sub-give="${id}" title="Start the selected plan from today">Give access</button>`
            + `<button type="button" class="admin-btn admin-btn--primary" data-sub-renew="${id}" title="Extend the selected plan from the current expiry">Renew</button>`
            + `<button type="button" class="admin-btn admin-btn--reject" data-sub-remove="${id}" title="Immediately remove this keepsake's access"${isRemoved ? ' disabled' : ''}>Remove access</button>`
            + `</div></div>`;
        return `<tr class="admin-sub-row" data-sub-keepsake="${id}" data-sub-state="${escapeHtml(state)}" data-sub-email="${escapeHtml(email)}">`
            + `<td data-label="User">${userCell}</td>`
            + `<td data-label="Keepsake">${keepsakeCell}</td>`
            + `<td data-label="Plan &amp; status">${planCell}</td>`
            + `<td data-label="Access until">${escapeHtml(untilText)}</td>`
            + `<td data-label="Source" class="admin-sub-source">${escapeHtml(sourceText)}</td>`
            + `<td data-label="Updated">${escapeHtml(formatDateTime(sub.updatedAt))}</td>`
            + `<td data-label="Manual controls">${controls}</td>`
            + `</tr>`;
    }

    function isGiftSubscription(sub) {
        return String((sub && sub.provider) || '').toLowerCase() === 'gift';
    }

    function subSearchText(sub) {
        if (!sub) return '';
        return [
            sub.keepsakeId,
            sub.title,
            sub.email,
            sub.userId,
            sub.plan,
            sub.planLabel,
            formatSubPlan(sub),
            sub.state,
            sub.provider,
            sub.ref
        ].join(' ');
    }

    function renderSubscriptionGroup(list, listEl, emptyEl, wrapEl, countEl, opts = {}) {
        const query = normalizeSearchQuery(opts.query);
        const total = Number.isFinite(opts.total) ? opts.total : list.length;
        if (countEl) countEl.textContent = query ? `${list.length} of ${total}` : String(total);
        if (listEl) listEl.innerHTML = list.map(renderSubscriptionRow).join('');
        if (emptyEl) {
            emptyEl.textContent = query && !list.length ? `No subscriptions match “${query}”.` : (opts.emptyText || '');
            emptyEl.classList.toggle('hidden', list.length > 0);
        }
        if (wrapEl) wrapEl.classList.toggle('hidden', list.length === 0);
    }

    function renderSubscriptions() {
        const purchasedAll = subscriptions.filter((s) => s && !isGiftSubscription(s));
        const giftsAll = subscriptions.filter((s) => s && isGiftSubscription(s));
        const purchased = filterBySearch(purchasedAll, subQuery, subSearchText);
        const gifts = filterBySearch(giftsAll, subQuery, subSearchText);
        const active = subscriptions.filter((s) => s && s.state === 'active').length;
        const activePurchased = purchasedAll.filter((s) => s.state === 'active').length;
        const activeGifts = giftsAll.filter((s) => s.state === 'active').length;
        const expired = subscriptions.filter((s) => s && s.state === 'expired').length;
        const removed = subscriptions.filter((s) => s && s.state === 'removed').length;
        if (el.statSubsPurchased) el.statSubsPurchased.textContent = String(activePurchased);
        if (el.statSubsGift) el.statSubsGift.textContent = String(activeGifts);
        if (el.subSummary) {
            el.subSummary.classList.remove('admin-pill--muted', 'admin-pill--pending', 'admin-pill--ok');
            if (!subscriptions.length) {
                el.subSummary.classList.add('admin-pill--muted');
                el.subSummary.textContent = 'No records yet';
            } else {
                el.subSummary.classList.add(active > 0 ? 'admin-pill--ok' : 'admin-pill--muted');
                el.subSummary.textContent = `${active} active · ${expired} expired${removed ? ` · ${removed} removed` : ''}`;
            }
        }
        renderSubscriptionGroup(purchased, el.subPurchasedList, el.subPurchasedEmpty, el.subPurchasedWrap, el.subPurchasedCount, {
            total: purchasedAll.length,
            query: subQuery,
            emptyText: 'No purchased subscriptions yet.'
        });
        renderSubscriptionGroup(gifts, el.subGiftList, el.subGiftEmpty, el.subGiftWrap, el.subGiftCount, {
            total: giftsAll.length,
            query: subQuery,
            emptyText: 'No gift code subscriptions yet.'
        });
    }

    async function loadSubscriptions({ silent = false } = {}) {
        if (!adminKey) return false;
        const res = await adminRequest('/admin/subscriptions');
        if (!res.ok || !res.data || !res.data.ok) {
            const code = res.data && res.data.error;
            if (!silent || code === 'keepsake_entitlements_unavailable' || res.status === 401) {
                showSubError(describeAdminError(code, res));
            }
            return false;
        }
        hideSubError();
        subscriptions = Array.isArray(res.data.subscriptions) ? res.data.subscriptions : [];
        if (Array.isArray(res.data.plans) && res.data.plans.length) {
            subPlans = res.data.plans.filter((p) => p && p.id).map((p) => ({
                id: String(p.id),
                label: String(p.label || PLAN_LABELS[p.id] || p.id),
                days: Number(p.days || 0),
                lifetime: Boolean(p.lifetime || p.id === 'lifetime')
            }));
        }
        renderSubscriptions();
        return true;
    }

    function showAccountsError(message) {
        if (!el.accountsError) return;
        el.accountsError.textContent = message || '';
        el.accountsError.classList.toggle('hidden', !message);
    }

    function hideAccountsError() {
        if (!el.accountsError) return;
        el.accountsError.classList.add('hidden');
        el.accountsError.textContent = '';
    }

    function formatAccountPlan(account) {
        if (!account) return 'No plan';
        const status = String(account.status || 'free');
        if (status === 'free') return 'No plan';
        if (status === 'removed') return 'Access removed';
        const label = account.planLabel || PLAN_LABELS[account.plan] || String(account.plan || 'Plan');
        return account.lifetime ? `${label} · forever` : label;
    }

    function renderAccountRow(account) {
        const userId = Number(account.userId);
        const email = String(account.email || '');
        const status = String(account.status || 'free');
        const pills = [];
        if (status === 'active') pills.push('<span class="admin-pill admin-pill--ok">Active</span>');
        else if (status === 'expired') pills.push('<span class="admin-pill admin-pill--bad">Expired</span>');
        else if (status === 'removed') pills.push('<span class="admin-pill admin-pill--bad">Removed</span>');
        else pills.push('<span class="admin-pill admin-pill--muted">Free</span>');
        if (account.paid) pills.push('<span class="admin-pill admin-pill--paid" title="Access from a completed payment">Paid</span>');
        if (account.giftAccess || account.gift) pills.push('<span class="admin-pill admin-pill--pending" title="Access from a redeemed gift code">Gift</span>');
        let untilText = '—';
        if (status === 'active') untilText = account.lifetime ? 'Never expires' : formatDateTime(account.until);
        else if (status === 'expired') untilText = `Ended ${formatDateTime(account.until)}`;
        else if (status === 'removed') untilText = 'No access';
        const updatedText = account.updatedAt ? `Updated ${formatDateTime(account.updatedAt)}` : '';
        const keepsakeCount = Math.max(0, Number(account.keepsakeCount) || 0);
        const keepsakeLabel = `${keepsakeCount} keepsake${keepsakeCount === 1 ? '' : 's'}`;
        return `<tr class="admin-sub-row admin-account-row" data-account-user="${escapeHtml(userId)}" data-account-status="${escapeHtml(status)}" data-account-paid="${account.paid ? 'true' : 'false'}" data-account-gift="${account.gift ? 'true' : 'false'}" data-account-email="${escapeHtml(email)}">`
            + `<td data-label="Account"><span class="admin-account-email">${escapeHtml(email || '—')}</span></td>`
            + `<td data-label="User ID"><code class="admin-sub-id">#${escapeHtml(userId)}</code></td>`
            + `<td data-label="Joined">${escapeHtml(formatDateTime(account.createdAt))}</td>`
            + `<td data-label="Keepsakes">${escapeHtml(keepsakeLabel)}</td>`
            + `<td data-label="Plan &amp; status"><span class="admin-sub-plan-label">${escapeHtml(formatAccountPlan(account))}</span><span class="admin-account-pills">${pills.join('')}</span></td>`
            + `<td data-label="Access until / updated"><span class="admin-account-until">${escapeHtml(untilText)}</span>${updatedText ? `<small>${escapeHtml(updatedText)}</small>` : ''}</td>`
            + `<td data-label="Actions"><button type="button" class="admin-btn admin-btn--reject admin-account-delete" data-account-delete="${escapeHtml(userId)}" title="Delete this account and its keepsakes">Delete account</button></td>`
            + `</tr>`;
    }

    function renderAccounts() {
        const counts = accountCounts || { total: 0, paid: 0, free: 0, active: 0, expired: 0, gift: 0, removed: 0 };
        const filter = accountFilter || 'all';
        if (el.accountsFilters) {
            el.accountsFilters.querySelectorAll('[data-account-filter]').forEach((chip) => {
                const key = String(chip.getAttribute('data-account-filter') || 'all');
                chip.classList.toggle('is-active', key === filter);
                chip.setAttribute('aria-pressed', key === filter ? 'true' : 'false');
                const countEl = chip.querySelector('[data-filter-count]');
                const chipCount = key === 'all' ? (counts.total ?? counts.all) : counts[key];
                if (countEl) countEl.textContent = String(Number(chipCount) || 0);
            });
        }
        if (el.accountsSummary) {
            el.accountsSummary.classList.remove('admin-pill--ok', 'admin-pill--bad', 'admin-pill--pending', 'admin-pill--muted');
            if (!accountCounts) {
                el.accountsSummary.classList.add('admin-pill--muted');
                el.accountsSummary.textContent = '—';
            } else if (!accounts.length) {
                el.accountsSummary.classList.add('admin-pill--muted');
                el.accountsSummary.textContent = filter === 'all' && !accountQuery ? 'No accounts yet' : 'No matches';
            } else {
                el.accountsSummary.classList.add('admin-pill--ok');
                const scope = Number(counts.total) || accounts.length;
                const base = scope > accounts.length
                    ? `${accounts.length} of ${scope} account${scope === 1 ? '' : 's'}`
                    : `${accounts.length} account${accounts.length === 1 ? '' : 's'}`;
                el.accountsSummary.textContent = accountsTruncated ? `${base} · first 5,000 users` : base;
            }
        }
        if (el.accountsList) el.accountsList.innerHTML = accounts.map(renderAccountRow).join('');
        if (el.accountsWrap) el.accountsWrap.classList.toggle('hidden', accounts.length === 0);
        if (el.accountsEmpty) {
            const hasError = Boolean(el.accountsError && el.accountsError.textContent && !el.accountsError.classList.contains('hidden'));
            const showEmpty = accounts.length === 0 && !hasError;
            el.accountsEmpty.classList.toggle('hidden', !showEmpty);
            if (showEmpty) {
                if (accountQuery) el.accountsEmpty.textContent = `No accounts match “${accountQuery}”.`;
                else if (filter !== 'all') el.accountsEmpty.textContent = `No ${filter} accounts.`;
                else el.accountsEmpty.textContent = 'No accounts yet.';
            }
        }
    }

    async function loadAccounts({ silent = false } = {}) {
        if (!adminKey) return false;
        const seq = ++accountsReqSeq;
        const params = new URLSearchParams();
        const q = String(accountQuery || '').trim();
        if (q) params.set('q', q);
        if (accountFilter && accountFilter !== 'all') params.set('filter', accountFilter);
        const qs = params.toString();
        const res = await adminRequest(`/admin/accounts${qs ? `?${qs}` : ''}`);
        if (seq !== accountsReqSeq) return false;
        if (!res.ok || !res.data || !res.data.ok) {
            const code = res.data && res.data.error;
            if (!silent || res.status === 401 || code === 'accounts_unavailable' || code === 'keepsake_entitlements_unavailable') {
                showAccountsError(describeAdminError(code, res));
            }
            accounts = [];
            accountCounts = null;
            accountsTruncated = false;
            renderAccounts();
            return false;
        }
        hideAccountsError();
        accounts = Array.isArray(res.data.accounts) ? res.data.accounts : [];
        accountCounts = res.data.counts && typeof res.data.counts === 'object' ? res.data.counts : null;
        accountsTruncated = Boolean(res.data.truncated);
        renderAccounts();
        return true;
    }

    async function deleteAccount(userId, btn) {
        if (accountDeleteBusy || !btn) return;
        const id = Number(userId);
        const account = accounts.find((item) => Number(item.userId) === id);
        if (!account) return;
        const keepsakeCount = Math.max(0, Number(account.keepsakeCount) || 0);
        const lines = [
            `Delete account ${account.email} (user ${id})?`,
            '',
            'This permanently removes:',
            '• the login account, active sessions and password resets',
            '• its reviews, subscription records and legacy entitlements',
            keepsakeCount > 0 ? `• ${keepsakeCount} keepsake${keepsakeCount === 1 ? '' : 's'} and ${keepsakeCount === 1 ? 'its' : 'their'} shared link${keepsakeCount === 1 ? '' : 's'}` : '• its Studio account record and keepsakes',
            '',
            'Payment and gift-purchase history is kept for records, and pending QR Ph orders are rejected. This cannot be undone.'
        ];
        if (!window.confirm(lines.join('\n'))) return;
        accountDeleteBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Deleting…';
        hideAccountsError();
        try {
            const res = await adminRequest('/admin/accounts/delete', {
                method: 'POST',
                body: { userId: id, email: account.email }
            });
            if (res.ok && res.data && res.data.ok) {
                const removed = res.data.removed || {};
                const parts = [];
                if (removed.keepsakes) parts.push(`${removed.keepsakes} keepsake${removed.keepsakes === 1 ? '' : 's'}`);
                if (removed.reviews) parts.push(`${removed.reviews} review${removed.reviews === 1 ? '' : 's'}`);
                if (removed.sessions) parts.push(`${removed.sessions} session${removed.sessions === 1 ? '' : 's'}`);
                showToast(`Deleted ${account.email}${parts.length ? ` — removed ${parts.join(', ')}` : ''}.`, 'success');
                await loadAccounts({ silent: true });
                await loadSubscriptions({ silent: true });
                await loadSummary({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                const message = describeAdminError(res.data && res.data.error, res);
                showAccountsError(message);
                showToast(message, 'error');
                if (res.status === 404 || res.status === 409) await loadAccounts({ silent: true });
            }
        } finally {
            accountDeleteBusy = false;
        }
    }

    function resetSummary() {
        if (el.statBuyers) el.statBuyers.textContent = '—';
        if (el.statKeepsakes) el.statKeepsakes.textContent = '—';
        if (el.statPurchases) el.statPurchases.textContent = '—';
        if (el.statAmountPhp) el.statAmountPhp.textContent = '—';
        if (el.statAmountUsd) el.statAmountUsd.textContent = '—';
        if (el.statAmountCombined) el.statAmountCombined.textContent = 'Combined total: —';
    }

    function renderSummary(data) {
        const buyers = Math.max(0, Math.round(Number(data && data.buyers) || 0));
        const keepsakes = Math.max(0, Math.round(Number(data && data.keepsakes) || 0));
        const purchases = Math.max(0, Math.round(Number(data && data.purchases) || 0));
        const totals = (data && typeof data.totals === 'object' && data.totals) || {};
        const phpCents = Math.max(0, Math.round(Number(totals.PHP) || 0));
        const usdCents = Math.max(0, Math.round(Number(totals.USD) || 0));
        const rawRate = Number(data && data.usdToPhp);
        const rate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 58;
        const rawCombined = Number(data && data.combinedPhp);
        const combinedCents = Number.isFinite(rawCombined)
            ? Math.max(0, Math.round(rawCombined))
            : Math.round(phpCents + usdCents * rate);
        if (el.statBuyers) el.statBuyers.textContent = String(buyers);
        if (el.statKeepsakes) el.statKeepsakes.textContent = String(keepsakes);
        if (el.statPurchases) el.statPurchases.textContent = String(purchases);
        if (el.statAmountPhp) el.statAmountPhp.textContent = formatPhp(phpCents);
        if (el.statAmountUsd) el.statAmountUsd.textContent = formatUsd(usdCents);
        if (el.statAmountCombined) {
            el.statAmountCombined.textContent = usdCents > 0
                ? `Combined total: ${formatPhp(combinedCents)} (estimate · $1 = ₱${rate.toFixed(2)})`
                : `Combined total: ${formatPhp(combinedCents)}`;
        }
    }

    async function loadSummary({ silent = false } = {}) {
        if (!adminKey) return false;
        const res = await adminRequest('/admin/summary');
        if (!res.ok || !res.data || !res.data.ok) {
            resetSummary();
            if (el.statAmountCombined) el.statAmountCombined.textContent = 'Totals unavailable';
            if (!silent) showToast(describeAdminError(res.data && res.data.error, res), 'error');
            return false;
        }
        renderSummary(res.data);
        return true;
    }

    function setQrPreview(src) {
        if (!el.qrPreview) return;
        if (src) {
            el.qrPreview.src = src;
            el.qrPreview.classList.remove('hidden');
        } else {
            el.qrPreview.removeAttribute('src');
            el.qrPreview.classList.add('hidden');
        }
    }

    function hideWalletMessages() {
        if (savedTimer) { clearTimeout(savedTimer); savedTimer = null; }
        el.walletError.classList.add('hidden');
        el.walletError.textContent = '';
        el.walletSaved.classList.add('hidden');
        el.walletSaved.textContent = '';
    }

    function showWalletError(message) {
        el.walletSaved.classList.add('hidden');
        el.walletError.textContent = message;
        el.walletError.classList.remove('hidden');
    }

    function showWalletSaved(message) {
        if (savedTimer) { clearTimeout(savedTimer); savedTimer = null; }
        el.walletError.classList.add('hidden');
        el.walletSaved.textContent = message;
        el.walletSaved.classList.remove('hidden');
        savedTimer = setTimeout(() => { el.walletSaved.classList.add('hidden'); }, 6000);
    }

    function updateWalletBadge(w) {
        if (!el.walletState) return;
        el.walletState.classList.remove('admin-pill--ok', 'admin-pill--bad', 'admin-pill--muted', 'admin-pill--pending');
        if (!w) {
            el.walletState.classList.add('admin-pill--muted');
            el.walletState.textContent = 'Not loaded';
            return;
        }
        if (w.enabled === false) {
            el.walletState.classList.add('admin-pill--bad');
            el.walletState.textContent = 'Disabled';
        } else if (w.hasQr) {
            el.walletState.classList.add('admin-pill--ok');
            el.walletState.textContent = 'Custom QR active';
        } else {
            el.walletState.classList.add('admin-pill--ok');
            el.walletState.textContent = 'Default QR active';
        }
    }

    function applyWallet(nextWallet) {
        wallet = nextWallet && typeof nextWallet === 'object' ? nextWallet : null;
        pendingQrDataUrl = '';
        removeQrFlag = false;
        if (el.qrFile) el.qrFile.value = '';
        hideWalletMessages();
        if (!wallet) {
            updateWalletBadge(null);
            setQrPreview('');
            if (el.qrHint) el.qrHint.textContent = 'QR details unavailable.';
            return;
        }
        if (el.accountName) el.accountName.value = String(wallet.accountName || '');
        if (el.note) el.note.value = String(wallet.note || '');
        if (el.enabled) el.enabled.checked = wallet.enabled !== false;
        setQrPreview(getWalletQrUrl(wallet));
        if (el.qrHint) {
            el.qrHint.textContent = wallet.hasQr
                ? 'Custom QR uploaded and active buyers see this code.'
                : 'Using the built-in Maya QR code (ROGER MORALES · @rmorales03).';
        }
        updateWalletBadge(wallet);
    }

    function readHashPage() {
        const raw = String(window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
        return ADMIN_PAGES[raw] ? raw : '';
    }

    function showAdminPage(pageKey, { updateHash = true } = {}) {
        const key = ADMIN_PAGES[pageKey] ? pageKey : 'pending';
        const meta = ADMIN_PAGES[key];
        document.querySelectorAll('[data-admin-page]').forEach((section) => {
            section.classList.toggle('hidden', section.getAttribute('data-admin-page') !== key);
        });
        document.querySelectorAll('[data-admin-nav]').forEach((link) => {
            const isActive = link.getAttribute('data-admin-nav') === key;
            link.classList.toggle('is-active', isActive);
            if (isActive) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        if (el.pageEyebrow) el.pageEyebrow.textContent = meta.eyebrow;
        if (el.pageTitle) el.pageTitle.textContent = meta.title;
        if (el.pageDesc) el.pageDesc.textContent = meta.desc;
        if (el.stats) el.stats.classList.toggle('hidden', !meta.stats);
        if (updateHash && window.location.hash !== `#${key}`) {
            try {
                history.replaceState(null, '', `#${key}`);
            } catch {
                window.location.hash = key;
            }
        }
    }

    function navigateAdminPage(pageKey) {
        if (!ADMIN_PAGES[pageKey]) return;
        if (window.location.hash === `#${pageKey}`) {
            showAdminPage(pageKey, { updateHash: false });
        } else {
            window.location.hash = pageKey;
        }
        try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch { window.scrollTo(0, 0); }
    }

    function showDashboard() {
        el.loginCard.classList.add('hidden');
        el.dashboard.classList.remove('hidden');
        el.topRefreshBtn.classList.remove('hidden');
        el.lockBtn.classList.remove('hidden');
        showAdminPage(readHashPage() || 'pending');
    }

    function lock() {
        adminKey = '';
        orders = [];
        wallet = null;
        pricing = null;
        pricingTableReady = null;
        pricingBusy = false;
        giftCodes = [];
        subscriptions = [];
        subBusy = false;
        pendingQuery = '';
        historyQuery = '';
        giftQuery = '';
        subQuery = '';
        if (el.pendingSearch) el.pendingSearch.value = '';
        if (el.historySearch) el.historySearch.value = '';
        if (el.giftSearch) el.giftSearch.value = '';
        if (el.subSearch) el.subSearch.value = '';
        accounts = [];
        accountCounts = null;
        accountsTruncated = false;
        accountQuery = '';
        accountFilter = 'all';
        accountDeleteBusy = false;
        accountsReqSeq += 1;
        if (accountSearchTimer) { clearTimeout(accountSearchTimer); accountSearchTimer = null; }
        if (el.accountsSearch) el.accountsSearch.value = '';
        giftGenerated = null;
        giftBusy = false;
        pendingQrDataUrl = '';
        removeQrFlag = false;
        clearStoredKey();
        el.loginCard.classList.remove('hidden');
        el.dashboard.classList.add('hidden');
        el.topRefreshBtn.classList.add('hidden');
        el.lockBtn.classList.add('hidden');
        el.keyInput.value = '';
        if (el.giftPlan) el.giftPlan.value = 'yearly';
        if (el.giftNote) el.giftNote.value = '';
        showLoginError('');
        el.toast.classList.add('hidden');
        renderEmailStatus(null);
        renderOrders();
        if (el.statSubsPurchased) el.statSubsPurchased.textContent = '—';
        if (el.statSubsGift) el.statSubsGift.textContent = '—';
        if (el.statGifts) el.statGifts.textContent = '—';
        resetSummary();
        applyWallet(null);
        hidePricingMessages();
        if (el.pricingGrid) el.pricingGrid.innerHTML = '';
        if (el.pricingSummary) {
            el.pricingSummary.classList.remove('admin-pill--ok', 'admin-pill--bad');
            el.pricingSummary.classList.add('admin-pill--muted');
            el.pricingSummary.textContent = '—';
        }
        setGiftGenerated(null);
        hideGiftError();
        renderGiftCodes();
        hideSubError();
        renderSubscriptions();
        hideAccountsError();
        renderAccounts();
        try { el.keyInput.focus(); } catch {}
    }

    function clearPricingSavedTimer() {
        if (pricingSavedTimer) { clearTimeout(pricingSavedTimer); pricingSavedTimer = null; }
    }

    function hidePricingMessages() {
        clearPricingSavedTimer();
        if (el.pricingError) {
            el.pricingError.classList.add('hidden');
            el.pricingError.textContent = '';
        }
        if (el.pricingSaved) {
            el.pricingSaved.classList.add('hidden');
            el.pricingSaved.textContent = '';
        }
    }

    function showPricingError(message) {
        clearPricingSavedTimer();
        if (el.pricingSaved) {
            el.pricingSaved.classList.add('hidden');
            el.pricingSaved.textContent = '';
        }
        if (!el.pricingError) return;
        el.pricingError.textContent = message || '';
        el.pricingError.classList.toggle('hidden', !message);
    }

    function showPricingSaved(message) {
        clearPricingSavedTimer();
        if (el.pricingError) {
            el.pricingError.classList.add('hidden');
            el.pricingError.textContent = '';
        }
        if (!el.pricingSaved) return;
        el.pricingSaved.textContent = message || '';
        el.pricingSaved.classList.toggle('hidden', !message);
        if (message) pricingSavedTimer = setTimeout(() => { el.pricingSaved.classList.add('hidden'); }, 6000);
    }

    function formatPricingInput(value, decimals) {
        const n = Number(value);
        if (!Number.isFinite(n) || n <= 0) return '';
        return n.toFixed(decimals);
    }

    function renderPricingEditor(source) {
        pricing = normalizeKeepsakePricingPayload(source);
        const matrix = pricing.matrix;
        if (el.pricingSummary) {
            el.pricingSummary.classList.remove('admin-pill--muted', 'admin-pill--ok', 'admin-pill--bad');
            if (pricingTableReady === false) {
                el.pricingSummary.classList.add('admin-pill--bad');
                el.pricingSummary.textContent = 'Defaults active · table missing';
            } else {
                el.pricingSummary.classList.add('admin-pill--ok');
                el.pricingSummary.textContent = `${pricing.packages.length} packages · ${KEEPSAKE_PLANS.length} plans each`;
            }
        }
        if (!el.pricingGrid) return;
        el.pricingGrid.innerHTML = pricing.packages.map((pkg) => {
            const packageRows = KEEPSAKE_PLANS.map((plan) => {
                const row = (matrix[String(pkg)] && matrix[String(pkg)][plan.id]) || { paypal: '', php: '' };
                const phpAmount = Number(row.php) > 0 ? Number(row.php) / 100 : '';
                const usdValue = escapeHtml(formatPricingInput(row.paypal, 2));
                const phpValue = escapeHtml(formatPricingInput(phpAmount, 2));
                const durationLabel = plan.lifetime ? 'One-time' : `${plan.days} days`;
                const planLabel = escapeHtml(plan.label);
                return `<div class="admin-pricing-row">`
                    + `<div class="admin-pricing-row-head"><strong>${planLabel}</strong><span>${escapeHtml(durationLabel)}</span></div>`
                    + `<div class="admin-pricing-inputs">`
                    + `<label><span>USD (PayPal)</span><div class="admin-pricing-money"><span aria-hidden="true">$</span><input type="number" inputmode="decimal" min="0.01" step="0.01" data-pricing-usd data-package="${pkg}" data-plan="${plan.id}" value="${usdValue}" placeholder="0.00" aria-label="${pkg} photos ${planLabel} PayPal price in USD"></div></label>`
                    + `<label><span>PHP (QR Ph)</span><div class="admin-pricing-money"><span aria-hidden="true">₱</span><input type="number" inputmode="decimal" min="0.01" step="0.01" data-pricing-php data-package="${pkg}" data-plan="${plan.id}" value="${phpValue}" placeholder="0.00" aria-label="${pkg} photos ${planLabel} QR Ph price in PHP"></div></label>`
                    + `</div></div>`;
            }).join('');
            return `<div class="admin-pricing-package" data-pricing-package="${pkg}">`
                + `<div class="admin-pricing-package-head"><strong>${pkg} photos</strong><span>Up to ${pkg} photos / chapters</span></div>`
                + `<div class="admin-pricing-rows">${packageRows}</div>`
                + `</div>`;
        }).join('');
    }

    function readPricingFormMatrix() {
        const packages = pricing ? pricing.packages : KEEPSAKE_PHOTO_PACKAGES.slice();
        const matrix = {};
        packages.forEach((pkg) => {
            matrix[String(pkg)] = {};
            KEEPSAKE_PLANS.forEach((plan) => {
                const usdEl = el.pricingGrid ? el.pricingGrid.querySelector(`[data-pricing-usd][data-package="${pkg}"][data-plan="${plan.id}"]`) : null;
                const phpEl = el.pricingGrid ? el.pricingGrid.querySelector(`[data-pricing-php][data-package="${pkg}"][data-plan="${plan.id}"]`) : null;
                const usd = Number(String(usdEl ? usdEl.value : '').trim());
                const php = Number(String(phpEl ? phpEl.value : '').trim());
                if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(php) || php <= 0) {
                    throw new Error('invalid_price');
                }
                matrix[String(pkg)][plan.id] = {
                    paypal: Math.round(usd * 100) / 100,
                    php: Math.round(php * 100)
                };
            });
        });
        return matrix;
    }

    async function loadPricing({ silent = false } = {}) {
        if (!adminKey) return false;
        const res = await adminRequest('/admin/pricing');
        if (!res.ok || !res.data || !res.data.ok) {
            const code = res.data && res.data.error;
            if (!silent || code === 'pricing_tables_unavailable' || res.status === 401) {
                showPricingError(describeAdminError(code, res));
            }
            return false;
        }
        hidePricingMessages();
        pricingTableReady = res.data.tableReady !== false;
        renderPricingEditor(res.data);
        return true;
    }

    async function savePricing() {
        if (pricingBusy || !adminKey) return;
        hidePricingMessages();
        let matrix;
        try {
            matrix = readPricingFormMatrix();
        } catch (err) {
            showPricingError(describeAdminError(err && err.message ? err.message : 'invalid_price'));
            return;
        }
        pricingBusy = true;
        const btn = el.savePricingBtn;
        const original = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
        try {
            const res = await adminRequest('/admin/pricing', { method: 'POST', body: { matrix } });
            if (res.ok && res.data && res.data.ok) {
                pricingTableReady = res.data.tableReady !== false;
                renderPricingEditor(res.data);
                if (typeof writeKeepsakePricingCache === 'function') {
                    writeKeepsakePricingCache(normalizeKeepsakePricingPayload(res.data));
                }
                showPricingSaved('Prices saved — buyers now see these amounts on the Subscription page and checkout.');
            } else {
                showPricingError(describeAdminError(res.data && res.data.error, res));
            }
        } finally {
            pricingBusy = false;
            if (btn) { btn.disabled = false; btn.textContent = original; }
        }
    }

    async function refreshOrders({ silent = false } = {}) {
        if (!adminKey) return false;
        const res = await adminRequest('/admin/manual/orders');
        if (!res.ok || !res.data || !res.data.ok) {
            if (!silent) showToast(describeAdminError(res.data && res.data.error, res), 'error');
            return false;
        }
        orders = Array.isArray(res.data.orders) ? res.data.orders : [];
        if (typeof res.data.emailConfigured === 'boolean') renderEmailStatus(res.data.emailConfigured);
        renderOrders();
        return true;
    }

    async function loadWallet() {
        const res = await adminRequest('/admin/manual/wallets');
        if (!res.ok || !res.data || !res.data.ok) {
            showWalletError(describeAdminError(res.data && res.data.error, res));
            return false;
        }
        if (typeof res.data.emailConfigured === 'boolean') renderEmailStatus(res.data.emailConfigured);
        applyWallet(res.data.wallet);
        return true;
    }

    async function refreshAll() {
        if (refreshingAll || !adminKey) return;
        refreshingAll = true;
        const btns = [el.topRefreshBtn, el.refreshBtn2].filter(Boolean);
        btns.forEach((btn) => { btn.disabled = true; });
        try {
            await refreshOrders({ silent: false });
            await loadSummary({ silent: false });
            await loadWallet();
            await loadPricing({ silent: false });
            await loadGiftCodes({ silent: false });
            await loadSubscriptions({ silent: false });
            await loadAccounts({ silent: false });
        } finally {
            refreshingAll = false;
            btns.forEach((btn) => { btn.disabled = false; });
        }
    }

    async function unlock(key, { auto = false } = {}) {
        const cleanKey = String(key || '').trim();
        if (!cleanKey) {
            showLoginError('Enter your admin key to continue.');
            return;
        }
        if (!getApiBase()) {
            showLoginError('The Cloudflare Worker endpoint is missing on this page. Check the meta tag or upload the updated page.');
            return;
        }
        showLoginError('');
        const btn = el.unlockBtn;
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Checking…';
        adminKey = cleanKey;
        const ok = await refreshOrders({ silent: true });
        btn.disabled = false;
        btn.textContent = originalText;
        if (!ok) {
            const probe = await adminRequest('/admin/manual/orders');
            const message = describeAdminError(probe.data && probe.data.error, probe);
            adminKey = '';
            if (!auto) {
                clearStoredKey();
                showLoginError(message);
            } else {
                clearStoredKey();
                showLoginError(message);
            }
            return;
        }
        storeKey(cleanKey);
        showDashboard();
        await loadSummary({ silent: true });
        await loadWallet();
        await loadPricing({ silent: true });
        await loadGiftCodes({ silent: true });
        await loadSubscriptions({ silent: true });
        await loadAccounts({ silent: true });
    }

    async function approveOrder(orderRef, btn) {
        if (actionBusy || !orderRef) return;
        const order = orders.find((o) => o && o.orderRef === orderRef);
        const message = `Approve ${orderRef}?\n\nMark ${formatPhp(order && order.amount)} from ${order && order.senderName ? order.senderName : 'this buyer'} as received and unlock keepsake ${order && order.keepsakeId ? order.keepsakeId : ''}?`;
        if (!window.confirm(message)) return;
        actionBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Approving…';
        try {
            const res = await adminRequest('/admin/manual/approve', { method: 'POST', body: { orderRef } });
            if (res.ok && res.data && res.data.ok) {
                const updated = res.data.order && typeof res.data.order === 'object' ? res.data.order : {};
                const target = updated.keepsakeId || (order && order.keepsakeId) || 'keepsake';
                const buyer = updated.email || (order && order.email) || 'buyer';
                showToast(`Approved ${orderRef} — ${target} unlocked for ${buyer}.`, 'success');
                await refreshOrders({ silent: true });
                await loadSummary({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                showToast(describeAdminError(res.data && res.data.error, res), 'error');
                if (res.status === 404 || res.status === 409) await refreshOrders({ silent: true });
            }
        } finally {
            actionBusy = false;
        }
    }

    async function rejectOrder(orderRef, btn) {
        if (actionBusy || !orderRef) return;
        const order = orders.find((o) => o && o.orderRef === orderRef);
        const message = `Reject ${orderRef}?\n\n${order && order.senderName ? order.senderName + "'s" : 'The buyer\'s'} submission will be marked as not verified, and the keepsake stays locked. The buyer can submit another reference.`;
        if (!window.confirm(message)) return;
        actionBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Rejecting…';
        try {
            const res = await adminRequest('/admin/manual/reject', { method: 'POST', body: { orderRef } });
            if (res.ok && res.data && res.data.ok) {
                showToast(`Rejected ${orderRef}. The buyer can submit a new reference.`, 'info');
                await refreshOrders({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                showToast(describeAdminError(res.data && res.data.error, res), 'error');
                if (res.status === 404 || res.status === 409) await refreshOrders({ silent: true });
            }
        } finally {
            actionBusy = false;
        }
    }

    async function generateGiftCode() {
        if (giftBusy || !adminKey) return;
        const plan = String(el.giftPlan?.value || 'yearly');
        const note = String(el.giftNote?.value || '').trim();
        hideGiftError();
        giftBusy = true;
        const btn = el.generateGiftBtn;
        const original = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Generating…'; }
        try {
            const res = await adminRequest('/admin/gift/codes', { method: 'POST', body: { plan, note } });
            if (res.ok && res.data && res.data.ok && res.data.code) {
                setGiftGenerated(res.data.code);
                if (el.giftNote) el.giftNote.value = '';
                showToast(`Gift code ${res.data.code.code} created for ${formatGiftPlan(res.data.code)}.`, 'success');
                await loadGiftCodes({ silent: true });
            } else {
                showGiftError(describeAdminError(res.data && res.data.error, res));
            }
        } finally {
            giftBusy = false;
            if (btn) { btn.disabled = false; btn.textContent = original; }
        }
    }

    async function revokeGiftCode(codeValue, btn) {
        if (giftBusy || !codeValue) return;
        const gift = giftCodes.find((g) => g && g.code === codeValue);
        const message = `Revoke ${codeValue}?\n\nThis unused gift code (${gift ? formatGiftPlan(gift) : 'gift'}) will stop working immediately. This cannot be undone.`;
        if (!window.confirm(message)) return;
        giftBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Revoking…';
        try {
            const res = await adminRequest('/admin/gift/revoke', { method: 'POST', body: { code: codeValue } });
            if (res.ok && res.data && res.data.ok) {
                if (giftGenerated && giftGenerated.code === codeValue) setGiftGenerated(null);
                showToast(`Revoked ${codeValue}. It can no longer be redeemed.`, 'info');
                await loadGiftCodes({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                showGiftError(describeAdminError(res.data && res.data.error, res));
                showToast(describeAdminError(res.data && res.data.error, res), 'error');
                if (res.status === 404 || res.status === 409) await loadGiftCodes({ silent: true });
            }
        } finally {
            giftBusy = false;
        }
    }

    async function removeGiftCode(codeValue, btn) {
        if (giftBusy || !codeValue) return;
        const gift = giftCodes.find((g) => g && g.code === codeValue);
        const usedKeepsake = gift && gift.status === 'used' ? String(gift.usedKeepsakeId || '') : '';
        const message = usedKeepsake
            ? `Remove ${codeValue}?\n\nThis gift code was redeemed for keepsake ${usedKeepsake}. Removing it deletes the gift code row and immediately removes that keepsake's access (the watermark and QR/link lock come back). This cannot be undone.`
            : `Remove ${codeValue}?\n\nThis deletes the gift code row permanently.${gift && gift.status === 'used' ? ' Any keepsake access linked to it is removed immediately.' : ''} This cannot be undone.`;
        if (!window.confirm(message)) return;
        giftBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Removing…';
        try {
            const res = await adminRequest('/admin/gift/remove', { method: 'POST', body: { code: codeValue } });
            if (res.ok && res.data && res.data.ok) {
                const removed = res.data.removed || {};
                if (giftGenerated && giftGenerated.code === codeValue) setGiftGenerated(null);
                hideGiftError();
                const accessNote = removed.accessRemoved ? ` Access for keepsake ${removed.usedKeepsakeId} was removed.` : '';
                showToast(`Removed ${codeValue} — gift code row deleted.${accessNote}`, 'info');
                await loadGiftCodes({ silent: true });
                await loadSubscriptions({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                showGiftError(describeAdminError(res.data && res.data.error, res));
                showToast(describeAdminError(res.data && res.data.error, res), 'error');
                if (res.status === 404) await loadGiftCodes({ silent: true });
            }
        } finally {
            giftBusy = false;
        }
    }

    async function performSubscriptionAction(action, keepsakeId, btn) {
        if (subBusy || !keepsakeId) return;
        const row = el.dashboard.querySelector(`[data-sub-keepsake="${keepsakeId}"]`);
        const select = row ? row.querySelector('[data-sub-plan]') : null;
        const sub = subscriptions.find((s) => s && s.keepsakeId === keepsakeId);
        const email = (sub && sub.email) || 'this user';
        const planId = select ? String(select.value || 'yearly') : 'yearly';
        const plan = subPlans.find((p) => p.id === planId) || { id: planId, label: PLAN_LABELS[planId] || planId, days: 0, lifetime: planId === 'lifetime' };
        const planLabel = plan.lifetime ? 'Lifetime' : plan.label;
        let message = '';
        if (action === 'give') {
            message = `Give ${planLabel} access to keepsake ${keepsakeId} for ${email}?\n\nThis starts ${planLabel} from today${plan.lifetime ? ' and never expires' : ''}.`;
        } else if (action === 'renew') {
            const alreadyLifetime = Boolean(sub && sub.lifetime);
            message = alreadyLifetime
                ? `Renew keepsake ${keepsakeId} for ${email}?\n\nThis keepsake is already Lifetime — it stays Lifetime forever.`
                : `Renew keepsake ${keepsakeId} for ${email}?\n\nThis extends ${planLabel} from ${sub && Number(sub.until) > Date.now() ? formatDateTime(sub.until) : 'today'}${plan.lifetime ? ' and makes it Lifetime forever' : ''}.`;
        } else {
            message = `Remove access for keepsake ${keepsakeId} (${email})?\n\nThis clears the subscription immediately — the QR pass, link and watermark-free preview lock again. The record stays in this table so you can give access back later.`;
        }
        if (!window.confirm(message)) return;
        subBusy = true;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = action === 'give' ? 'Giving…' : action === 'renew' ? 'Renewing…' : 'Removing…';
        hideSubError();
        try {
            const res = await adminRequest('/admin/subscriptions/access', {
                method: 'POST',
                body: { keepsakeId, action, plan: planId }
            });
            if (res.ok && res.data && res.data.ok) {
                const updated = res.data.subscription || {};
                const nowLabel = updated.planLabel || planLabel;
                if (action === 'remove') {
                    showToast(`Access removed — keepsake ${keepsakeId} is locked again for ${email}.`, 'info');
                } else if (action === 'renew') {
                    showToast(`Renewed — keepsake ${keepsakeId} access extended (${nowLabel}) for ${email}.`, 'success');
                } else {
                    showToast(`Access given — keepsake ${keepsakeId} is now ${nowLabel} for ${email}.`, 'success');
                }
                await loadSubscriptions({ silent: true });
            } else {
                btn.disabled = false;
                btn.textContent = original;
                const errMsg = describeAdminError(res.data && res.data.error, res);
                showSubError(errMsg);
                showToast(errMsg, 'error');
                if (res.status === 404 || res.status === 409) await loadSubscriptions({ silent: true });
            }
        } finally {
            subBusy = false;
        }
    }

    async function copyGiftCode(btn) {
        if (!giftGenerated || !giftGenerated.code) return;
        const code = giftGenerated.code;
        const original = btn.textContent;
        let copied = false;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(code);
                copied = true;
            }
        } catch {}
        if (!copied) {
            try {
                const area = document.createElement('textarea');
                area.value = code;
                area.setAttribute('readonly', '');
                area.style.position = 'fixed';
                area.style.opacity = '0';
                document.body.appendChild(area);
                area.select();
                copied = document.execCommand('copy');
                document.body.removeChild(area);
            } catch {}
        }
        btn.textContent = copied ? 'Copied!' : 'Select & copy';
        showToast(copied ? `Copied ${code}.` : 'Could not copy automatically — select the code and copy it.', copied ? 'success' : 'info');
        setTimeout(() => { if (btn.textContent === 'Copied!' || btn.textContent === 'Select & copy') btn.textContent = original; }, 2000);
    }

    document.querySelectorAll('[data-admin-nav]').forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            navigateAdminPage(String(link.getAttribute('data-admin-nav') || 'pending'));
        });
    });

    window.addEventListener('hashchange', () => {
        if (!adminKey || el.dashboard.classList.contains('hidden')) return;
        const key = readHashPage();
        showAdminPage(key || 'pending');
        try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch { window.scrollTo(0, 0); }
    });

    el.loginForm.addEventListener('submit', (event) => {
        event.preventDefault();
        unlock(el.keyInput.value);
    });

    el.lockBtn.addEventListener('click', lock);

    [el.topRefreshBtn, el.refreshBtn2].forEach((btn) => {
        btn?.addEventListener('click', refreshAll);
    });

    el.dashboard.addEventListener('click', (event) => {
        const pageLink = event.target.closest('a[href^="#"]');
        if (pageLink && el.dashboard.contains(pageLink)) {
            const key = String(pageLink.getAttribute('href') || '').replace(/^#/, '').toLowerCase();
            if (ADMIN_PAGES[key]) {
                event.preventDefault();
                navigateAdminPage(key);
                return;
            }
        }
        const approveBtn = event.target.closest('[data-approve-ref]');
        if (approveBtn) {
            approveOrder(approveBtn.getAttribute('data-approve-ref'), approveBtn);
            return;
        }
        const rejectBtn = event.target.closest('[data-reject-ref]');
        if (rejectBtn) {
            rejectOrder(rejectBtn.getAttribute('data-reject-ref'), rejectBtn);
            return;
        }
        const revokeGiftBtn = event.target.closest('[data-revoke-gift]');
        if (revokeGiftBtn) {
            revokeGiftCode(revokeGiftBtn.getAttribute('data-revoke-gift'), revokeGiftBtn);
            return;
        }
        const removeGiftBtn = event.target.closest('[data-remove-gift]');
        if (removeGiftBtn) {
            removeGiftCode(removeGiftBtn.getAttribute('data-remove-gift'), removeGiftBtn);
            return;
        }
        const subGiveBtn = event.target.closest('[data-sub-give]');
        if (subGiveBtn) {
            performSubscriptionAction('give', subGiveBtn.getAttribute('data-sub-give'), subGiveBtn);
            return;
        }
        const subRenewBtn = event.target.closest('[data-sub-renew]');
        if (subRenewBtn) {
            performSubscriptionAction('renew', subRenewBtn.getAttribute('data-sub-renew'), subRenewBtn);
            return;
        }
        const subRemoveBtn = event.target.closest('[data-sub-remove]');
        if (subRemoveBtn) {
            performSubscriptionAction('remove', subRemoveBtn.getAttribute('data-sub-remove'), subRemoveBtn);
            return;
        }
        const accountDeleteBtn = event.target.closest('[data-account-delete]');
        if (accountDeleteBtn) {
            deleteAccount(accountDeleteBtn.getAttribute('data-account-delete'), accountDeleteBtn);
        }
    });

    el.pendingSearch?.addEventListener('input', () => {
        pendingQuery = String(el.pendingSearch.value || '').trim();
        renderOrders();
    });

    el.historySearch?.addEventListener('input', () => {
        historyQuery = String(el.historySearch.value || '').trim();
        renderOrders();
    });

    el.giftSearch?.addEventListener('input', () => {
        giftQuery = String(el.giftSearch.value || '').trim();
        renderGiftCodes();
    });

    el.subSearch?.addEventListener('input', () => {
        subQuery = String(el.subSearch.value || '').trim();
        renderSubscriptions();
    });

    el.accountsSearch?.addEventListener('input', () => {
        accountQuery = String(el.accountsSearch.value || '').trim();
        if (accountSearchTimer) clearTimeout(accountSearchTimer);
        accountSearchTimer = setTimeout(() => {
            accountSearchTimer = null;
            loadAccounts({ silent: true });
        }, 180);
    });

    el.accountsFilters?.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-account-filter]');
        if (!chip) return;
        const next = String(chip.getAttribute('data-account-filter') || 'all');
        if (!['all', 'paid', 'free', 'active', 'expired', 'gift', 'removed'].includes(next)) return;
        if (next === accountFilter) return;
        accountFilter = next;
        if (accountSearchTimer) { clearTimeout(accountSearchTimer); accountSearchTimer = null; }
        renderAccounts();
        loadAccounts({ silent: true });
    });

    el.giftForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        generateGiftCode();
    });
    el.giftCopyBtn?.addEventListener('click', () => copyGiftCode(el.giftCopyBtn));
    el.giftPlan?.addEventListener('change', hideGiftError);
    el.giftNote?.addEventListener('input', hideGiftError);

    el.pricingForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        savePricing();
    });
    el.reloadPricingBtn?.addEventListener('click', () => {
        if (pricingBusy) return;
        hidePricingMessages();
        loadPricing({ silent: false });
    });
    el.pricingGrid?.addEventListener('input', hidePricingMessages);

    el.qrFile?.addEventListener('change', () => {
        const file = el.qrFile.files && el.qrFile.files[0];
        if (!file) return;
        hideWalletMessages();
        if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
            showWalletError('Choose a PNG, JPG, or WEBP image for the QR code.');
            el.qrFile.value = '';
            return;
        }
        if (file.size > MAX_QR_FILE_BYTES) {
            showWalletError('That image is too large. Use a PNG/JPG under 680 KB.');
            el.qrFile.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            if (!/^data:image\/(png|jpeg|webp);base64,/i.test(result)) {
                showWalletError('Could not read that image. Try another PNG/JPG file.');
                return;
            }
            pendingQrDataUrl = result;
            removeQrFlag = false;
            setQrPreview(result);
            if (el.qrHint) el.qrHint.textContent = 'New QR preview — click Save QR Ph settings to publish it to buyers.';
        };
        reader.onerror = () => showWalletError('Could not read that image. Try another PNG/JPG file.');
        reader.readAsDataURL(file);
    });

    el.removeQrBtn?.addEventListener('click', () => {
        hideWalletMessages();
        pendingQrDataUrl = '';
        removeQrFlag = true;
        if (el.qrFile) el.qrFile.value = '';
        setQrPreview(getDefaultQrStaticUrl());
        if (el.qrHint) el.qrHint.textContent = 'Default Maya QR will be used after you click Save QR Ph settings.';
    });

    el.walletForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        hideWalletMessages();
        const body = {
            accountName: String(el.accountName?.value || '').trim(),
            note: String(el.note?.value || '').trim(),
            enabled: Boolean(el.enabled?.checked)
        };
        if (pendingQrDataUrl) body.qrDataUrl = pendingQrDataUrl;
        if (removeQrFlag) body.removeQr = true;
        const btn = el.saveWalletBtn;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Saving…';
        try {
            const res = await adminRequest('/admin/manual/wallets', { method: 'POST', body });
            if (res.ok && res.data && res.data.ok) {
                if (typeof res.data.emailConfigured === 'boolean') renderEmailStatus(res.data.emailConfigured);
                applyWallet(res.data.wallet);
                showWalletSaved(body.enabled
                    ? 'Saved — buyers now see these QR Ph details on the Subscription page.'
                    : 'Saved — QR Ph payments are now hidden from buyers.');
            } else {
                showWalletError(describeAdminError(res.data && res.data.error, res));
            }
        } finally {
            btn.disabled = false;
            btn.textContent = original;
        }
    });

    el.emailStatus?.classList.add('hidden');

    const storedKey = readStoredKey();
    if (storedKey) {
        el.keyInput.value = storedKey;
        renderEmailStatus(null);
        unlock(storedKey, { auto: true });
    }
})();
