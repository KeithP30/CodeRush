<?php
// ============================================================
// api/snippets.php - Ambil Code Snippet dari Database
// ============================================================

session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../config/db.php';
requireAuth();

$language   = $_GET['language']   ?? 'html';
$difficulty = $_GET['difficulty'] ?? null;

$allowed_langs = ['html', 'python', 'java', 'cpp'];
if (!in_array($language, $allowed_langs)) {
    jsonResponse(false, 'Bahasa tidak didukung.');
}

$db = getDB();

if ($difficulty) {
    $stmt = $db->prepare(
        'SELECT id, code_content, language, difficulty, char_count
         FROM code_snippets
         WHERE language = ? AND difficulty = ?
         ORDER BY RAND()
         LIMIT 1'
    );
    $stmt->execute([$language, $difficulty]);
} else {
    $stmt = $db->prepare(
        'SELECT id, code_content, language, difficulty, char_count
         FROM code_snippets
         WHERE language = ?
         ORDER BY RAND()
         LIMIT 1'
    );
    $stmt->execute([$language]);
}

$snippet = $stmt->fetch();

if (!$snippet) {
    jsonResponse(false, 'Snippet tidak ditemukan untuk bahasa tersebut.');
}

jsonResponse(true, 'OK', ['snippet' => $snippet]);
