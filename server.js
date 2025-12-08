const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Database setup
const db = new sqlite3.Database('./hanouti.db', (err) => {
  if (err) {
    console.error(err.message);
  }
  console.log('Connected to the hanouti database.');
});

// Serve static files from 'public' directory
app.use(express.static('public'));

// Create licenses table if it doesn't exist
db.run(`CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_key TEXT NOT NULL UNIQUE,
  device_id TEXT,
  customer_name TEXT,
  email TEXT,
  is_active INTEGER DEFAULT 1,
  activated_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`);

app.use(cors());
app.use(express.json());

// License validation endpoint
app.post('/api/validate-license', (req, res) => {
  const { licenseKey, deviceId } = req.body;

  if (!licenseKey || !deviceId) {
    return res.status(400).json({ error: 'License key and device ID are required' });
  }

  db.get('SELECT * FROM licenses WHERE license_key = ?', [licenseKey], (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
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
      db.run('UPDATE licenses SET device_id = ?, activated_at = CURRENT_TIMESTAMP WHERE license_key = ?', [deviceId, licenseKey], (updateErr) => {
        if (updateErr) {
          return res.status(500).json({ error: 'Failed to activate license' });
        }
        // Fetch the updated row to get the timestamp
        db.get('SELECT activated_at FROM licenses WHERE license_key = ?', [licenseKey], (err, updatedRow) => {
          return res.json({
            valid: true,
            message: 'License activated successfully',
            activated_at: updatedRow ? updatedRow.activated_at : new Date().toISOString(),
            customer_name: row.customer_name
          });
        });
      });
    } else {
      return res.json({
        valid: true,
        message: 'License is valid',
        activated_at: row.activated_at,
        customer_name: row.customer_name
      });
    }
  });
});

const AUTH_TOKEN = 'hanouti-admin-token-' + uuidv4(); // Simple session token for this run

// Create admin config table
db.run(`CREATE TABLE IF NOT EXISTS admin_config (
  key TEXT PRIMARY KEY,
  value TEXT
)`);

// Initialize default password if not exists
db.get("SELECT value FROM admin_config WHERE key = 'admin_password'", (err, row) => {
  if (!row) {
    db.run("INSERT INTO admin_config (key, value) VALUES ('admin_password', 'admin123')");
    console.log("Default admin password set to 'admin123'");
  }
});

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
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  db.get("SELECT value FROM admin_config WHERE key = 'admin_password'", (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });

    const storedPassword = row ? row.value : 'admin123'; // Fallback

    if (password === storedPassword) {
      res.json({ token: AUTH_TOKEN });
    } else {
      res.status(401).json({ error: 'Invalid password' });
    }
  });
});

// Change Password endpoint
app.post('/api/change-password', authenticate, (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters long' });
  }

  db.run("UPDATE admin_config SET value = ? WHERE key = 'admin_password'", [newPassword], (err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to update password' });
    }
    res.json({ success: true, message: 'Password updated successfully' });
  });
});

// License generation endpoint (Protected)
app.post('/api/generate-license', authenticate, (req, res) => {
  const { customerName, email } = req.body;

  // Generate a readable license key: XXXX-XXXX-XXXX-XXXX
  const generateSegment = () => Math.random().toString(36).substring(2, 6).toUpperCase();
  const newLicenseKey = `${generateSegment()}-${generateSegment()}-${generateSegment()}-${generateSegment()}`;

  db.run('INSERT INTO licenses (license_key, customer_name, email) VALUES (?, ?, ?)',
    [newLicenseKey, customerName || null, email || null],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to generate license key' });
      }
      res.json({
        licenseKey: newLicenseKey,
        customerName,
        email
      });
    });
});

// Get all licenses (Protected)
app.get('/api/licenses', authenticate, (req, res) => {
  db.all('SELECT * FROM licenses ORDER BY created_at DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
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