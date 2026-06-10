<?php
// ============================================================
// api/snippets.php - Ambil Code Snippet dari Database
// ============================================================

// Matikan output error PHP agar tidak merusak JSON
error_reporting(0);
ini_set('display_errors', 0);

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../config/db.php';

// requireAuth() sudah handle session_start() sendiri
$user = requireAuth();

$language   = $_GET['language']   ?? 'html';
$difficulty = $_GET['difficulty'] ?? null;

$allowed_langs = ['html', 'python', 'java', 'cpp'];
if (!in_array($language, $allowed_langs)) {
    jsonResponse(false, 'Bahasa tidak didukung: ' . $language);
}

$db = getDB();

try {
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
        $count = $db->query('SELECT COUNT(*) FROM code_snippets')->fetchColumn();
        jsonResponse(false, 'Snippet tidak ditemukan. Total baris di tabel: ' . $count . '. Language: ' . $language);
    }

    jsonResponse(true, 'OK', ['snippet' => $snippet]);

} catch (PDOException $e) {
    jsonResponse(false, 'Query error: ' . $e->getMessage());
}