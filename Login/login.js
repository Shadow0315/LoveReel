(() => {
    const authHeadingText = document.getElementById('authHeadingText');
    const authSubtitleText = document.getElementById('authSubtitleText');
    const authInfoText = document.getElementById('authInfoText');
    const authMainPanel = document.getElementById('authMainPanel');
    const forgotPasswordPanel = document.getElementById('forgotPasswordPanel');
    const resetPasswordPanel = document.getElementById('resetPasswordPanel');

    const authForm = document.getElementById('authForm');
    const authEmailInput = document.getElementById('authEmailInput');
    const authPasswordInput = document.getElementById('authPasswordInput');
    const authPasswordToggleBtn = document.getElementById('authPasswordToggleBtn');
    const authEmailError = document.getElementById('authEmailError');
    const authPasswordError = document.getElementById('authPasswordError');
    const authErrorText = document.getElementById('authErrorText');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const modeLoginTabBtn = document.getElementById('modeLoginTabBtn');
    const modeRegisterTabBtn = document.getElementById('modeRegisterTabBtn');
    const forgotPasswordLinkBtn = document.getElementById('forgotPasswordLinkBtn');

    const forgotPasswordForm = document.getElementById('forgotPasswordForm');
    const forgotEmailInput = document.getElementById('forgotEmailInput');
    const forgotEmailError = document.getElementById('forgotEmailError');
    const forgotStatusText = document.getElementById('forgotStatusText');
    const forgotSubmitBtn = document.getElementById('forgotSubmitBtn');
    const forgotBackBtn = document.getElementById('forgotBackBtn');

    const resetPasswordForm = document.getElementById('resetPasswordForm');
    const resetPasswordInput = document.getElementById('resetPasswordInput');
    const resetPasswordConfirmInput = document.getElementById('resetPasswordConfirmInput');
    const resetPasswordError = document.getElementById('resetPasswordError');
    const resetErrorText = document.getElementById('resetErrorText');
    const resetSubmitBtn = document.getElementById('resetSubmitBtn');
    const resetBackBtn = document.getElementById('resetBackBtn');
    const resetRequestNewBtn = document.getElementById('resetRequestNewBtn');

    const EMAIL_MAX_LENGTH = 254;
    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const PASSWORD_MIN_LENGTH = 6;
    const PASSWORD_MAX_LENGTH = 64;

    let authMode = 'login';
    let activeResetToken = '';

    function normalizeEmail(value) {
        return String(value || '').trim().toLowerCase();
    }

    function setPasswordVisibility(visible) {
        if (!authPasswordInput || !authPasswordToggleBtn) return;
        authPasswordInput.type = visible ? 'text' : 'password';
        authPasswordToggleBtn.setAttribute('aria-pressed', String(visible));
        authPasswordToggleBtn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
        authPasswordToggleBtn.title = visible ? 'Hide password' : 'Show password';
    }

    authPasswordToggleBtn?.addEventListener('click', () => {
        setPasswordVisibility(authPasswordInput.type === 'password');
    });

    function getEmailError(value) {
        const email = normalizeEmail(value);
        if (!email) return 'Email is required.';
        if (email.length > EMAIL_MAX_LENGTH) return `Email must be at most ${EMAIL_MAX_LENGTH} characters.`;
        if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address (for example, you@example.com).';
        const at = email.indexOf('@');
        const local = email.slice(0, at);
        const domain = email.slice(at + 1);
        if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..') || domain.includes('..')) {
            return 'Enter a valid email address (for example, you@example.com).';
        }
        return '';
    }

    function getPasswordError(value) {
        const password = value || '';
        if (!password) return 'Password is required.';
        if (password.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
        if (password.length > PASSWORD_MAX_LENGTH) return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
        return '';
    }

    function setAuthFieldError(field, message) {
        const input = field === 'email' ? authEmailInput : authPasswordInput;
        const errorEl = field === 'email' ? authEmailError : authPasswordError;
        if (!input || !errorEl) return;
        if (message) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
            input.classList.add('form-input--invalid');
            input.setAttribute('aria-invalid', 'true');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
            input.classList.remove('form-input--invalid');
            input.removeAttribute('aria-invalid');
        }
    }

    function clearAuthFieldErrors() {
        setAuthFieldError('email', '');
        setAuthFieldError('password', '');
    }

    function clearAuthError() {
        authErrorText.classList.add('hidden');
        authErrorText.textContent = '';
    }

    function showAuthError(message) {
        authErrorText.textContent = message;
        authErrorText.classList.remove('hidden');
    }

    function showAuthInfo(message) {
        if (!authInfoText) return;
        if (!message) {
            authInfoText.classList.add('hidden');
            authInfoText.textContent = '';
            return;
        }
        authInfoText.textContent = message;
        authInfoText.classList.remove('hidden');
    }

    function setForgotError(message) {
        if (!forgotEmailInput || !forgotEmailError) return;
        if (message) {
            forgotEmailError.textContent = message;
            forgotEmailError.classList.remove('hidden');
            forgotEmailInput.classList.add('form-input--invalid');
            forgotEmailInput.setAttribute('aria-invalid', 'true');
        } else {
            forgotEmailError.textContent = '';
            forgotEmailError.classList.add('hidden');
            forgotEmailInput.classList.remove('form-input--invalid');
            forgotEmailInput.removeAttribute('aria-invalid');
        }
    }

    function setForgotStatus(message) {
        if (!forgotStatusText) return;
        if (message) {
            forgotStatusText.textContent = message;
            forgotStatusText.classList.remove('hidden');
        } else {
            forgotStatusText.textContent = '';
            forgotStatusText.classList.add('hidden');
        }
    }

    function clearResetErrors() {
        if (resetPasswordError) {
            resetPasswordError.textContent = '';
            resetPasswordError.classList.add('hidden');
        }
        if (resetErrorText) {
            resetErrorText.textContent = '';
            resetErrorText.classList.add('hidden');
        }
        [resetPasswordInput, resetPasswordConfirmInput].forEach((input) => {
            if (!input) return;
            input.classList.remove('form-input--invalid');
            input.removeAttribute('aria-invalid');
        });
    }

    function showResetFieldError(message) {
        if (!resetPasswordError) return;
        resetPasswordError.textContent = message;
        resetPasswordError.classList.remove('hidden');
        resetPasswordInput?.classList.add('form-input--invalid');
        resetPasswordConfirmInput?.classList.add('form-input--invalid');
        resetPasswordInput?.setAttribute('aria-invalid', 'true');
        resetPasswordConfirmInput?.setAttribute('aria-invalid', 'true');
    }

    function showResetError(message) {
        if (!resetErrorText) return;
        resetErrorText.textContent = message;
        resetErrorText.classList.remove('hidden');
    }

    function setButtonBusy(button, busy, busyLabel, idleLabel) {
        if (!button) return;
        button.disabled = busy;
        button.textContent = busy ? busyLabel : idleLabel;
    }

    function clearResetUrl() {
        try {
            const url = new URL(window.location.href);
            if (url.searchParams.has('reset')) {
                url.searchParams.delete('reset');
                history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
            }
        } catch {}
    }

    authEmailInput.addEventListener('input', () => {
        clearAuthError();
        if (!authEmailError.classList.contains('hidden')) {
            setAuthFieldError('email', getEmailError(authEmailInput.value));
        }
    });
    authEmailInput.addEventListener('blur', () => {
        if (authEmailInput.value.trim()) {
            setAuthFieldError('email', getEmailError(authEmailInput.value));
        }
    });
    authPasswordInput.addEventListener('input', () => {
        clearAuthError();
        if (!authPasswordError.classList.contains('hidden')) {
            setAuthFieldError('password', getPasswordError(authPasswordInput.value));
        }
    });
    authPasswordInput.addEventListener('blur', () => {
        if (authPasswordInput.value) {
            setAuthFieldError('password', getPasswordError(authPasswordInput.value));
        }
    });

    forgotEmailInput?.addEventListener('input', () => {
        setForgotError('');
        setForgotStatus('');
    });
    resetPasswordInput?.addEventListener('input', clearResetErrors);
    resetPasswordConfirmInput?.addEventListener('input', clearResetErrors);

    function setAuthMode(mode) {
        authMode = mode === 'register' ? 'register' : 'login';
        clearAuthError();
        clearAuthFieldErrors();
        showAuthInfo('');
        setPasswordVisibility(false);

        const isLogin = authMode === 'login';
        modeLoginTabBtn.classList.toggle('auth-tab--active', isLogin);
        modeRegisterTabBtn.classList.toggle('auth-tab--active', !isLogin);
        modeLoginTabBtn.setAttribute('aria-selected', String(isLogin));
        modeRegisterTabBtn.setAttribute('aria-selected', String(!isLogin));

        authSubtitleText.textContent = isLogin
            ? 'Sign in to open your studio.'
            : 'Create an account to start your keepsake.';
        authSubmitBtn.textContent = isLogin ? 'Login' : 'Create Account';
        authEmailInput.placeholder = isLogin ? 'you@example.com' : 'you@example.com';
        authPasswordInput.placeholder = isLogin ? 'Enter password' : 'Create password';
        authPasswordInput.autocomplete = isLogin ? 'current-password' : 'new-password';
    }

    function showAuthView(view) {
        clearAuthError();
        clearAuthFieldErrors();
        showAuthInfo('');
        setPasswordVisibility(false);
        setForgotError('');
        setForgotStatus('');
        clearResetErrors();

        authMainPanel.classList.toggle('hidden', view !== 'main');
        forgotPasswordPanel.classList.toggle('hidden', view !== 'forgot');
        resetPasswordPanel.classList.toggle('hidden', view !== 'reset');

        if (view === 'forgot') {
            authHeadingText.textContent = 'Forgot password';
            authSubtitleText.textContent = "Enter your account email and we'll send you a reset link.";
            forgotSubmitBtn.textContent = 'Send reset link';
            forgotSubmitBtn.disabled = false;
        } else if (view === 'reset') {
            authHeadingText.textContent = 'Reset password';
            authSubtitleText.textContent = 'Choose a new password for your account.';
            resetSubmitBtn.textContent = 'Update password';
            resetSubmitBtn.disabled = false;
        } else {
            authHeadingText.textContent = 'Welcome';
            setAuthMode(authMode);
        }
    }

    modeLoginTabBtn.addEventListener('click', () => setAuthMode('login'));
    modeRegisterTabBtn.addEventListener('click', () => setAuthMode('register'));

    forgotPasswordLinkBtn.addEventListener('click', () => {
        const prefill = normalizeEmail(authEmailInput.value);
        showAuthView('forgot');
        forgotEmailInput.value = prefill;
        forgotEmailInput.focus();
    });

    forgotBackBtn?.addEventListener('click', () => {
        showAuthView('main');
        authEmailInput.focus();
    });

    forgotPasswordForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = normalizeEmail(forgotEmailInput.value);
        setForgotError('');
        setForgotStatus('');

        const emailError = getEmailError(email);
        if (emailError) {
            setForgotError(emailError);
            forgotEmailInput.focus();
            return;
        }
        if (!getApiBase()) {
            showAuthInfo('Password reset is not available right now. Please try again later.');
            return;
        }
        setButtonBusy(forgotSubmitBtn, true, 'Sending…', 'Send reset link');
        try {
            const siteBase = new URL('../', window.location.href).href;
            const remote = await apiRequest('/auth/forgot-password', { method: 'POST', body: { email, siteBase } });
            if (remote.ok && remote.data?.ok) {
                forgotEmailInput.value = '';
                setForgotStatus('If an account exists for that email, we sent a password reset link. Check your inbox and spam folder. The link expires in 30 minutes.');
                return;
            }
            if (remote.network) {
                showAuthInfo("We couldn't send the reset email right now. Please check your connection and try again.");
            } else if (remote.status === 400 && remote.data?.error === 'invalid_email') {
                setForgotError('Enter a valid email address (for example, you@example.com).');
            } else {
                showAuthInfo('Password reset is temporarily unavailable. Please try again later.');
            }
        } finally {
            setButtonBusy(forgotSubmitBtn, false, 'Sending…', 'Send reset link');
        }
    });

    function goBackToLoginFromReset() {
        activeResetToken = '';
        clearResetUrl();
        resetPasswordForm?.reset();
        const saved = getStoredSession();
        if (saved && !saved.expiredRemote) {
            const target = hasCompletedOnboarding(saved.email) ? takePostAuthRedirect('') : '';
            if (!target) clearPostAuthRedirect();
            window.location.replace(target || '../Intro/');
            return;
        }
        showAuthView('main');
        authEmailInput.focus();
    }

    resetBackBtn?.addEventListener('click', goBackToLoginFromReset);

    resetRequestNewBtn?.addEventListener('click', () => {
        activeResetToken = '';
        clearResetUrl();
        const prefill = normalizeEmail(authEmailInput.value);
        showAuthView('forgot');
        forgotEmailInput.value = prefill;
        forgotEmailInput.focus();
    });

    resetPasswordForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearResetErrors();
        const password = resetPasswordInput.value;
        const confirm = resetPasswordConfirmInput.value;
        if (!activeResetToken) {
            showResetError('This reset link is invalid or has expired. Request a new one.');
            return;
        }
        if (!password && !confirm) {
            showResetFieldError('Enter and confirm your new password.');
            resetPasswordInput.focus();
            return;
        }
        const passwordError = getPasswordError(password);
        if (passwordError) {
            showResetFieldError(passwordError);
            resetPasswordInput.focus();
            return;
        }
        if (!confirm) {
            showResetFieldError('Confirm your new password.');
            resetPasswordConfirmInput.focus();
            return;
        }
        if (password !== confirm) {
            showResetFieldError('Passwords do not match.');
            resetPasswordConfirmInput.focus();
            return;
        }
        if (!getApiBase()) {
            showResetError('Password reset is not available right now. Please try again later.');
            return;
        }
        setButtonBusy(resetSubmitBtn, true, 'Updating…', 'Update password');
        try {
            const remote = await apiRequest('/auth/reset-password', { method: 'POST', body: { token: activeResetToken, password } });
            if (remote.ok && remote.data?.ok) {
                const resetEmail = normalizeEmail(remote.data.email || '');
                const current = getStoredSession();
                if (!current || !resetEmail || normalizeEmail(current.email) === resetEmail) {
                    try { localStorage.removeItem(SESSION_KEY); } catch {}
                }
                if (resetEmail) {
                    const reg = getAccountsRegistry();
                    if (reg[resetEmail]) {
                        reg[resetEmail] = {
                            ...reg[resetEmail],
                            email: resetEmail,
                            passwordHash: await hashPassword(password)
                        };
                        delete reg[resetEmail].remoteToken;
                        delete reg[resetEmail].remoteTokenExpiresAt;
                        saveAccountsRegistry(reg);
                    }
                }
                activeResetToken = '';
                clearResetUrl();
                resetPasswordForm.reset();
                showAuthView('main');
                setAuthMode('login');
                if (resetEmail) authEmailInput.value = resetEmail;
                showAuthInfo('Password updated. You can now log in with your new password.');
                authPasswordInput.value = '';
                authPasswordInput.focus();
                return;
            }
            if (remote.network) {
                showResetError("We couldn't reach the server. Please check your connection and try again.");
            } else if (remote.status === 400 && remote.data?.error === 'invalid_reset_token') {
                showResetError('This reset link is invalid or has expired. Request a new one.');
            } else if (remote.status === 400 && remote.data?.error === 'invalid_password') {
                showResetFieldError('Password must be 6–64 characters.');
            } else {
                showResetError('Password reset is temporarily unavailable. Please try again later.');
            }
        } finally {
            setButtonBusy(resetSubmitBtn, false, 'Updating…', 'Update password');
        }
    });

    function proceedAfterAuth(email, isNewAccount) {
        localStorage.setItem(SESSION_KEY, email);
        const target = hasCompletedOnboarding(email) ? takePostAuthRedirect('') : '';
        if (!target) clearPostAuthRedirect();
        setSessionNotice(
            WELCOME_NOTICE_KEY,
            isNewAccount ? `Account created for ${email}!` : `Welcome back, ${email}!`
        );
        window.location.href = target || '../Intro/';
    }

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = normalizeEmail(authEmailInput.value);
        const password = authPasswordInput.value;
        const cleanKey = email;

        clearAuthError();

        if (!email || !password) {
            setAuthFieldError('email', email ? '' : 'Email is required.');
            setAuthFieldError('password', password ? '' : 'Password is required.');
            showAuthError('Enter your email and password.');
            return;
        }

        const emailError = getEmailError(email);
        const passwordError = getPasswordError(password);
        if (emailError || passwordError) {
            setAuthFieldError('email', emailError);
            setAuthFieldError('password', passwordError);
            showAuthError(emailError || passwordError);
            return;
        }

        const registry = getAccountsRegistry();
        const passwordHash = await hashPassword(password);

        if (authMode === 'register') {
            if (registry[cleanKey]) {
                setAuthFieldError('email', 'An account with this email already exists.');
                setAuthFieldError('password', '');
                showAuthError('That account already exists. Switch to Login instead.');
                return;
            }
            setAuthFieldError('email', '');
            setAuthFieldError('password', '');

            let remoteSession = null;
            let remoteEmail = email;
            if (getApiBase()) {
                const remote = await apiRequest('/auth/register', { method: 'POST', body: { email, password } });
                if (remote.ok && remote.data?.token) {
                    remoteSession = { token: remote.data.token, expiresAt: remote.data.expiresAt || 0 };
                    remoteEmail = normalizeEmail(remote.data.email || email);
                } else if (remote.status === 409) {
                    setAuthFieldError('email', 'An account with this email already exists.');
                    setAuthFieldError('password', '');
                    showAuthError('That account already exists online. Switch to Login instead.');
                    return;
                } else if (remote.status === 400 && remote.data?.error === 'invalid_email') {
                    setAuthFieldError('email', 'Enter a valid email address (for example, you@example.com).');
                    showAuthError('That email address is not valid.');
                    return;
                } else if (remote.status === 400 && remote.data?.error === 'invalid_password') {
                    setAuthFieldError('password', 'Password must be 6–64 characters.');
                    showAuthError('Password must be 6–64 characters.');
                    return;
                }
            }

            const entry = {
                email: remoteEmail,
                passwordHash,
                createdAt: new Date().toISOString()
            };
            if (remoteSession) {
                entry.remoteToken = remoteSession.token;
                entry.remoteTokenExpiresAt = remoteSession.expiresAt;
            }
            registry[cleanKey] = entry;
            saveAccountsRegistry(registry);
            proceedAfterAuth(remoteEmail, true);
        } else {
            const existing = registry[cleanKey];
            const matchesHash = existing && existing.passwordHash && existing.passwordHash === passwordHash;
            const matchesLegacy = existing && !existing.passwordHash && existing.password === password;
            const localMatches = Boolean(matchesHash || matchesLegacy);

            if (getApiBase()) {
                const remote = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
                if (remote.ok && remote.data?.token) {
                    const accountEmail = normalizeEmail(remote.data.email || existing?.email || email);
                    const prevEntry = existing || {};
                    const nextEntry = {
                        ...prevEntry,
                        email: accountEmail,
                        passwordHash,
                        createdAt: prevEntry.createdAt || new Date().toISOString(),
                        remoteToken: remote.data.token,
                        remoteTokenExpiresAt: remote.data.expiresAt || 0
                    };
                    delete nextEntry.password;
                    registry[cleanKey] = nextEntry;
                    saveAccountsRegistry(registry);
                    setAuthFieldError('email', '');
                    setAuthFieldError('password', '');
                    proceedAfterAuth(accountEmail, false);
                    return;
                }
                if (remote.status === 401) {
                    if (localMatches) {
                        const provision = await apiRequest('/auth/register', { method: 'POST', body: { email: existing.email || email, password } });
                        if (provision.ok && provision.data?.token) {
                            const accountEmail = normalizeEmail(provision.data.email || existing.email || email);
                            registry[cleanKey] = {
                                email: accountEmail,
                                passwordHash,
                                createdAt: existing.createdAt || new Date().toISOString(),
                                remoteToken: provision.data.token,
                                remoteTokenExpiresAt: provision.data.expiresAt || 0
                            };
                            saveAccountsRegistry(registry);
                            setAuthFieldError('email', '');
                            setAuthFieldError('password', '');
                            proceedAfterAuth(accountEmail, false);
                            return;
                        }
                        if (provision.status === 409) {
                            setAuthFieldError('email', '');
                            setAuthFieldError('password', 'Incorrect password for this account.');
                            showAuthError('Incorrect password for this account.');
                            return;
                        }
                    } else {
                        setAuthFieldError('email', '');
                        setAuthFieldError('password', '');
                        showAuthError(existing ? 'Incorrect password for this account.' : 'Incorrect email or password.');
                        return;
                    }
                }
            }

            if (!localMatches) {
                setAuthFieldError('email', '');
                setAuthFieldError('password', '');
                showAuthError(existing ? 'Incorrect password for this account.' : 'Account not found.');
                return;
            }
            setAuthFieldError('email', '');
            setAuthFieldError('password', '');
            if (matchesLegacy) {
                registry[cleanKey] = { ...existing, passwordHash };
                delete registry[cleanKey].password;
                saveAccountsRegistry(registry);
            }
            proceedAfterAuth(existing.email || email, false);
        }
    });

    const initialParams = new URLSearchParams(window.location.search || '');
    const resetToken = (initialParams.get('reset') || '').trim();
    setAuthMode('login');
    showAuthView('main');

    if (resetToken) {
        activeResetToken = resetToken;
        showAuthView('reset');
        resetPasswordInput?.focus();
        return;
    }

    const saved = getStoredSession();
    if (saved && !saved.expiredRemote) {
        const target = hasCompletedOnboarding(saved.email) ? takePostAuthRedirect('') : '';
        if (!target) clearPostAuthRedirect();
        window.location.replace(target || '../Intro/');
    } else if (saved && saved.expiredRemote) {
        try { localStorage.removeItem(SESSION_KEY); } catch {}
        updateRegistryRemoteSession(saved.email, null);
        showAuthInfo('Your cloud session expired — please log in again.');
    } else {
        const notice = takeSessionNotice(LOGOUT_NOTICE_KEY);
        if (notice) showAuthInfo(notice);
    }
})();
