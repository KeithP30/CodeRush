-- ============================================================
-- CodeRush Database Schema
-- Kelompok 2 - Advance Web Fullstack
-- ============================================================

CREATE DATABASE IF NOT EXISTS coderush CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE coderush;

-- ============================================================
-- Tabel Users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- Tabel Code Snippets
-- ============================================================
CREATE TABLE IF NOT EXISTS code_snippets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code_content TEXT NOT NULL,
    language VARCHAR(50) NOT NULL,     -- cpp, java, python, html
    difficulty VARCHAR(20) NOT NULL,   -- easy, medium, hard
    char_count INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- Tabel Game Sessions
-- ============================================================
CREATE TABLE IF NOT EXISTS game_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    snippet_id INT NOT NULL,
    mode VARCHAR(30) NOT NULL,          -- normal, time_attack
    wpm INT DEFAULT 0,
    accuracy FLOAT DEFAULT 0,
    error_count INT DEFAULT 0,
    score INT DEFAULT 0,
    duration_seconds INT DEFAULT 0,
    played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (snippet_id) REFERENCES code_snippets(id)
);

-- ============================================================
-- Tabel User Stats
-- ============================================================
CREATE TABLE IF NOT EXISTS user_stats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    avg_wpm FLOAT DEFAULT 0,
    avg_accuracy FLOAT DEFAULT 0,
    total_games INT DEFAULT 0,
    best_score INT DEFAULT 0,
    total_errors INT DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- Tabel Leaderboard
-- ============================================================
CREATE TABLE IF NOT EXISTS leaderboard (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    score INT NOT NULL,
    wpm INT NOT NULL,
    accuracy FLOAT NOT NULL,
    mode VARCHAR(30) NOT NULL,
    achieved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- Seed Data: Code Snippets
-- ============================================================

-- HTML (Easy)
INSERT INTO code_snippets (code_content, language, difficulty, char_count) VALUES
('<!DOCTYPE html>\n<html>\n<head>\n  <title>My Page</title>\n</head>\n<body>\n  <h1>Hello World</h1>\n  <p>Welcome to CodeRush</p>\n</body>\n</html>', 'html', 'easy', 107),
('<div class="container">\n  <header>\n    <nav>\n      <ul>\n        <li><a href="#">Home</a></li>\n        <li><a href="#">About</a></li>\n      </ul>\n    </nav>\n  </header>\n</div>', 'html', 'easy', 131),
('<form action="/submit" method="POST">\n  <input type="text" name="username" placeholder="Username">\n  <input type="password" name="password">\n  <button type="submit">Login</button>\n</form>', 'html', 'easy', 163);

-- Python (Medium)
INSERT INTO code_snippets (code_content, language, difficulty, char_count) VALUES
('def fibonacci(n):\n    if n <= 1:\n        return n\n    return fibonacci(n-1) + fibonacci(n-2)\n\nfor i in range(10):\n    print(fibonacci(i))', 'python', 'medium', 118),
('class Stack:\n    def __init__(self):\n        self.items = []\n\n    def push(self, item):\n        self.items.append(item)\n\n    def pop(self):\n        return self.items.pop()\n\n    def is_empty(self):\n        return len(self.items) == 0', 'python', 'medium', 196),
('import json\n\nwith open("data.json", "r") as f:\n    data = json.load(f)\n\nfor item in data:\n    print(f"Name: {item[\'name\']}, Age: {item[\'age\']}")', 'python', 'medium', 136);

-- Java (Medium)
INSERT INTO code_snippets (code_content, language, difficulty, char_count) VALUES
('public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n        for (int i = 0; i < 5; i++) {\n            System.out.println("Count: " + i);\n        }\n    }\n}', 'java', 'medium', 196),
('import java.util.ArrayList;\nimport java.util.List;\n\npublic class Main {\n    public static void main(String[] args) {\n        List<String> names = new ArrayList<>();\n        names.add("Alice");\n        names.add("Bob");\n        for (String name : names) {\n            System.out.println(name);\n        }\n    }\n}', 'java', 'medium', 268);

-- C++ (Hard)
INSERT INTO code_snippets (code_content, language, difficulty, char_count) VALUES
('#include <iostream>\nusing namespace std;\n\nstruct Node {\n    int data;\n    Node* next;\n    Node(int d) : data(d), next(nullptr) {}\n};\n\nclass LinkedList {\npublic:\n    Node* head = nullptr;\n    void push(int data) {\n        Node* node = new Node(data);\n        node->next = head;\n        head = node;\n    }\n};', 'cpp', 'hard', 256),
('#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint binarySearch(vector<int>& arr, int target) {\n    int left = 0, right = arr.size() - 1;\n    while (left <= right) {\n        int mid = left + (right - left) / 2;\n        if (arr[mid] == target) return mid;\n        else if (arr[mid] < target) left = mid + 1;\n        else right = mid - 1;\n    }\n    return -1;\n}', 'cpp', 'hard', 304);
