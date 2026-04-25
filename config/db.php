<?php
// ============================================================
// config/db.php - Konfigurasi Database
// ============================================================

define('DB_HOST', 'localhost');
define('DB_USER', 'Admin1234');       // Ganti dengan username MySQL Anda
define('DB_PASS', '123456');           // Ganti dengan password MySQL Anda
define('DB_NAME', 'coderush');

function getDB(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        try {
            $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4";
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            die(json_encode(['success' => false, 'message' => 'Database connection failed: ' . $e->getMessage()]));
        }
    }
    return $pdo;
}

// ============================================================
// Helper: Kirim response JSON
// ============================================================
function jsonResponse(bool $success, string $message, array $data = []): void {
    header('Content-Type: application/json');
    echo json_encode(array_merge(['success' => $success, 'message' => $message], $data));
    exit;
}

// ============================================================
// Helper: Validasi session login
// ============================================================
function requireAuth(): array {
    session_start();
    if (empty($_SESSION['user_id'])) {
        jsonResponse(false, 'Unauthorized. Please login first.', ['redirect' => true]);
    }
    return ['user_id' => $_SESSION['user_id'], 'username' => $_SESSION['username']];
}
