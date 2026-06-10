<?php
// ============================================================
// api/game.php - Simpan Hasil Game Session
// ============================================================

session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

require_once '../config/db.php';
$user = requireAuth();

$data = json_decode(file_get_contents('php://input'), true);

$snippet_id       = intval($data['snippet_id']       ?? 0);
$mode             = $data['mode']                    ?? 'normal';
$wpm              = intval($data['wpm']              ?? 0);
$accuracy         = floatval($data['accuracy']       ?? 0);
$error_count      = intval($data['error_count']      ?? 0);
$score            = intval($data['score']            ?? 0);
$duration_seconds = intval($data['duration_seconds'] ?? 0);
$snippets_done    = intval($data['snippets_done']    ?? 0);

if (!$snippet_id) {
    jsonResponse(false, 'snippet_id tidak valid.');
}

$db = getDB();

// ---- 1. Simpan Game Session ----
$stmt = $db->prepare(
    'INSERT INTO game_sessions
     (user_id, snippet_id, mode, wpm, accuracy, error_count, score, duration_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
$stmt->execute([
    $user['user_id'], $snippet_id, $mode,
    $wpm, $accuracy, $error_count, $score, $duration_seconds
]);

// ---- 2. Update Leaderboard (1 baris per user PER MODE, hanya replace jika score lebih tinggi) ----
$stmt = $db->prepare('SELECT id, score FROM leaderboard WHERE user_id = ? AND mode = ?');
$stmt->execute([$user['user_id'], $mode]);
$existing = $stmt->fetch();

if (!$existing) {
    $stmt = $db->prepare(
        'INSERT INTO leaderboard (user_id, score, wpm, accuracy, mode, snippets_done)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$user['user_id'], $score, $wpm, $accuracy, $mode, $snippets_done]);
} elseif ($score > $existing['score']) {
    $stmt = $db->prepare(
        'UPDATE leaderboard
         SET score = ?, wpm = ?, accuracy = ?, snippets_done = ?, achieved_at = NOW()
         WHERE id = ?'
    );
    $stmt->execute([$score, $wpm, $accuracy, $snippets_done, $existing['id']]);
}

// ---- 3. Update User Stats ----
$stmt = $db->prepare('SELECT * FROM user_stats WHERE user_id = ?');
$stmt->execute([$user['user_id']]);
$stats = $stmt->fetch();

if ($stats) {
    $total_games   = $stats['total_games'] + 1;
    $avg_wpm       = (($stats['avg_wpm'] * $stats['total_games']) + $wpm) / $total_games;
    $avg_accuracy  = (($stats['avg_accuracy'] * $stats['total_games']) + $accuracy) / $total_games;
    $best_score    = max($stats['best_score'], $score);
    $total_errors  = $stats['total_errors'] + $error_count;

    $stmt = $db->prepare(
        'UPDATE user_stats
         SET avg_wpm = ?, avg_accuracy = ?, total_games = ?,
             best_score = ?, total_errors = ?
         WHERE user_id = ?'
    );
    $stmt->execute([$avg_wpm, $avg_accuracy, $total_games, $best_score, $total_errors, $user['user_id']]);
} else {
    $stmt = $db->prepare(
        'INSERT INTO user_stats (user_id, avg_wpm, avg_accuracy, total_games, best_score, total_errors)
         VALUES (?, ?, ?, 1, ?, ?)'
    );
    $stmt->execute([$user['user_id'], $wpm, $accuracy, $score, $error_count]);
}

jsonResponse(true, 'Skor berhasil disimpan!', [
    'score'    => $score,
    'wpm'      => $wpm,
    'accuracy' => $accuracy
]);