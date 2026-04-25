<?php
// ============================================================
// api/leaderboard.php - Top 10 Leaderboard
// ============================================================

session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../config/db.php';
requireAuth();

$mode = $_GET['mode'] ?? null;
$db   = getDB();

if ($mode) {
    $stmt = $db->prepare(
        'SELECT u.username, l.score, l.wpm, l.accuracy, l.mode, l.achieved_at
         FROM leaderboard l
         JOIN users u ON u.id = l.user_id
         WHERE l.mode = ?
         ORDER BY l.score DESC
         LIMIT 10'
    );
    $stmt->execute([$mode]);
} else {
    $stmt = $db->query(
        'SELECT u.username, l.score, l.wpm, l.accuracy, l.mode, l.achieved_at
         FROM leaderboard l
         JOIN users u ON u.id = l.user_id
         ORDER BY l.score DESC
         LIMIT 10'
    );
}

$rows = $stmt->fetchAll();
jsonResponse(true, 'OK', ['leaderboard' => $rows]);
