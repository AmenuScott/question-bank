require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fsPromises = fs.promises;
const cors = require('cors');
const session = require('express-session');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PUBLIC_DIR = path.join(__dirname, 'public');
const ADMIN_DIR = path.join(__dirname, 'admin');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

app.use('/', express.static(PUBLIC_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));
// Serve admin static assets (admin.js, login.html is served via route)
app.use('/admin', express.static(ADMIN_DIR));

const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-secret-change-this';
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 }
}));

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'password';

const LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

app.get('/api/levels', (req, res) => {
  res.json(LEVELS);
});

// keep backward-compatible endpoint name
app.get('/api/courses', (req, res) => res.json(LEVELS));

// list images in public/images so client can pick candidate photo
app.get('/api/images', async (req, res) => {
  try {
    const imgs = [];
    const publicImages = path.join(PUBLIC_DIR, 'images');
    if (fs.existsSync(publicImages)) {
      const names = await fsPromises.readdir(publicImages);
      imgs.push(...names.filter(n => /\.(png|jpe?g|svg)$/i.test(n)));
    }
    const rootImages = path.join(__dirname, 'images');
    if (fs.existsSync(rootImages)) {
      const names = await fsPromises.readdir(rootImages);
      imgs.push(...names.filter(n => /\.(png|jpe?g|svg)$/i.test(n)));
    }
    // de-duplicate
    const unique = Array.from(new Set(imgs));
    res.json(unique);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'cannot list images' });
  }
});

// Serve images from public/images or fallback to project-root images folder
app.get('/images/:name', (req, res) => {
  const name = req.params.name;
  const publicPath = path.join(PUBLIC_DIR, 'images', name);
  const rootPath = path.join(__dirname, 'images', name);
  if (fs.existsSync(publicPath)) return res.sendFile(publicPath);
  if (fs.existsSync(rootPath)) return res.sendFile(rootPath);
  res.status(404).send('Not found');
});

function sanitize(s) {
  return s.replace(/[\\/\\?%*:|"<>]/g, '_');
}

const storage = multer.diskStorage({
  destination: async function (req, file, cb) {
    try {
      // store files directly under level directory
      const level = req.body.level || req.body.year || 'unknown_level';
      const dest = path.join(UPLOADS_DIR, sanitize(level));
      await fsPromises.mkdir(dest, { recursive: true });
      cb(null, dest);
    } catch (err) {
      cb(err);
    }
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_ ]/g, '_');
    cb(null, `${timestamp}-${safeName}`);
  }
});

const upload = multer({ storage: storage, limits: { fileSize: 50 * 1024 * 1024 } });

function isAuthenticated(req, res, next) {
  if (req.session && req.session.authenticated) return next();
  res.status(401).json({ error: 'unauthorized' });
}

app.post('/api/upload', isAuthenticated, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ success: true, filename: req.file.filename, path: req.file.path });
});

app.get('/api/files', async (req, res) => {
  try {
    const level = req.query.level || req.query.year;
    const q = req.query.q ? String(req.query.q).toLowerCase().trim() : '';
    if (!level) return res.status(400).json({ error: 'level required' });
    const dir = path.join(UPLOADS_DIR, sanitize(level));
    const exists = fs.existsSync(dir);
    if (!exists) return res.json([]);

    // recursively list files under level directory
    async function walk(folder) {
      const entries = await fsPromises.readdir(folder, { withFileTypes: true });
      const results = [];
      for (const e of entries) {
        const full = path.join(folder, e.name);
        if (e.isDirectory()) {
          const sub = await walk(full);
          results.push(...sub);
        } else if (e.isFile()) {
          const stat = await fsPromises.stat(full);
          const rel = path.relative(UPLOADS_DIR, full);
          const parts = rel.split(path.sep).map(encodeURIComponent).join('/');
          results.push({ name: e.name, rel, url: `/uploads/${parts}`, size: stat.size, mtime: stat.mtime });
        }
      }
      return results;
    }

    const allFiles = await walk(dir);
    const filtered = q ? allFiles.filter(f => f.name.toLowerCase().includes(q)) : allFiles;
    res.json(filtered);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    req.session.authenticated = true;
    return res.json({ success: true });
  }
  res.status(401).json({ error: 'invalid credentials' });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'failed to logout' });
    res.json({ success: true });
  });
});

// delete a file (admin only)
app.post('/api/delete', isAuthenticated, async (req, res) => {
  try {
    const rel = req.body.rel;
    if (!rel) return res.status(400).json({ error: 'rel required' });
    // sanitize path traversal
    const normalized = path.normalize(rel).replace(/^\.\/+/, '');
    const target = path.join(UPLOADS_DIR, normalized);
    if (!target.startsWith(UPLOADS_DIR)) return res.status(400).json({ error: 'invalid path' });
    if (!fs.existsSync(target)) return res.status(404).json({ error: 'file not found' });
    await fsPromises.unlink(target);

    // attempt to remove empty parent directories up to uploads dir
    let dir = path.dirname(target);
    while (dir.startsWith(UPLOADS_DIR) && dir !== UPLOADS_DIR) {
      try {
        const files = await fsPromises.readdir(dir);
        if (files.length === 0) {
          await fsPromises.rmdir(dir);
          dir = path.dirname(dir);
        } else break;
      } catch (err) {
        break;
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'delete failed' });
  }
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(ADMIN_DIR, 'login.html'));
});

app.get('/admin', (req, res) => {
  if (!req.session || !req.session.authenticated) return res.redirect('/login');
  res.sendFile(path.join(ADMIN_DIR, 'admin.html'));
});

app.get('/api/me', (req, res) => {
  res.json({ authenticated: !!(req.session && req.session.authenticated) });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
