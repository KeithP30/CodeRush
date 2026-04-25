<?php
// ============================================================
// api/stats.php - Statistik Pribadi Pengguna
// ============================================================

session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../config/db.php';
$user = requireAuth();

$db = getDB();

// Ambil user_stats
$stmt = $db->prepare('SELECT * FROM user_stats WHERE user_id = ?');
$stmt->execute([$user['user_id']]);
$stats = $stmt->fetch();

// Ambil 5 sesi terakhir
$stmt = $db->prepare(
    'SELECT gs.mode, gs.wpm, gs.accuracy, gs.score, gs.played_at,
            cs.language, cs.difficulty
     FROM game_sessions gs
     JOIN code_snippets cs ON cs.id = gs.snippet_id
     WHERE gs.user_id = ?
     ORDER BY gs.played_at DESC
     LIMIT 5'
);
$stmt->execute([$user['user_id']]);
$history = $stmt->fetchAll();

jsonResponse(true, 'OK', [
    'stats'   => $stats   ?: [],
    'history' => $history ?: []
]);
