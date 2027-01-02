// Shared LoveReel helpers used by Login, Intro, Studio and Subscription.
const SESSION_KEY = 'loverel_current_session_v2';
const ACCOUNTS_KEY = 'loverel_accounts_registry_v2';
const ACCOUNT_DATA_PREFIX = 'loverel_user_data_v1_';
const SUBSCRIPTION_CACHE_PREFIX = 'loverel_subscription_v1_';
const TERMS_CONSENT_PREFIX = 'loverel_terms_v1_';
const INTRO_SEEN_PREFIX = 'loverel_intro_seen_v1_';
const TERMS_VERSION = '2026-12-30';
const LOGOUT_NOTICE_KEY = 'loverel_logout_notice_v1';
const WELCOME_NOTICE_KEY = 'loverel_welcome_notice_v1';
const CHECKOUT_ORIGIN_KEY = 'loverel_checkout_origin_v1';
const IDLE_LOGOUT_MS = 5 * 60 * 1000;
const IDLE_ACTIVITY_EVENTS = [
    'pointerdown', 'pointermove', 'mousedown', 'mousemove',
    'touchstart', 'touchmove', 'keydown', 'wheel', 'scroll', 'input', 'click'
];

function getShareEndpointTemplate() {
    if (typeof window.__LOVEREL_SHARE_ENDPOINT__ === 'string' && window.__LOVEREL_SHARE_ENDPOINT__.trim()) {
        return window.__LOVEREL_SHARE_ENDPOINT__.trim();
    }
    const meta = document.querySelector('meta[name="loverel-share-endpoint"]');
    return meta?.getAttribute('content')?.trim() || '';
}

function isConfiguredEndpoint(template) {
    return Boolean(template) && !template.includes('YOUR-ENDPOINT') && !template.includes('YOUR-WORKER');
}

function isValidShareId(id) {
    return /^[a-zA-Z0-9_-]{4,40}$/.test(String(id || '').trim());
}

function buildEndpointUrl(template, shareId) {
    const cleanId = encodeURIComponent(shareId);
    if (template.includes('{id}')) return template.replace('{id}', cleanId);
    return `${template.replace(/\/+$/, '')}/${cleanId}`;
}

async function hashPassword(password) {
    if (!window.crypto?.subtle) return password;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function getApiBase() {
    const template = getShareEndpointTemplate();
    if (!isConfiguredEndpoint(template)) return '';
    const base = template.replace(/\/keepsakes(?:\/.*)?$/i, '').replace(/\/+$/, '');
    return /^https?:\/\//i.test(base) ? base : '';
}

async function apiRequest(path, { method = 'GET', body, token, keepalive = false } = {}) {
    const base = getApiBase();
    if (!base) return { ok: false, network: true, status: 0, data: null };
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
    try {
        const res = await fetch(`${base}${path}`, {
            method,
            headers: {
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            cache: 'no-store',
            keepalive,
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

function getAccountsRegistry() {
    try {
        return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
    } catch {
        return {};
    }
}

function saveAccountsRegistry(reg) {
    try {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(reg));
    } catch {}
}

function getRemoteSession(username) {
    const entry = getAccountsRegistry()[String(username || '').trim().toLowerCase()];
    if (!entry || !entry.remoteToken) return null;
    if (entry.remoteTokenExpiresAt && Date.now() >= Number(entry.remoteTokenExpiresAt)) return null;
    return { token: entry.remoteToken, expiresAt: Number(entry.remoteTokenExpiresAt) || 0 };
}

function updateRegistryRemoteSession(username, session) {
    const reg = getAccountsRegistry();
    const key = String(username || '').trim().toLowerCase();
    if (!key || !reg[key]) return;
    if (session) {
        reg[key] = { ...reg[key], remoteToken: session.token, remoteTokenExpiresAt: session.expiresAt || 0 };
    } else {
        const next = { ...reg[key] };
        delete next.remoteToken;
        delete next.remoteTokenExpiresAt;
        reg[key] = next;
    }
    saveAccountsRegistry(reg);
}

// Returns { email, entry, expiredRemote } for the stored session, or null when signed out.
function getStoredSession() {
    let raw = '';
    try { raw = (localStorage.getItem(SESSION_KEY) || '').trim(); } catch {}
    if (!raw) return null;
    const registry = getAccountsRegistry();
    const entry = registry[raw.toLowerCase()];
    if (!entry) return null;
    const email = entry.email || raw;
    const expiredRemote = Boolean(entry.remoteToken && getApiBase() && !getRemoteSession(email));
    return { email, entry, expiredRemote };
}

function getTermsConsentKey(username) {
    return `${TERMS_CONSENT_PREFIX}${String(username || '').trim().toLowerCase()}`;
}

function getTermsConsent(username) {
    if (!username) return null;
    try {
        const raw = localStorage.getItem(getTermsConsentKey(username));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === TERMS_VERSION && parsed.acceptedAt) return parsed;
        return null;
    } catch {
        return null;
    }
}

function hasAcceptedTerms(username) {
    return Boolean(getTermsConsent(username));
}

function saveTermsConsent(username) {
    const record = { version: TERMS_VERSION, acceptedAt: new Date().toISOString() };
    if (username) {
        try { localStorage.setItem(getTermsConsentKey(username), JSON.stringify(record)); } catch {}
    }
    return record;
}

function clearTermsConsent(username) {
    if (!username) return;
    try { localStorage.removeItem(getTermsConsentKey(username)); } catch {}
}

function getIntroSeenKey(username) {
    return `${INTRO_SEEN_PREFIX}${String(username || '').trim().toLowerCase()}`;
}

function hasSeenIntro(username) {
    if (!username) return false;
    try { return Boolean(localStorage.getItem(getIntroSeenKey(username))); } catch { return false; }
}

function markIntroSeen(username) {
    if (!username) return;
    try { localStorage.setItem(getIntroSeenKey(username), new Date().toISOString()); } catch {}
}

function hasCompletedOnboarding(username) {
    return hasAcceptedTerms(username) || hasSeenIntro(username);
}

function setSessionNotice(key, message) {
    try {
        if (message) sessionStorage.setItem(key, message);
        else sessionStorage.removeItem(key);
    } catch {}
}

function takeSessionNotice(key) {
    try {
        const message = sessionStorage.getItem(key) || '';
        sessionStorage.removeItem(key);
        return message;
    } catch {
        return '';
    }
}

function getSubscriptionCacheKey(username) {
    return `${SUBSCRIPTION_CACHE_PREFIX}${String(username || '').trim().toLowerCase()}`;
}

function readSubscriptionCache(username) {
    if (!username) return null;
    try {
        const raw = localStorage.getItem(getSubscriptionCacheKey(username));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : null;
    } catch {
        return null;
    }
}

function writeSubscriptionCache(username, data) {
    if (!username || !data) return;
    try {
        localStorage.setItem(getSubscriptionCacheKey(username), JSON.stringify({ savedAt: Date.now(), data }));
    } catch {}
}

const PRO_SCOPES = ['couple', 'friend', 'group'];

function getSubscriptionScopes(subscription) {
    const out = {
        couple: { pro: false, until: 0 },
        friend: { pro: false, until: 0 },
        group: { pro: false, until: 0 }
    };
    if (!subscription || typeof subscription !== 'object') return out;
    const now = Date.now();
    const source = subscription.scopes && typeof subscription.scopes === 'object' ? subscription.scopes : null;
    if (source) {
        PRO_SCOPES.forEach((scope) => {
            const entry = source[scope];
            const until = Number(entry?.until || 0);
            const active = Boolean(entry?.pro) && (!until || until > now);
            out[scope] = { pro: active, until: active ? until : 0 };
        });
        return out;
    }
    // Payloads from before per-category plans only had account-wide Pro.
    const until = Number(subscription.proUntil || 0);
    const active = Boolean(subscription.pro) && (!until || until > now);
    PRO_SCOPES.forEach((scope) => {
        out[scope] = { pro: active, until: active ? until : 0 };
    });
    return out;
}

function isScopePro(subscription, scope) {
    const key = String(scope || '').toLowerCase();
    if (!PRO_SCOPES.includes(key)) return isProActive(subscription);
    return getSubscriptionScopes(subscription)[key].pro;
}

function isProActive(subscription) {
    if (!subscription) return false;
    const scopes = getSubscriptionScopes(subscription);
    return PRO_SCOPES.some((scope) => scopes[scope].pro);
}

// Subscriptions are sold per keepsake/result. Only 1 year and Lifetime are offered.
const KEEPSAKE_PLANS = [
    { id: 'yearly', duration: 'yearly', label: '1 year', days: 365, lifetime: false },
    { id: 'lifetime', duration: 'lifetime', label: 'Lifetime', days: 0, lifetime: true }
];

const KEEPSAKE_PLAN_ALIASES = {
    yearly: 'yearly',
    year: 'yearly',
    '1year': 'yearly',
    '1yr': 'yearly',
    annual: 'yearly',
    lifetime: 'lifetime',
    forever: 'lifetime'
};

const KEEPSAKE_PHOTO_PACKAGES = [3, 5, 10];
const DEFAULT_KEEPSAKE_PHOTO_PACKAGE = 3;
const KEEPSAKE_PACKAGE_PRICE_DEFAULTS = {
    3: {
        yearly: { paypal: 3.99, php: 19900 },
        lifetime: { paypal: 7.99, php: 39900 }
    },
    5: {
        yearly: { paypal: 4.99, php: 24900 },
        lifetime: { paypal: 9.99, php: 49900 }
    },
    10: {
        yearly: { paypal: 7.99, php: 39900 },
        lifetime: { paypal: 14.99, php: 74900 }
    }
};
const PRICING_CACHE_KEY = 'loverel_pricing_v1';
const PRICING_CACHE_TTL_MS = 60 * 1000;
const REVIEW_PROMPT_KEY = 'loverel_review_prompt_v1';

function markReviewPromptPending() {
    try { localStorage.setItem(REVIEW_PROMPT_KEY, '1'); } catch {}
}

function consumeReviewPromptPending() {
    try {
        const pending = localStorage.getItem(REVIEW_PROMPT_KEY);
        if (pending) localStorage.removeItem(REVIEW_PROMPT_KEY);
        return Boolean(pending);
    } catch {
        return false;
    }
}

function normalizeKeepsakePhotoPackage(value, fallback = DEFAULT_KEEPSAKE_PHOTO_PACKAGE) {
    const n = Math.floor(Number(value));
    if (KEEPSAKE_PHOTO_PACKAGES.includes(n)) return n;
    const fb = Math.floor(Number(fallback));
    return KEEPSAKE_PHOTO_PACKAGES.includes(fb) ? fb : DEFAULT_KEEPSAKE_PHOTO_PACKAGE;
}

// Returns a purchasable package that fits the number of photos used by the keepsake.
function normalizeKeepsakePhotoPackageForCount(count, preferred = 0) {
    const used = Math.max(0, Math.floor(Number(count) || 0));
    const pref = Math.floor(Number(preferred));
    if (KEEPSAKE_PHOTO_PACKAGES.includes(pref) && pref >= used) return pref;
    return KEEPSAKE_PHOTO_PACKAGES.find((p) => p >= used) || KEEPSAKE_PHOTO_PACKAGES[KEEPSAKE_PHOTO_PACKAGES.length - 1];
}

function getKeepsakePhotoPackageLabel(count) {
    return `${normalizeKeepsakePhotoPackage(count)} photos`;
}

function formatKeepsakePhpCents(cents) {
    const value = Number(cents);
    if (!Number.isFinite(value) || value <= 0) return '—';
    return `₱${(value / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

function formatKeepsakeUsd(amount) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return '—';
    return `$${value.toFixed(2)}`;
}

function buildDefaultKeepsakePricingMatrix() {
    const out = {};
    KEEPSAKE_PHOTO_PACKAGES.forEach((pkg) => {
        out[String(pkg)] = {};
        KEEPSAKE_PLANS.forEach((plan) => {
            const d = KEEPSAKE_PACKAGE_PRICE_DEFAULTS[pkg][plan.id];
            out[String(pkg)][plan.id] = { paypal: d.paypal, php: d.php };
        });
    });
    return out;
}

function normalizeKeepsakePricingMatrix(raw) {
    const out = buildDefaultKeepsakePricingMatrix();
    if (!raw || typeof raw !== 'object') return out;
    KEEPSAKE_PHOTO_PACKAGES.forEach((pkg) => {
        const entry = raw[pkg] ?? raw[String(pkg)] ?? raw[`${pkg}_photos`];
        if (!entry || typeof entry !== 'object') return;
        KEEPSAKE_PLANS.forEach((plan) => {
            const row = entry[plan.id] ?? entry[plan.duration];
            if (!row || typeof row !== 'object') return;
            const paypal = Number(row.paypal ?? row.paypalAmount ?? row.paypal_amount);
            const phpRaw = row.php ?? row.phpCents ?? row.php_cents;
            const php = Number(phpRaw);
            if (Number.isFinite(paypal) && paypal > 0) out[String(pkg)][plan.id].paypal = Math.round(paypal * 100) / 100;
            if (Number.isFinite(php) && php > 0) out[String(pkg)][plan.id].php = Math.round(php);
        });
    });
    return out;
}

function normalizeKeepsakePricingPayload(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const packages = Array.isArray(source.packages) && source.packages.length
        ? source.packages
            .map((p) => normalizeKeepsakePhotoPackage(typeof p === 'object' ? (p.count ?? p.photos) : p, 0))
            .filter((p, i, arr) => p && arr.indexOf(p) === i)
        : KEEPSAKE_PHOTO_PACKAGES.slice();
    if (!packages.length) packages.push(...KEEPSAKE_PHOTO_PACKAGES);
    packages.sort((a, b) => a - b);
    return {
        ok: true,
        defaultPackage: normalizeKeepsakePhotoPackage(source.defaultPackage ?? source.default_package, DEFAULT_KEEPSAKE_PHOTO_PACKAGE),
        packages,
        matrix: normalizeKeepsakePricingMatrix(source.matrix || source.pricing || source)
    };
}

function readKeepsakePricingCache() {
    try {
        const raw = localStorage.getItem(PRICING_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.savedAt || Date.now() - Number(parsed.savedAt) > PRICING_CACHE_TTL_MS) return null;
        return normalizeKeepsakePricingPayload(parsed.data);
    } catch {
        return null;
    }
}

function writeKeepsakePricingCache(data) {
    try {
        localStorage.setItem(PRICING_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
    } catch {}
}

async function fetchKeepsakePricing({ force = false } = {}) {
    if (!force) {
        const cached = readKeepsakePricingCache();
        if (cached) return cached;
    }
    if (getApiBase()) {
        const res = await apiRequest('/pricing');
        if (res.ok && res.data && typeof res.data === 'object') {
            const data = normalizeKeepsakePricingPayload(res.data);
            writeKeepsakePricingCache(data);
            return data;
        }
    }
    return normalizeKeepsakePricingPayload(null);
}

function getKeepsakePackagePrices(pricing, packageCount, planId) {
    const normalized = normalizeKeepsakePricingPayload(pricing);
    const pkg = normalizeKeepsakePhotoPackage(packageCount, normalized.defaultPackage);
    const id = normalizeKeepsakePlanId(planId) || 'yearly';
    const row = normalized.matrix[String(pkg)] && normalized.matrix[String(pkg)][id]
        ? normalized.matrix[String(pkg)][id]
        : KEEPSAKE_PACKAGE_PRICE_DEFAULTS[pkg][id];
    return { paypal: Number(row.paypal), php: Number(row.php) };
}

function normalizeKeepsakePlanId(value) {
    const raw = String(value || '').trim().toLowerCase();
    return KEEPSAKE_PLAN_ALIASES[raw] || '';
}

function getKeepsakePlanMeta(planId) {
    const id = normalizeKeepsakePlanId(planId);
    if (!id) return null;
    const plan = KEEPSAKE_PLANS.find((p) => p.id === id);
    return plan ? { ...plan } : null;
}

// Legacy entitlements and gift codes may carry plans that are no longer sold.
const LEGACY_PLAN_LABELS = { monthly: '1 month', semiannual: '6 months' };

function getKeepsakePlanLabel(planId) {
    const meta = getKeepsakePlanMeta(planId);
    if (meta) return meta.label;
    return LEGACY_PLAN_LABELS[String(planId || '').trim().toLowerCase()] || '';
}

function createEmptyKeepsakeEntitlement(keepsakeId = '') {
    return {
        id: String(keepsakeId || '').trim(),
        pro: false,
        active: false,
        expired: false,
        lifetime: false,
        until: 0,
        plan: null,
        duration: null,
        state: 'free',
        label: 'Free'
    };
}

// Resolves this keepsake's own entitlement from a subscription payload ({ keepsakes: { <id>: {...} } }).
function getKeepsakeEntitlement(subscription, keepsakeId) {
    const id = String(keepsakeId || '').trim();
    const empty = createEmptyKeepsakeEntitlement(id);
    if (!id || !subscription || typeof subscription !== 'object') return empty;
    const map = subscription.keepsakes && typeof subscription.keepsakes === 'object' ? subscription.keepsakes : null;
    if (!map || !Object.prototype.hasOwnProperty.call(map, id)) return empty;
    const entry = map[id];
    if (!entry || typeof entry !== 'object') return empty;
    const rawPlan = entry.plan ? String(entry.plan).trim().toLowerCase() : '';
    const rawDuration = entry.duration ? String(entry.duration).trim().toLowerCase() : '';
    const removed = Boolean(entry.removed) || rawPlan === 'removed' || rawDuration === 'removed';
    const plan = rawPlan && rawPlan !== 'removed' ? String(entry.plan) : null;
    const duration = rawDuration && rawDuration !== 'removed' ? String(entry.duration) : plan;
    if (removed) {
        return {
            id,
            pro: false,
            active: false,
            expired: true,
            lifetime: false,
            until: 0,
            plan,
            duration,
            state: 'expired',
            removed: true,
            label: getKeepsakePlanLabel(plan || duration) || 'Subscription'
        };
    }
    const lifetime = Boolean(entry.lifetime)
        || Number(entry.isLifetime ?? entry.is_lifetime ?? 0) === 1
        || plan === 'lifetime'
        || duration === 'lifetime';
    if (lifetime) {
        return {
            id,
            pro: true,
            active: true,
            expired: false,
            lifetime: true,
            until: 0,
            plan: 'lifetime',
            duration: 'lifetime',
            state: 'active',
            label: getKeepsakePlanLabel('lifetime')
        };
    }
    const until = Number(entry.until || 0);
    const active = until > Date.now();
    const expired = !active && until > 0;
    return {
        id,
        pro: active,
        active,
        expired,
        lifetime: false,
        until,
        plan,
        duration,
        state: active ? 'active' : expired ? 'expired' : 'free',
        label: getKeepsakePlanLabel(plan || duration) || 'Free'
    };
}

function isKeepsakePro(subscription, keepsakeId) {
    return getKeepsakeEntitlement(subscription, keepsakeId).pro;
}

const POST_AUTH_REDIRECT_KEY = 'loverel_after_auth_v1';
const CHECKOUT_RETURN_KEY = 'loverel_checkout_return_v1';

function clearPostAuthRedirect() {
    try { sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY); } catch {}
}

function setPostAuthRedirect(target) {
    try {
        if (!target) sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
        else sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, String(target));
    } catch {}
}

function isSafePostAuthRedirect(value) {
    const raw = String(value || '').trim();
    if (!raw || raw.length > 600) return false;
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return false;
    try {
        const resolved = new URL(raw, location.origin);
        if (resolved.origin !== location.origin) return false;
        return /\/(?:Subscription\/(?:index\.html)?|rewind\.html)$/i.test(resolved.pathname);
    } catch {
        return false;
    }
}

// Reads the stored redirect without clearing it; the Login page consumes it after the guard peek.
function peekPostAuthRedirect(fallback = '') {
    try {
        const raw = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY) || '';
        return isSafePostAuthRedirect(raw) ? raw : fallback;
    } catch {
        return fallback;
    }
}

// Returns the stored Subscription/rewind redirect (e.g. after a renewal login) and clears it.
function takePostAuthRedirect(fallback = '') {
    let raw = '';
    try {
        raw = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY) || '';
        sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    } catch {}
    return isSafePostAuthRedirect(raw) ? raw : fallback;
}

// Same-origin rewind/result URL the buyer returns to after paying from the viewer paywall.
function isSafeCheckoutReturnTarget(value) {
    const raw = String(value || '').trim();
    if (!raw || raw.length > 600) return false;
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return false;
    try {
        const resolved = new URL(raw, location.origin);
        if (resolved.origin !== location.origin) return false;
        return /\/rewind\.html$/i.test(resolved.pathname);
    } catch {
        return false;
    }
}

function setCheckoutReturnTarget(target) {
    try {
        if (isSafeCheckoutReturnTarget(target)) sessionStorage.setItem(CHECKOUT_RETURN_KEY, String(target));
        else sessionStorage.removeItem(CHECKOUT_RETURN_KEY);
    } catch {}
}

function getCheckoutReturnTarget() {
    try {
        const raw = sessionStorage.getItem(CHECKOUT_RETURN_KEY) || '';
        return isSafeCheckoutReturnTarget(raw) ? raw : '';
    } catch {
        return '';
    }
}

function clearCheckoutReturnTarget() {
    try { sessionStorage.removeItem(CHECKOUT_RETURN_KEY); } catch {}
}

// Rewind/result URL that reopens the embedded subscription form after login.
function buildRewindPayUrl(keepsakeId, planId = '', renew = false) {
    const id = String(keepsakeId || '').trim();
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return '';
    const params = new URLSearchParams();
    params.set('qr', '1');
    params.set('id', id);
    params.set('pay', '1');
    const plan = String(planId || '').trim().toLowerCase();
    if (plan === 'yearly' || plan === 'lifetime') params.set('plan', plan);
    if (renew) params.set('renew', '1');
    return `/rewind.html?${params.toString()}`;
}

const PAID_PASSES_PREFIX = 'loverel_paid_passes_v1_';

function getPaidPassesStorageKey(username) {
    return `${PAID_PASSES_PREFIX}${String(username || '').trim().toLowerCase()}`;
}

function readPaidPassSnapshots(username) {
    if (!username) return {};
    try {
        const raw = localStorage.getItem(getPaidPassesStorageKey(username));
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

// Remembers paid keepsakes so expired/ended passes stay in My QR passes even when the server list omits them.
function rememberPaidPassSnapshots(username, keepsakes) {
    if (!username || !keepsakes || typeof keepsakes !== 'object') return;
    const existing = readPaidPassSnapshots(username);
    let changed = false;
    Object.keys(keepsakes).forEach((id) => {
        if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return;
        const entry = keepsakes[id];
        if (!entry || typeof entry !== 'object') return;
        const prev = existing[id] && typeof existing[id] === 'object' ? existing[id] : null;
        const rawPlan = entry.plan ? String(entry.plan).trim().toLowerCase() : '';
        const rawDuration = entry.duration ? String(entry.duration).trim().toLowerCase() : '';
        const removed = Boolean(entry.removed) || rawPlan === 'removed' || rawDuration === 'removed';
        const lifetime = Boolean(entry.lifetime)
            || Number(entry.isLifetime ?? entry.is_lifetime ?? 0) === 1
            || rawPlan === 'lifetime'
            || rawDuration === 'lifetime';
        const next = {
            id,
            plan: !removed && rawPlan ? String(entry.plan) : ((prev && prev.plan) || null),
            duration: !removed && rawDuration ? String(entry.duration) : ((prev && prev.duration) || (!removed && rawPlan ? String(entry.plan) : null)),
            lifetime: !removed && lifetime,
            until: !removed && !lifetime ? Number(entry.until || (prev && prev.until) || 0) : Number((prev && prev.until) || 0),
            ended: removed,
            savedAt: (prev && prev.savedAt) || Date.now()
        };
        if (prev && JSON.stringify(prev) === JSON.stringify(next)) return;
        existing[id] = next;
        changed = true;
    });
    if (!changed) return;
    try { localStorage.setItem(getPaidPassesStorageKey(username), JSON.stringify(existing)); } catch {}
}

// Uses the cached status when present unless force=true; returns the apiRequest result (or null without cloud session).
// Passing keepsakeId/pkg requests a keepsake-specific payload (package-aware plans) and bypasses the shared cache.
async function fetchSubscriptionStatus(username, { force = false, keepsakeId = '', pkg = 0 } = {}) {
    if (!username) return null;
    const cleanKeepsakeId = String(keepsakeId || '').trim();
    const rawPkg = Math.floor(Number(pkg));
    const packageCount = KEEPSAKE_PHOTO_PACKAGES.includes(rawPkg) ? rawPkg : 0;
    const query = new URLSearchParams();
    if (cleanKeepsakeId) query.set('keepsake', cleanKeepsakeId);
    if (packageCount) query.set('pkg', String(packageCount));
    const queryString = query.toString();
    if (!queryString && !force) {
        const cached = readSubscriptionCache(username);
        if (cached) return { ok: true, cached: true, status: 200, data: cached };
    }
    const session = getRemoteSession(username);
    if (!getApiBase() || !session) return null;
    const res = await apiRequest(`/subscription${queryString ? `?${queryString}` : ''}`, { token: session.token });
    if (res.ok && res.data) writeSubscriptionCache(username, res.data);
    return res;
}

let loverelToastTimeout;
function showToast(msg, isError = false) {
    const toastBox = document.getElementById('toastBox');
    const toastMessage = document.getElementById('toastMessage');
    const toastIcon = document.getElementById('toastIcon');
    if (!toastBox || !toastMessage) return;
    toastMessage.textContent = msg;
    if (toastIcon) {
        toastIcon.className = isError
            ? 'w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0'
            : 'w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0';
    }
    toastBox.classList.remove('translate-y-24', 'opacity-0');
    clearTimeout(loverelToastTimeout);
    loverelToastTimeout = setTimeout(() => toastBox.classList.add('translate-y-24', 'opacity-0'), 2800);
}
