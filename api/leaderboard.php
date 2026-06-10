<?php
// ============================================================
// api/leaderboard.php - Leaderboard terpisah per mode
// ============================================================

error_reporting(0);
ini_set('display_errors', 0);

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../config/db.php';
requireAuth();

$mode = $_GET['mode'] ?? 'time_attack';
$db   = getDB();

try {
    if ($mode === 'endless') {
        $stmt = $db->prepare(
            'SELECT u.username, l.score, l.wpm, l.accuracy, l.snippets_done, l.achieved_at
             FROM leaderboard l
             JOIN users u ON u.id = l.user_id
             WHERE l.mode = ?
             ORDER BY l.score DESC
             LIMIT 10'
        );
    } else {
        $stmt = $db->prepare(
            'SELECT u.username, l.score, l.wpm, l.accuracy, l.achieved_at
             FROM leaderboard l
             JOIN users u ON u.id = l.user_id
             WHERE l.mode = ?
             ORDER BY l.score DESC
             LIMIT 10'
        );
    }

    $stmt->execute([$mode]);
    $rows = $stmt->fetchAll();
    jsonResponse(true, 'OK', ['leaderboard' => $rows]);

} catch (PDOException $e) {
    jsonResponse(false, 'Query error: ' . $e->getMessage());
}