// ============================================================
// database.ts
// Description: MySQL database connection configuration
// ============================================================

import mysql from 'mysql2/promise';

// ─────────────────────────────────────────────────────────────
// DATABASE CONFIGURATION
// ─────────────────────────────────────────────────────────────
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'duc220903',
  database: process.env.DB_NAME || 'kozocom_flow',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

// ─────────────────────────────────────────────────────────────
// DATABASE POOL
// ─────────────────────────────────────────────────────────────
export const pool = mysql.createPool(DB_CONFIG);

/**
 * Test database connection
 * @returns Promise<boolean> - true if connection successful
 */
export async function testConnection(): Promise<boolean> {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Database connected successfully');
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

/**
 * Initialize database tables
 * Creates required tables if they don't exist
 */
export async function initDatabase(): Promise<void> {
  try {
    // Create candidates table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS candidates (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        current_role VARCHAR(100),
        years_experience INT,
        skills JSON,
        raw_cv_text MEDIUMTEXT,
        match_score DECIMAL(5, 2),
        vector_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Create code_reviews table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS code_reviews (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        developer_name VARCHAR(255),
        pr_link VARCHAR(255),
        review_date DATE,
        total_errors INT,
        error_types JSON,
        reviewer_comments TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create chat_messages table for conversation history
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        session_id VARCHAR(255),
        role ENUM('user', 'assistant') NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Database tables initialized');
  } catch (error) {
    console.error('❌ Failed to initialize database tables:', error);
    throw error;
  }
}

export default pool;
