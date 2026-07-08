// ============================================================
// CodeRush - Main Application Logic
// v2 — Endless & Time Attack modes
// ============================================================

const API = {
    auth:        'api/auth.php',
    snippets:    'api/snippets.php',
    game:        'api/game.php',
    leaderboard: 'api/leaderboard.php',
    stats:       'api/stats.php',
};

// Ganti nama file di sini kalau nama lagu kamu berbeda
const BGM_SRC = 'audio/bgm.mp3';

// ============================================================
// State
// ============================================================
const state = {
    user:           null,
    selectedLang:   'html',
    selectedMode:   'time_attack',   // 'time_attack' | 'endless'

    // Game runtime
    currentSnippet:  null,
    gameActive:      false,
    startTime:       null,
    timerInterval:   null,

    // Time Attack
    TIME_ATTACK_SECS:          60,
    TIME_ATTACK_BONUS_SECS:    5,   // waktu tambahan tiap snippet selesai
    TIME_ATTACK_STREAK_BONUS_SECS: 2,   // waktu tambahan tiap streak naik (per 10 char benar berturut-turut)
    timeLeft:                  60,

    // Stats (current session)
    wpm:          0,
    accuracy:     100,
    errors:       0,       // error aktif saat ini (bisa turun saat backspace)
    totalErrors:  0,       // total typo kumulatif (tidak pernah berkurang)
    score:        0,
    streak:       0,        // current streak (resets on error)
    streakResetAt: 0,       // posisi correctNow saat streak terakhir direset (karena typo)
    bestStreak:   0,
    totalTyped:   0,
    correctTyped: 0,

    // Endless mode — multi-snippet
    endlessSnippetsDone: 0,   // snippets completed this session
    endlessBonusScore:   0,   // score carried over from previous snippets
    endlessLives:        5,   // nyawa saat ini
    ENDLESS_MAX_LIVES:   5,   // maksimal nyawa

    settings: {
        sfx:         true,
        music:       false,
        screenShake: true,
        volume:      70,
    },
};

// ============================================================
// Programmer jokes for Game Over screen
// ============================================================
const JOKES = [
    'Unexpected \'{\' on line 32.',
    'NullPointerException: skill not found.',
    'Error 404: Focus not found.',
    'Segmentation fault (core dumped).',
    'TypeError: fingers is not a function.',
    '// TODO: practice more',
    'git commit -m "fix typos again"',
    'undefined is not a keyboard shortcut.',
    'while (true) { practice(); }',
    'Stack overflow... of mistakes.',
    'IndexError: your patience is out of range.',
    'Cannot read property \'speed\' of undefined.',
    'warning: deprecated typing technique detected.',
    '// This is fine. 🔥',
    'git blame — it\'s all your fault.',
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
// Toast
// ============================================================
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'show ' + type;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = ''; }, 3000);
}

// ============================================================
// API Helpers
// ============================================================
async function apiPost(url, body) {
    const res = await fetch(url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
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
    if (password !== confirm)              return showToast('Password tidak cocok!', 'error');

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
// Language / Mode Selection Page
// ============================================================
function showLanguagePage() {
    selectLang('html');
    selectMode('time_attack');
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
    // Show/hide mode description
    const desc = document.getElementById('mode-desc');
    if (desc) {
        desc.textContent = mode === 'time_attack'
            ? '⏱ Ketik sebanyak mungkin dalam 60 detik. Skor berdasarkan WPM + Akurasi.'
            : '∞ Selesaikan snippet satu per satu tanpa batas waktu. Skor terakumulasi!';
    }
}

// ============================================================
// GAME — Entry Point
// ============================================================
async function startGame() {
    // Reset endless accumulators on fresh start
    state.endlessSnippetsDone = 0;
    state.endlessBonusScore   = 0;
    state.endlessLives        = state.ENDLESS_MAX_LIVES;
    state.bestStreak          = 0;

    showPage('game');
    updateModeLabel();
    await loadAndInitSnippet();
}

// Load a new snippet and initialise the game round
async function loadAndInitSnippet() {
    const display = document.getElementById('code-display');
    display.innerHTML = '<div class="spinner"></div>';

    clearInterval(state.timerInterval);
    state.gameActive = false;

    try {
        const data = await apiGet(API.snippets, { language: state.selectedLang });

        if (!data.success) {
            showToast('Gagal memuat snippet: ' + data.message, 'error');
            showPage('language');
            return;
        }

        state.currentSnippet = data.snippet;
        initRound(data.snippet.code_content);
    } catch (e) {
        showToast('Koneksi gagal. Pastikan server PHP berjalan.', 'error');
        showPage('language');
    }
}

// ============================================================
// Initialise a single round (one snippet)
// ============================================================
function initRound(codeText) {
    // Per-round stats reset
    state.startTime    = null;
    state.wpm          = 0;
    state.accuracy     = 100;
    state.errors       = 0;
    state.totalErrors  = 0;
    state.score        = 0;
    state.streak       = 0;
    state.streakResetAt = 0;   // titik correctNow terakhir kali streak direset karena typo
    state.totalTyped   = 0;
    state.correctTyped = 0;
    state.gameActive   = true;

    // Render code with character spans
    renderCodeDisplay(codeText);

    // Setup timer
    const isTA = state.selectedMode === 'time_attack';
    const timerBox = document.querySelector('.timer-circle');

    if (isTA) {
        // Only reset timer on first snippet or fresh start
        if (state.endlessSnippetsDone === 0) {
            state.timeLeft = state.TIME_ATTACK_SECS;
        }
        timerBox.style.display = 'flex';
        timerBox.className = 'timer-circle';
        document.getElementById('hud-timer').textContent = state.timeLeft;

        state.timerInterval = setInterval(() => {
            state.timeLeft--;
            document.getElementById('hud-timer').textContent = state.timeLeft;

            if      (state.timeLeft <= 5)  timerBox.className = 'timer-circle danger';
            else if (state.timeLeft <= 15) timerBox.className = 'timer-circle warning';

            if (state.timeLeft <= 0) endGame('time_up');
        }, 1000);
    } else {
        // Endless: no timer shown
        timerBox.style.display = 'none';
    }

    // Show snippets-done counter in Endless mode
    updateEndlessCounter();
    updateLivesDisplay();
    updateHUD();

    // Clear and focus input
    const input = document.getElementById('typing-input');
    input.value    = '';
    input.disabled = false;
    input.focus();

    document.getElementById('streak-badge').classList.remove('visible');
}

// ============================================================
// Render code display as character spans
// ============================================================
function renderCodeDisplay(codeText) {
    const display = document.getElementById('code-display');
    display.innerHTML = '';
    [...codeText].forEach((ch, i) => {
        const span = document.createElement('span');
        span.dataset.idx = i;
        span.className   = i === 0 ? 'char-cursor char-pending' : 'char-pending';
        span.textContent = ch;
        display.appendChild(span);
    });
}

// ============================================================
// Typing handler
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('typing-input');
    if (!input) return;

    input.addEventListener('input', handleTyping);

    // Tab key — konversi ke spasi sesuai indentasi snippet
    input.addEventListener('keydown', e => {
        if (e.key === 'Tab') {
            e.preventDefault();
            if (!state.gameActive || !state.currentSnippet) return;

            const code    = state.currentSnippet.code_content;
            const pos     = input.value.length; // posisi cursor saat ini

            // Hitung berapa spasi yang dibutuhkan di posisi ini
            const spaces  = countExpectedSpaces(code, pos);
            if (spaces > 0) {
                input.value += ' '.repeat(spaces);
                // Trigger input event secara manual agar handleTyping jalan
                input.dispatchEvent(new Event('input'));
            }
        }
    });

    // Enter key on login
    document.getElementById('login-password')
        ?.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

    // Live volume preview while dragging the slider
    document.getElementById('set-volume')?.addEventListener('input', e => {
        state.settings.volume = e.target.value;
        updateBgmVolume();
    });

    loadSettings();
    initBgm();
    checkSession();
});

// Hitung berapa spasi yang expected di posisi 'pos' dalam code
function countExpectedSpaces(code, pos) {
    // Kalau karakter berikutnya bukan spasi, tidak perlu tab
    if (code[pos] !== ' ') return 0;

    // Hitung berapa spasi berturut-turut dari posisi ini
    let count = 0;
    while (pos + count < code.length && code[pos + count] === ' ') {
        count++;
    }
    // Batasi maksimal 8 spasi per tab (1 indent level)
    // Kalau lebih dari 8, ambil kelipatan 4 terdekat
    if (count <= 2) return count;
    if (count <= 4) return 4;
    return Math.min(count, 8);
}

function handleTyping() {
    if (!state.gameActive || !state.currentSnippet) return;

    const input = document.getElementById('typing-input');
    const typed = input.value;
    const code  = state.currentSnippet.code_content;

    // Start timer on first keystroke
    if (!state.startTime) state.startTime = Date.now();

    // --- Update character spans ---
    const spans = document.querySelectorAll('#code-display span');
    spans.forEach((span, i) => {
        if (i < typed.length) {
            span.className = typed[i] === code[i] ? 'char-correct' : 'char-error';
        } else if (i === typed.length) {
            span.className = 'char-cursor char-pending';
        } else {
            span.className = 'char-pending';
        }
    });

    // Scroll cursor into view
    const cursorSpan = document.querySelector('#code-display .char-cursor');
    if (cursorSpan) cursorSpan.scrollIntoView({ block: 'nearest' });

    // --- Hitung correct & errors di posisi saat ini ---
    let correctNow = 0, errorsNow = 0;
    for (let i = 0; i < typed.length && i < code.length; i++) {
        typed[i] === code[i] ? correctNow++ : errorsNow++;
    }

    // --- Lacak error kumulatif: tidak berkurang meski backspace ---
    // Setiap karakter salah yang pernah diketik tercatat permanen
    if (errorsNow > state.errors) {
        // Ada typo baru — tambah ke total kumulatif
        state.totalErrors += (errorsNow - state.errors);
    }
    state.errors = errorsNow; // error saat ini (bisa turun saat backspace)

    state.totalTyped   = typed.length;
    state.correctTyped = correctNow;

    // --- WPM berdasarkan karakter benar saat ini ---
    const elapsed  = (Date.now() - state.startTime) / 60000;
    state.wpm      = elapsed > 0 ? Math.round(correctNow / 5 / elapsed) : 0;

    // --- Accuracy dihitung dari total karakter yang pernah diketik (termasuk typo kumulatif) ---
    // totalCharsAttempted = correctNow + totalErrors (typo kumulatif yang belum dikoreksi + yang sudah)
    const totalAttempted = correctNow + state.totalErrors;
    state.accuracy = totalAttempted > 0
        ? Math.round((correctNow / totalAttempted) * 100)
        : 100;

    state.score = calcScore(state.wpm, state.accuracy, state.streak);

    updateHUD();

    // --- Streak: reset total jika ada typo baru, naik setiap 10 char benar berturut-turut ---
    // Titik reset (streakResetAt) dicatat saat typo terjadi, supaya begitu typo
    // dikoreksi (backspace), hitungan streak benar-benar mulai dari 0 lagi —
    // bukan melanjutkan dari total correctNow sebelumnya.
    if (errorsNow > 0) {
        // Ada error aktif — reset streak total dari titik ini
        if (state.streak > 0) {
            state.streak = 0;
            document.getElementById('streak-badge').classList.remove('visible');
        }
        state.streakResetAt = correctNow;
        if (state.settings.screenShake) triggerShake(input);
    } else {
        // Semua karakter yang diketik benar saat ini
        const runLength = Math.max(0, correctNow - state.streakResetAt);
        const newStreak = Math.floor(runLength / 10);
        if (newStreak > state.streak) {
            state.streak = newStreak;
            if (newStreak > state.bestStreak) state.bestStreak = newStreak;
            showStreakBadge(newStreak);
            if (state.settings.sfx) playBeep(660, 0.08);
            addTimeBonus(state.TIME_ATTACK_STREAK_BONUS_SECS);
        }
    }

    // --- Completion check: semua karakter diketik dan semuanya benar ---
    if (typed.length >= code.length && errorsNow === 0) {
        onSnippetComplete();
    }
}

// ============================================================
// Time Attack — tambah waktu (dipakai saat streak naik & snippet selesai)
// ============================================================
function addTimeBonus(seconds) {
    if (state.selectedMode !== 'time_attack' || !state.gameActive || !seconds) return;

    state.timeLeft += seconds;
    const timerEl = document.getElementById('hud-timer');
    if (timerEl) timerEl.textContent = state.timeLeft;

    const timerBox = document.querySelector('.timer-circle');
    if (timerBox) {
        timerBox.classList.remove('bonus');
        void timerBox.offsetWidth; // restart animasi
        timerBox.classList.add('bonus');
    }
}

// ============================================================
// Snippet complete
// ============================================================
function onSnippetComplete() {
    if (state.settings.sfx) playBeep(880, 0.15);

    state.gameActive = false;
    state.endlessSnippetsDone++;
    state.endlessBonusScore += state.score;

    const input = document.getElementById('typing-input');
    input.disabled = true;

    if (state.selectedMode === 'endless') {
        // Cek apakah ada typo di snippet ini — kurangi nyawa jika ada
        if (state.totalErrors > 0) {
            state.endlessLives--;
            updateLivesDisplay();
            if (state.endlessLives <= 0) {
                // Nyawa habis — game over
                showToast(`💀 Nyawa habis! Snippet ${state.endlessSnippetsDone} selesai.`, 'error');
                setTimeout(() => endGame('no_lives'), 1000);
                return;
            } else {
                showToast(`❤️ -1 nyawa! Sisa ${state.endlessLives}. Snippet ${state.endlessSnippetsDone} selesai. +${state.score} pts`, 'error');
            }
        } else {
            showToast(`✅ Perfect! Snippet ${state.endlessSnippetsDone} selesai! +${state.score} pts`, 'success');
        }
        setTimeout(() => loadAndInitSnippet(), 1200);
    } else {
        // Time attack — tambah waktu setiap snippet selesai, lalu lanjut snippet berikutnya
        addTimeBonus(state.TIME_ATTACK_BONUS_SECS);

        showToast(`✅ +${state.score} pts! +${state.TIME_ATTACK_BONUS_SECS}s waktu. Snippet berikutnya...`, 'success');
        setTimeout(() => {
            if (state.timeLeft > 0) loadAndInitSnippet();
        }, 800);
    }
}

// ============================================================
// End Game (called by timer reaching 0, or quit)
// ============================================================
function endGame(reason = 'quit') {
    clearInterval(state.timerInterval);
    state.gameActive = false;

    const input = document.getElementById('typing-input');
    input.disabled = true;

    const duration = state.startTime
        ? Math.round((Date.now() - state.startTime) / 1000)
        : 0;

    const finalScore = state.endlessBonusScore + state.score;
    showGameOver(finalScore, duration);
}

// ============================================================
// Score formula
// ============================================================
function calcScore(wpm, accuracy, streak) {
    const base      = wpm * (accuracy / 100) * 10;
    const streakMul = 1 + (streak * 0.05); // +5% per streak level
    return Math.round(base * streakMul);
}

// ============================================================
// Game Over screen
// ============================================================
async function showGameOver(finalScore, duration) {
    document.getElementById('go-score').textContent      = finalScore;
    document.getElementById('go-wpm').textContent        = state.wpm;
    document.getElementById('go-accuracy').textContent   = state.accuracy + '%';
    document.getElementById('go-errors').textContent     = state.errors;
    document.getElementById('go-streak').textContent     = state.bestStreak;
    document.getElementById('go-snippets').textContent   = state.endlessSnippetsDone;
    document.getElementById('go-mode').textContent       =
        state.selectedMode === 'time_attack' ? '⏱ Time Attack' : '∞ Endless';
    document.getElementById('go-joke').textContent       =
        JOKES[Math.floor(Math.random() * JOKES.length)];

    showPage('gameover');

    // Save to backend
    if (state.currentSnippet) {
        try {
            await apiPost(API.game, {
                snippet_id:       state.currentSnippet.id,
                mode:             state.selectedMode,
                wpm:              state.wpm,
                accuracy:         state.accuracy,
                error_count:      state.errors,
                score:            finalScore,
                duration_seconds: duration,
                snippets_done:    state.endlessSnippetsDone,
            });
        } catch { /* silent */ }
    }
}

// ============================================================
// HUD
// ============================================================
function updateHUD() {
    document.getElementById('hud-score').textContent  = state.endlessBonusScore + state.score;
    document.getElementById('hud-wpm').textContent    = state.wpm;
    document.getElementById('hud-acc').textContent    = state.accuracy + '%';
    document.getElementById('hud-errors').textContent = state.errors;
}

function updateModeLabel() {
    const el = document.getElementById('hud-mode-label');
    if (el) el.textContent =
        state.selectedMode === 'time_attack' ? '⏱ Time Attack' : '∞ Endless';
}

function updateEndlessCounter() {
    const el = document.getElementById('hud-snippets');
    if (el) {
        if (state.selectedMode === 'endless') {
            el.parentElement.style.display = 'block';
            el.textContent = state.endlessSnippetsDone + 1; // current snippet #
        } else {
            el.parentElement.style.display = 'none';
        }
    }
}

// ============================================================
// Streak badge
// ============================================================
function showStreakBadge(n) {
    const badge = document.getElementById('streak-badge');
    const emoji = n >= 10 ? '🔥🔥' : n >= 5 ? '🔥' : '✨';
    badge.textContent = `${emoji} Streak x${n}`;
    badge.classList.add('visible');
}

// ============================================================
// Leaderboard
// ============================================================
// Leaderboard active tab tracker
let lbActiveTab = 'time_attack';

async function showLeaderboard() {
    showPage('leaderboard');
    switchLbTab(lbActiveTab);
}

async function switchLbTab(mode) {
    lbActiveTab = mode;

    // Update tab button styles
    document.querySelectorAll('.lb-tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.mode === mode);
    });

    // Show/hide correct thead
    const theadTA = document.getElementById('lb-thead-ta');
    const theadEL = document.getElementById('lb-thead-el');
    if (theadTA) theadTA.style.display = mode === 'time_attack' ? '' : 'none';
    if (theadEL) theadEL.style.display = mode === 'endless'     ? '' : 'none';

    const colspan  = mode === 'endless' ? '5' : '5';
    const tbody    = document.getElementById('lb-body');
    tbody.innerHTML = `<tr><td colspan="${colspan}"><div class="spinner"></div></td></tr>`;

    try {
        const data = await apiGet(API.leaderboard, { mode });
        if (!data.success || !data.leaderboard.length) {
            tbody.innerHTML = `<tr><td colspan="${colspan}" style="color:var(--gray);text-align:center;padding:20px">Belum ada data untuk mode ini.</td></tr>`;
            return;
        }

        if (mode === 'time_attack') {
            tbody.innerHTML = data.leaderboard.map((row, i) => `
                <tr class="${i < 3 ? 'rank-' + (i + 1) : ''}">
                    <td class="rank-num">${i + 1}</td>
                    <td>${escHtml(row.username)}</td>
                    <td class="lb-score">${row.score}</td>
                    <td>${row.wpm} WPM</td>
                    <td>${parseFloat(row.accuracy).toFixed(1)}%</td>
                </tr>
            `).join('');
        } else {
            // Endless: tampilkan score, wpm, snippets_done
            tbody.innerHTML = data.leaderboard.map((row, i) => `
                <tr class="${i < 3 ? 'rank-' + (i + 1) : ''}">
                    <td class="rank-num">${i + 1}</td>
                    <td>${escHtml(row.username)}</td>
                    <td class="lb-score">${row.score}</td>
                    <td>${row.wpm} WPM</td>
                    <td>${row.snippets_done ?? '-'} snippets</td>
                </tr>
            `).join('');
        }
    } catch {
        tbody.innerHTML = `<tr><td colspan="${colspan}" style="color:var(--gray);text-align:center;padding:20px">Gagal memuat data.</td></tr>`;
    }
}

// ============================================================
// Settings
// ============================================================
function loadSettings() {
    const saved = localStorage.getItem('cr_settings');
    if (saved) state.settings = { ...state.settings, ...JSON.parse(saved) };

    const sfxEl   = document.getElementById('set-sfx');
    const musicEl = document.getElementById('set-music');
    const shakeEl = document.getElementById('set-shake');
    const volEl   = document.getElementById('set-volume');
    if (sfxEl)   sfxEl.checked   = state.settings.sfx;
    if (musicEl) musicEl.checked = state.settings.music;
    if (shakeEl) shakeEl.checked = state.settings.screenShake;
    if (volEl)   volEl.value     = state.settings.volume;
}

function saveSettings() {
    state.settings.sfx         = document.getElementById('set-sfx').checked;
    state.settings.music       = document.getElementById('set-music').checked;
    state.settings.screenShake = document.getElementById('set-shake').checked;
    state.settings.volume      = document.getElementById('set-volume').value;
    localStorage.setItem('cr_settings', JSON.stringify(state.settings));
    updateBgmVolume();
    if (state.settings.music) playBgm(); else pauseBgm();
    showToast('Pengaturan disimpan!', 'success');
    showMenu();
}

// ============================================================
// Background Music (BGM)
// ============================================================
let bgm = null;

function initBgm() {
    bgm = new Audio(BGM_SRC);
    bgm.loop = true;
    updateBgmVolume();

    // Browser akan memblokir autoplay sebelum ada interaksi user,
    // jadi kita coba play begitu user pertama kali klik/keydown.
    const tryStart = () => {
        if (state.settings.music) playBgm();
        document.removeEventListener('pointerdown', tryStart);
        document.removeEventListener('keydown', tryStart);
    };
    document.addEventListener('pointerdown', tryStart);
    document.addEventListener('keydown', tryStart);
}

function playBgm() {
    if (!bgm) return;
    updateBgmVolume();
    bgm.play().catch(() => {}); // diamkan kalau masih diblokir browser
}

function pauseBgm() {
    if (!bgm) return;
    bgm.pause();
}

function updateBgmVolume() {
    if (!bgm) return;
    bgm.volume = Math.min(1, Math.max(0, state.settings.volume / 100)) * 0.5;
    // dikali 0.5 supaya musik tidak menutupi SFX/beep; sesuaikan kalau perlu
}

// ============================================================
// Audio (Web Audio API)
// ============================================================
let audioCtx = null;

function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playBeep(freq = 440, duration = 0.1) {
    if (!state.settings.sfx) return;
    try {
        const ctx  = getAudioCtx();
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type            = 'square';
        gain.gain.value     = 0.12 * (state.settings.volume / 100);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    } catch {}
}

// ============================================================
// Screen shake
// ============================================================
function triggerShake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
}

// ============================================================
// Utility
// ============================================================
function escHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Lives display — appended
function updateLivesDisplay() {
    const el = document.getElementById('hud-lives');
    if (!el) return;
    if (state.selectedMode === 'endless') {
        el.parentElement.style.display = 'block';
        let hearts = '';
        for (let i = 0; i < state.ENDLESS_MAX_LIVES; i++) {
            hearts += i < state.endlessLives ? '❤️' : '🖤';
        }
        el.textContent = hearts;
    } else {
        el.parentElement.style.display = 'none';
    }
}