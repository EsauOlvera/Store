import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const db = new Database('store.db');

// Generate unique token
function generateToken() {
  return 'inv_' + crypto.randomBytes(16).toString('hex');
}

export function initDatabase() {
  // First, check if users table exists and add missing columns if needed
  const tableInfo = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='users'`).get();
  
  if (tableInfo) {
    // Table exists, check for missing columns and add them
    const columns = db.prepare(`PRAGMA table_info(users)`).all();
    const columnNames = columns.map(c => c.name);
    
    if (!columnNames.includes('role')) {
      db.exec(`ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user' CHECK(role IN ('superadmin', 'admin', 'user'))`);
      console.log('Added role column to users table');
    }
    
    if (!columnNames.includes('status')) {
      db.exec(`ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active' CHECK(status IN ('active', 'blocked', 'pending'))`);
      console.log('Added status column to users table');
    }
    
    if (!columnNames.includes('updated_at')) {
      db.exec(`ALTER TABLE users ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP`);
      console.log('Added updated_at column to users table');
    }
  } else {
    // Create users table with enhanced security
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT,
        role TEXT DEFAULT 'user' CHECK(role IN ('superadmin', 'admin', 'user')),
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'blocked', 'pending')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  // Create access_tokens table
  db.exec(`
    CREATE TABLE IF NOT EXISTS access_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      type TEXT DEFAULT 'single_use' CHECK(type IN ('single_use', 'multi_use')),
      max_usage INTEGER DEFAULT 1,
      usage_count INTEGER DEFAULT 0,
      expires_at DATETIME,
      is_active INTEGER DEFAULT 1,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `);

  // Create products table
  // First, check if products table exists and add missing columns if needed
  const productsTableInfo = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='products'`).get();
  
  if (productsTableInfo) {
    // Table exists, check for missing columns and add them
    const productColumns = db.prepare(`PRAGMA table_info(products)`).all();
    const productColumnNames = productColumns.map(c => c.name);
    
    if (!productColumnNames.includes('image')) {
      db.exec(`ALTER TABLE products ADD COLUMN image TEXT`);
      console.log('Added image column to products table');
    }
  } else {
    // Create products table
    db.exec(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        sku TEXT UNIQUE NOT NULL,
        price REAL NOT NULL DEFAULT 0,
        quantity INTEGER NOT NULL DEFAULT 0,
        category TEXT DEFAULT 'General',
        description TEXT,
        image TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  // Create audit_log table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Create indexes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_tokens_token ON access_tokens(token);
    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
  `);

  console.log('Database initialized with enhanced security');
}

export function getDb() {
  return db;
}

// Helper function to hash passwords
export async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

// Helper function to compare passwords
export function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// Access Token Functions
export function createAccessToken(data) {
  const { type = 'single_use', max_usage = 1, expires_in_hours = 72, created_by } = data;
  
  const token = generateToken();
  const expires_at = new Date(Date.now() + expires_in_hours * 60 * 60 * 1000).toISOString();
  
  const result = db.prepare(`
    INSERT INTO access_tokens (token, type, max_usage, expires_at, created_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(token, type, max_usage, expires_at, created_by);
  
  return {
    id: result.lastInsertRowid,
    token,
    type,
    max_usage: type === 'single_use' ? 1 : max_usage,
    usage_count: 0,
    expires_at,
    is_active: 1
  };
}

export function validateAccessToken(token) {
  const tokenRecord = db.prepare(`
    SELECT * FROM access_tokens WHERE token = ? AND is_active = 1
  `).get(token);
  
  if (!tokenRecord) {
    return { valid: false, error: 'Invalid access token' };
  }
  
  if (new Date(tokenRecord.expires_at) < new Date()) {
    return { valid: false, error: 'Access token has expired' };
  }
  
  if (tokenRecord.usage_count >= tokenRecord.max_usage) {
    return { valid: false, error: 'Access token usage limit reached' };
  }
  
  return { valid: true, tokenRecord };
}

export function incrementTokenUsage(token) {
  db.prepare(`
    UPDATE access_tokens SET usage_count = usage_count + 1 WHERE token = ?
  `).run(token);
}

export function revokeAccessToken(id) {
  db.prepare(`
    UPDATE access_tokens SET is_active = 0 WHERE id = ?
  `).run(id);
}

export function getAllTokens() {
  return db.prepare(`
    SELECT t.*, u.email as created_by_email
    FROM access_tokens t
    LEFT JOIN users u ON t.created_by = u.id
    ORDER BY t.created_at DESC
  `).all();
}

export function getActiveTokenCount() {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM access_tokens WHERE is_active = 1 
    AND (expires_at IS NULL OR expires_at > datetime('now'))
  `).get();
  return result.count;
}

// User Functions
export function getUserByEmail(email) {
  return db.prepare(`
    SELECT * FROM users WHERE email = ?
  `).get(email);
}

export function getUserById(id) {
  return db.prepare(`
    SELECT id, email, name, role, status, created_at FROM users WHERE id = ?
  `).get(id);
}

export function getAllUsers() {
  return db.prepare(`
    SELECT id, email, name, role, status, created_at FROM users ORDER BY created_at DESC
  `).all();
}

export function updateUserStatus(userId, status) {
  return db.prepare(`
    UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(status, userId);
}

export function updateUserRole(userId, role) {
  return db.prepare(`
    UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(role, userId);
}

export function getSystemStats() {
  const totalUsers = db.prepare(`SELECT COUNT(*) as count FROM users`).get().count;
  const totalProducts = db.prepare(`SELECT COUNT(*) as count FROM products`).get().count;
  const activeTokens = getActiveTokenCount();
  const blockedUsers = db.prepare(`SELECT COUNT(*) as count FROM users WHERE status = 'blocked'`).get().count;
  const superadmins = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'superadmin'`).get().count;
  
  return {
    totalUsers,
    totalProducts,
    activeTokens,
    blockedUsers,
    superadmins,
    isInitialized: superadmins > 0
  };
}

export function createUser(data) {
  const { email, password, name, role = 'user' } = data;
  
  const result = db.prepare(`
    INSERT INTO users (email, password, name, role)
    VALUES (?, ?, ?, ?)
  `).run(email, password, name, role);
  
  return getUserById(result.lastInsertRowid);
}

// Audit logging
export function logAudit(data) {
  const { user_id, action, details, ip_address } = data;
  db.prepare(`
    INSERT INTO audit_log (user_id, action, details, ip_address)
    VALUES (?, ?, ?, ?)
  `).run(user_id, action, details, ip_address || 'unknown');
}
