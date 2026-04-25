// ============================================================
// CodeRush - Main Application Logic
// ============================================================

const API = {
    auth:        'api/auth.php',
    snippets:    'api/snippets.php',
    game:        'api/game.php',
    leaderboard: 'api/leaderboard.php',
    stats:       'api/stats.php',
};

// ============================================================
// State
// ============================================================
const state = {
    user:           null,
    currentSnippet: null,
    selectedLang:   'html',
    selectedMode:   'normal',
    // Game state
    startTime:      null,
    timerInterval:  null,
    timeLeft:       60,
    wpm:            0,
    accuracy:       100,
    errors:         0,
    score:          0,
    streak:         0,
    totalTyped:     0,
    correctTyped:   0,
    gameActive:     false,
    // Settings
    settings: {
        sfx:         true,
        music:       false,
        screenShake: true,
        volume:      70,
    },
};

// ============================================================
// Programmer jokes / error messages for Game Over
// ============================================================
const JOKES = [
    'Unexpected \'{\' on line 32.',
    'NullPointerException: skill not found.',
    'Error 404: Focus not found.',
    'Segmentation fault (core dumped).',
    'TypeError: fingers is not a function.',
    '// TODO: practice more',
    'git commit -m "fix typos"',
    'undefined is not a keyboard shortcut.',
    'while (true) { practice(); }',
    'Stack overflow... of mistakes.',
];

// ============================================================
// Page Navigation
// ============================================================
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const page = document.getElementById('page-' + pageId);
    if (page) page.classList.add('active');
}

// ============================================================
// Toast notifications
// ============================================================
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'show ' + type;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = ''; }, 3000);
}

// ============================================================
// API helpers
// ============================================================
async function apiPost(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return res.json();
}

async function apiGet(url, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(url + (q ? '?' + q : ''));
    return res.json();
}

// ============================================================
// AUTH
// ============================================================
async function checkSession() {
    try {
        const data = await apiGet(API.auth, { action: 'check' });
        if (data.success) {
            state.user = data.user;
            showMenu();
        } else {
            showPage('login');
        }
    } catch {
        showPage('login');
    }
}

async function doLogin() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    if (!username || !password) return showToast('Isi semua field!', 'error');

    const btn = document.getElementById('btn-login');
    btn.disabled = true; btn.textContent = 'LOADING...';

    const data = await apiPost(API.auth + '?action=login', { username, password });
    btn.disabled = false; btn.textContent = 'LOGIN';

    if (data.success) {
        state.user = data.user;
        showToast('Selamat datang, ' + data.user.username + '!', 'success');
        showMenu();
    } else {
        showToast(data.message, 'error');
    }
}

async function doRegister() {
    const username = document.getElementById('reg-username').value.trim();
    const email    = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm  = document.getElementById('reg-confirm').value;

    if (!username || !email || !password) return showToast('Isi semua field!', 'error');
    if (password !== confirm) return showToast('Password tidak cocok!', 'error');

    const btn = document.getElementById('btn-register');
    btn.disabled = true; btn.textContent = 'LOADING...';

    const data = await apiPost(API.auth + '?action=register', { username, email, password });
    btn.disabled = false; btn.textContent = 'DAFTAR';

    if (data.success) {
        showToast(data.message, 'success');
        showPage('login');
    } else {
        showToast(data.message, 'error');
    }
}

async function doLogout() {
    await apiGet(API.auth, { action: 'logout' });
    state.user = null;
    showPage('login');
}

// ============================================================
// Menu
// ============================================================
function showMenu() {
    document.getElementById('user-name').textContent = state.user?.username || '';
    showPage('menu');
}

// ============================================================
// Language Selection
// ============================================================
function showLanguagePage() {
    // Reset selections
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('selected'));
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('selected'));
    // Default selections
    selectLang('html');
    selectMode('normal');
    showPage('language');
}

function selectLang(lang) {
    state.selectedLang = lang;
    document.querySelectorAll('.lang-btn').forEach(b => {
        b.classList.toggle('selected', b.dataset.lang === lang);
    });
}

function selectMode(mode) {
    state.selectedMode = mode;
    document.querySelectorAll('.mode-btn').forEach(b => {
        b.classList.toggle('selected', b.dataset.mode === mode);
    });
}

// ============================================================
// GAME ENGINE
// ============================================================
async function startGame() {
    // Fetch snippet from backend
    showPage('game');
    const display = document.getElementById('code-display');
    display.innerHTML = '<div class="spinner"></div>';

    try {
        const data = await apiGet(API.snippets, {
            language: state.selectedLang,
            difficulty: state.selectedMode === 'easy'   ? 'easy'
                      : state.selectedMode === 'hard'   ? 'hard'
                      : null,
        });

        if (!data.success) {
            showToast('Gagal memuat snippet: ' + data.message, 'error');
            showPage('language');
            return;
        }

        state.currentSnippet = data.snippet;
        initGame(data.snippet.code_content);
    } catch (e) {
        showToast('Koneksi gagal. Pastikan server PHP berjalan.', 'error');
        showPage('language');
    }
}

function initGame(codeText) {
    // Reset state
    state.startTime    = null;
    state.wpm          = 0;
    state.accuracy     = 100;
    state.errors       = 0;
    state.score        = 0;
    state.streak       = 0;
    state.totalTyped   = 0;
    state.correctTyped = 0;
    state.gameActive   = true;

    clearInterval(state.timerInterval);

    // Build character spans
    const display = document.getElementById('code-display');
    display.innerHTML = '';
    [...codeText].forEach((ch, i) => {
        const span = document.createElement('span');
        span.className = i === 0 ? 'char-cursor char-pending' : 'char-pending';
        span.dataset.idx = i;
        // Show whitespace visually
        span.textContent = ch;
        display.appendChild(span);
    });

    // Timer setup
    const isTimeAttack = state.selectedMode === 'time_attack';
    state.timeLeft = 60;
    updateHUD();

    const timerEl  = document.getElementById('hud-timer');
    const timerBox = timerEl.closest('.timer-circle');
    if (isTimeAttack) {
        timerEl.textContent = state.timeLeft;
        timerBox.style.display = 'flex';
        state.timerInterval = setInterval(() => {
            state.timeLeft--;
            timerEl.textContent = state.timeLeft;
            if (state.timeLeft <= 10) timerBox.className = 'timer-circle danger';
            else if (state.timeLeft <= 20) timerBox.className = 'timer-circle warning';
            if (state.timeLeft <= 0) endGame();
        }, 1000);
    } else {
        timerBox.style.display = 'none';
    }

    // Focus input
    const input = document.getElementById('typing-input');
    input.value = '';
    input.focus();
    input.disabled = false;

    document.getElementById('streak-badge').classList.remove('visible');
}

// Track current character position
let cursorPos = 0;

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('typing-input');
    if (!input) return;

    input.addEventListener('input', handleTyping);
    input.addEventListener('keydown', (e) => {
        // Prevent backspace for simplicity (like real typing tests)
        if (e.key === 'Backspace') e.preventDefault();
    });
});

function handleTyping(e) {
    if (!state.gameActive || !state.currentSnippet) return;

    const input = document.getElementById('typing-input');
    const typed = input.value;

    if (!state.startTime) state.startTime = Date.now();

    const code = state.currentSnippet.code_content;
    const spans = document.querySelectorAll('#code-display span');

    // Sync each character
    let cursor = typed.length;
    spans.forEach((span, i) => {
        span.className = '';
        if (i < typed.length) {
            if (typed[i] === code[i]) {
                span.className = 'char-correct';
            } else {
                span.className = 'char-error';
            }
        } else if (i === typed.length) {
            span.className = 'char-cursor char-pending';
        } else {
            span.className = 'char-pending';
        }
    });

    // Count stats
    let correct = 0, errors = 0;
    for (let i = 0; i < typed.length; i++) {
        if (i < code.length) {
            typed[i] === code[i] ? correct++ : errors++;
        }
    }

    state.totalTyped   = typed.length;
    state.correctTyped = correct;
    state.errors       = errors;

    // Calculate WPM & accuracy
    const elapsed = (Date.now() - state.startTime) / 60000;
    state.wpm      = elapsed > 0 ? Math.round(correct / 5 / elapsed) : 0;
    state.accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;
    state.score    = Math.round(state.wpm * (state.accuracy / 100) * 10);

    updateHUD();

    // Screen shake on error
    if (errors > 0 && state.settings.screenShake) {
        input.classList.remove('shake');
        void input.offsetWidth;
        input.classList.add('shake');
    }

    // Streak logic: every 10 correct chars
    const newStreak = Math.floor(correct / 10);
    if (newStreak > state.streak) {
        state.streak = newStreak;
        const badge = document.getElementById('streak-badge');
        badge.textContent = '🔥 Streak ' + state.streak;
        badge.classList.add('visible');
        if (state.settings.sfx) playBeep(600, 0.1);
    }

    // Check completion
    if (typed.length >= code.length) {
        // Check if last char correct
        if (typed[code.length - 1] === code[code.length - 1]) {
            endGame();
        }
    }
}

function updateHUD() {
    document.getElementById('hud-score').textContent  = state.score;
    document.getElementById('hud-wpm').textContent    = state.wpm;
    document.getElementById('hud-acc').textContent    = state.accuracy + '%';
    document.getElementById('hud-errors').textContent = state.errors;
    document.getElementById('hud-timer').textContent  = state.timeLeft;
}

function endGame() {
    clearInterval(state.timerInterval);
    state.gameActive = false;
    const input = document.getElementById('typing-input');
    input.disabled = true;

    // Duration
    const duration = state.startTime ? Math.round((Date.now() - state.startTime) / 1000) : 0;

    // Show game over
    showGameOver(duration);
}

async function showGameOver(duration) {
    document.getElementById('go-score').textContent    = state.score;
    document.getElementById('go-wpm').textContent      = state.wpm;
    document.getElementById('go-accuracy').textContent = state.accuracy + '%';
    document.getElementById('go-errors').textContent   = state.errors;
    document.getElementById('go-streak').textContent   = state.streak;
    document.getElementById('go-joke').textContent     =
        JOKES[Math.floor(Math.random() * JOKES.length)];

    showPage('gameover');

    // Save to backend
    try {
        await apiPost(API.game, {
            snippet_id:       state.currentSnippet.id,
            mode:             state.selectedMode,
            wpm:              state.wpm,
            accuracy:         state.accuracy,
            error_count:      state.errors,
            score:            state.score,
            duration_seconds: duration,
        });
    } catch {
        // Silently fail if server not available
    }
}

// ============================================================
// Leaderboard
// ============================================================
async function showLeaderboard() {
    showPage('leaderboard');
    const tbody = document.getElementById('lb-body');
    tbody.innerHTML = '<tr><td colspan="5"><div class="spinner"></div></td></tr>';

    try {
        const data = await apiGet(API.leaderboard);
        if (!data.success || !data.leaderboard.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="color:var(--gray);text-align:center;padding:20px">Belum ada data.</td></tr>';
            return;
        }

        tbody.innerHTML = data.leaderboard.map((row, i) => `
            <tr class="${i < 3 ? 'rank-' + (i + 1) : ''}">
                <td class="rank-num">${i + 1}</td>
                <td>${escHtml(row.username)}</td>
                <td class="lb-score">${row.score}</td>
                <td>${row.wpm} WPM</td>
                <td>${parseFloat(row.accuracy).toFixed(1)}%</td>
            </tr>
        `).join('');
    } catch {
        tbody.innerHTML = '<tr><td colspan="5" style="color:var(--gray);text-align:center;padding:20px">Gagal memuat data.</td></tr>';
    }
}

// ============================================================
// Settings
// ============================================================
function loadSettings() {
    const saved = localStorage.getItem('cr_settings');
    if (saved) state.settings = { ...state.settings, ...JSON.parse(saved) };

    document.getElementById('set-sfx').checked         = state.settings.sfx;
    document.getElementById('set-music').checked       = state.settings.music;
    document.getElementById('set-shake').checked       = state.settings.screenShake;
    document.getElementById('set-volume').value        = state.settings.volume;
}

function saveSettings() {
    state.settings.sfx         = document.getElementById('set-sfx').checked;
    state.settings.music       = document.getElementById('set-music').checked;
    state.settings.screenShake = document.getElementById('set-shake').checked;
    state.settings.volume      = document.getElementById('set-volume').value;
    localStorage.setItem('cr_settings', JSON.stringify(state.settings));
    showToast('Pengaturan disimpan!', 'success');
    showMenu();
}

// ============================================================
// Audio (Web Audio API)
// ============================================================
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playBeep(freq = 440, duration = 0.1, vol = 0.15) {
    if (!state.settings.sfx) return;
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'square';
        gain.gain.value = vol * (state.settings.volume / 100);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    } catch {}
}

// ============================================================
// Utility
// ============================================================
function escHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ============================================================
// Init
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    checkSession();

    // Enter key triggers login
    document.getElementById('login-password')
        ?.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
});
