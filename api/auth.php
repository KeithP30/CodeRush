<?php
// ============================================================
// api/auth.php - Autentikasi (Login, Register, Logout)
// ============================================================

session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET');
header('Access-Control-Allow-Headers: Content-Type');

require_once '../config/db.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';

switch ($action) {

    // ----------------------------------------------------------
    // REGISTER
    // ----------------------------------------------------------
    case 'register':
        $data = json_decode(file_get_contents('php://input'), true);
        $username = trim($data['username'] ?? '');
        $email    = trim($data['email'] ?? '');
        $password = $data['password'] ?? '';

        // Validasi input
        if (empty($username) || empty($email) || empty($password)) {
            jsonResponse(false, 'Semua field wajib diisi.');
        }
        if (strlen($username) < 3 || strlen($username) > 50) {
            jsonResponse(false, 'Username harus 3-50 karakter.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(false, 'Format email tidak valid.');
        }
        if (strlen($password) < 6) {
            jsonResponse(false, 'Password minimal 6 karakter.');
        }

        $db = getDB();

        // Cek username/email duplikat
        $stmt = $db->prepare('SELECT id FROM users WHERE username = ? OR email = ?');
        $stmt->execute([$username, $email]);
        if ($stmt->fetch()) {
            jsonResponse(false, 'Username atau email sudah terdaftar.');
        }

        // Hash password & simpan user
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $db->prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)');
        $stmt->execute([$username, $email, $hash]);
        $userId = $db->lastInsertId();

        // Buat user_stats awal
        $stmt = $db->prepare('INSERT INTO user_stats (user_id) VALUES (?)');
        $stmt->execute([$userId]);

        jsonResponse(true, 'Registrasi berhasil! Silakan login.');
        break;

    // ----------------------------------------------------------
    // LOGIN
    // ----------------------------------------------------------
    case 'login':
        $data = json_decode(file_get_contents('php://input'), true);
        $username = trim($data['username'] ?? '');
        $password = $data['password'] ?? '';

        if (empty($username) || empty($password)) {
            jsonResponse(false, 'Username dan password wajib diisi.');
        }

        $db = getDB();
        $stmt = $db->prepare('SELECT id, username, email, password_hash FROM users WHERE username = ?');
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            jsonResponse(false, 'Username atau password salah.');
        }

        // Set session
        $_SESSION['user_id']  = $user['id'];
        $_SESSION['username'] = $user['username'];

        jsonResponse(true, 'Login berhasil!', [
            'user' => ['id' => $user['id'], 'username' => $user['username'], 'email' => $user['email']]
        ]);
        break;

    // ----------------------------------------------------------
    // LOGOUT
    // ----------------------------------------------------------
    case 'logout':
        session_destroy();
        jsonResponse(true, 'Logout berhasil.');
        break;

    // ----------------------------------------------------------
    // CHECK SESSION
    // ----------------------------------------------------------
    case 'check':
        if (!empty($_SESSION['user_id'])) {
            jsonResponse(true, 'Sudah login.', [
                'user' => ['id' => $_SESSION['user_id'], 'username' => $_SESSION['username']]
            ]);
        } else {
            jsonResponse(false, 'Belum login.');
        }
        break;

    default:
        jsonResponse(false, 'Action tidak dikenali.');
}
