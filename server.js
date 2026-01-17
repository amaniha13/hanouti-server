const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Database connection setup
// Ensure you have a DATABASE_URL in your .env file
// Example: DATABASE_URL=postgresql://postgres:password@localhost:5432/hanouti
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('WARNING: DATABASE_URL environment variable is not set. Please set it in .env');
}

const pool = new Pool({
  connectionString: connectionString,
  ssl: process.env.NODE_ENV === 'production' 
    ? { rejectUnauthorized: false } 
    : false
});

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Serve static files from 'public' directory
app.use(express.static('public'));

// Initialize Database Tables
const initDb = async () => {
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS licenses (
      id SERIAL PRIMARY KEY,
      license_key TEXT NOT NULL UNIQUE,
      device_id TEXT,
      customer_name TEXT,
      email TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      activated_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    await pool.query(`CREATE TABLE IF NOT EXISTS admin_config (
      key TEXT PRIMARY KEY,
      value TEXT
    )`);

    // Initialize default password if not exists
    const { rows } = await pool.query("SELECT value FROM admin_config WHERE key = $1", ['admin_password']);
    if (rows.length === 0) {
      await pool.query("INSERT INTO admin_config (key, value) VALUES ($1, $2)", ['admin_password', 'admin123']);
      console.log("Default admin password set to 'admin123'");
    }
    console.log('Connected to the PostgreSQL database and tables initialized.');
  } catch (err) {
    console.error('Database initialization error:', err);
  }
};

initDb();

app.use(cors());
app.use(express.json());

// License validation endpoint
app.post('/api/validate-license', async (req, res) => {
  const { licenseKey, deviceId } = req.body;

  if (!licenseKey || !deviceId) {
    return res.status(400).json({ error: 'License key and device ID are required' });
  }

  try {
    const { rows } = await pool.query('SELECT * FROM licenses WHERE license_key = $1', [licenseKey]);
    const row = rows[0];

    if (!row) {
      return res.status(404).json({ valid: false, error: 'Invalid license key' });
    }
    if (row.device_id && row.device_id !== deviceId) {
      return res.status(403).json({ valid: false, error: 'License key already used on another device' });
    }
    if (!row.is_active) {
      return res.status(403).json({ valid: false, error: 'License key is not active' });
    }

    if (!row.device_id) {
      // First time validation, associate device ID with license
      const updateRes = await pool.query(
        'UPDATE licenses SET device_id = $1, activated_at = CURRENT_TIMESTAMP WHERE license_key = $2 RETURNING activated_at', 
        [deviceId, licenseKey]
      );
      const updatedRow = updateRes.rows[0];

      return res.json({
        valid: true,
        message: 'License activated successfully',
        activated_at: updatedRow ? updatedRow.activated_at : new Date().toISOString(),
        customer_name: row.customer_name
      });
    } else {
      return res.json({
        valid: true,
        message: 'License is valid',
        activated_at: row.activated_at,
        customer_name: row.customer_name
      });
    }
  } catch (err) {
    console.error('Error validating license:', err);
    return res.status(500).json({ error: 'Database error' });
  }
});

const AUTH_TOKEN = 'hanouti-admin-token-' + uuidv4(); // Simple session token for this run

// Middleware to check authentication
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader === `Bearer ${AUTH_TOKEN}`) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// Admin Login endpoint
app.post('/api/login', async (req, res) => {
  const { password } = req.body;
  try {
    const { rows } = await pool.query("SELECT value FROM admin_config WHERE key = $1", ['admin_password']);
    const storedPassword = rows.length > 0 ? rows[0].value : 'admin123'; // Fallback

    if (password === storedPassword) {
      res.json({ token: AUTH_TOKEN });
    } else {
      res.status(401).json({ error: 'Invalid password' });
    }
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Change Password endpoint
app.post('/api/change-password', authenticate, async (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters long' });
  }

  try {
    await pool.query("UPDATE admin_config SET value = $1 WHERE key = $2", [newPassword, 'admin_password']);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Failed to update password' });
  }
});

// License generation endpoint (Protected)
app.post('/api/generate-license', authenticate, async (req, res) => {
  const { customerName, email } = req.body;

  // Generate a readable license key: XXXX-XXXX-XXXX-XXXX
  const generateSegment = () => Math.random().toString(36).substring(2, 6).toUpperCase();
  const newLicenseKey = `${generateSegment()}-${generateSegment()}-${generateSegment()}-${generateSegment()}`;

  try {
    await pool.query(
      'INSERT INTO licenses (license_key, customer_name, email) VALUES ($1, $2, $3)',
      [newLicenseKey, customerName || null, email || null]
    );
    
    res.json({
      licenseKey: newLicenseKey,
      customerName,
      email
    });
  } catch (err) {
    console.error('Generate license error:', err);
    return res.status(500).json({ error: 'Failed to generate license key' });
  }
});

// Get all licenses (Protected)
app.get('/api/licenses', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM licenses ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.error('Get licenses error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
});


const releases = {
  "android": {
    "version": "1.0.5",
    "buildNumber": 5,
    "url": "https://your-domain.com/downloads/hanouti-1.0.5.apk",
    "filename": "hanouti-1.0.5.apk",
    "fileSize": 45000000,
    "mandatory": false,
    "changelog": "- تحسينات الأداء\n- إصلاح الأخطاء\n- واجهة محسّنة",
    "releaseDate": "2025-01-15",
    "minVersion": "1.0.0"
  },
  "ios": {
    "version": "1.0.5",
    "buildNumber": 5,
    "url": "https://apps.apple.com/app/hanouti",
    "filename": "hanouti-ios",
    "fileSize": 52000000,
    "mandatory": false,
    "changelog": "- تحسينات الأداء\n- إصلاح الأخطاء\n- واجهة محسّنة",
    "releaseDate": "2025-01-15",
    "minVersion": "1.0.0"
  },
  "windows": {
    "version": "2.0.1",
    "buildNumber": 201,
    "url": "https://your-domain.com/downloads/hanouti-2.0.1.msix",
    "filename": "hanouti-2.0.1.msix",
    "fileSize": 75000000,
    "mandatory": true,
    "changelog": "- ميزات جديدة\n- تحسينات الأداء\n- إصلاح الأخطاء الحرجة",
    "releaseDate": "2025-01-20",
    "minVersion": "1.0.0"
  }
};

app.get('/api/check-update', (req, res) => {
  const { platform, currentVersion, currentBuild } = req.query;

  if (!platform) {
    return res.status(400).json({ error: 'Platform is required' });
  }

  const release = releases[platform.toLowerCase()];

  if (!release) {
    return res.status(404).json({ error: 'Platform not found' });
  }

  const newVersionAvailable = compareVersions(release.version, currentVersion) > 0;

  return res.json({
    updateAvailable: newVersionAvailable,
    currentVersion: currentVersion,
    latestVersion: release.version,
    buildNumber: release.buildNumber,
    url: release.url,
    filename: release.filename,
    fileSize: release.fileSize,
    fileSizeMB: (release.fileSize / 1024 / 1024).toFixed(2),
    mandatory: release.mandatory && newVersionAvailable,
    changelog: release.changelog,
    releaseDate: release.releaseDate,
    minVersion: release.minVersion,
    canSkip: !release.mandatory
  });
});

app.get('/api/all-releases', (req, res) => {
  return res.json(releases);
});

app.post('/api/report-error', (req, res) => {
  const { platform, version, errorMessage } = req.body;
  console.log(`Error Report - Platform: ${platform}, Version: ${version}, Error: ${errorMessage}`);
  return res.json({ success: true, message: 'Error reported successfully' });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

function compareVersions(v1, v2) {
  const parts1 = (v1 || '0.0.0').split('.').map(Number);
  const parts2 = (v2 || '0.0.0').split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
}

app.listen(PORT, () => {
  console.log(`Update server running on http://localhost:${PORT}`);
  console.log(`Check update endpoint: GET /api/check-update?platform=android&currentVersion=1.0.0&currentBuild=1`);
});