const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

let firebaseInitialized = false;
const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json';
if (fs.existsSync(path.resolve(saPath))) {
  const serviceAccount = require(path.resolve(saPath));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
  firebaseInitialized = true;
}

// Persistent JSON store (replace with PostgreSQL / MongoDB in production scale)
const DB_FILE = path.join(__dirname, '..', 'db.json');
function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    return { users: {}, socialAccounts: {} };
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

async function verifyFirebaseUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ ok: false, error: 'Missing Authorization Bearer token' });
    }
    if (!firebaseInitialized) {
      return res.status(500).json({
        ok: false,
        error: 'Firebase Admin SDK not configured. Add serviceAccountKey.json and restart backend.'
      });
    }
    const decoded = await admin.auth().verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ ok: false, error: 'Invalid or expired Firebase ID token' });
  }
}

module.exports = { loadDb, saveDb, verifyFirebaseUser };
