import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Base upload storage directories
const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');
const COVERS_DIR = path.resolve(UPLOADS_ROOT, 'covers');
const EBOOKS_DIR = path.resolve(UPLOADS_ROOT, 'ebooks');
const PAPERS_DIR = path.resolve(UPLOADS_ROOT, 'papers');

// Ensure upload directories exist safely
[UPLOADS_ROOT, COVERS_DIR, EBOOKS_DIR, PAPERS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
  }
});

// Allowed MIME types and extensions
const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const ALLOWED_PDF_MIMES = ['application/pdf'];
const ALLOWED_PDF_EXTS = ['.pdf'];

/**
 * Generates a cryptographically random, sanitized filename with a verified extension.
 * Completely ignores user-supplied filename to prevent path traversal & double extension attacks.
 */
const generateSafeFilename = (prefix, ext) => {
  const randomHex = crypto.randomBytes(16).toString('hex');
  const safeExt = ext.toLowerCase().trim();
  return `${prefix}-${Date.now()}-${randomHex}${safeExt}`;
};

// ─── 1. Book Covers & E-books Upload Storage (books.js) ────────────────────
const bookStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'cover') {
      cb(null, COVERS_DIR);
    } else if (file.fieldname === 'pdf') {
      cb(null, EBOOKS_DIR);
    } else {
      cb(new Error('Invalid upload field name'), null);
    }
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'cover') {
      const ext = ALLOWED_IMAGE_EXTS.includes(rawExt) ? rawExt : '.jpg';
      cb(null, generateSafeFilename('cover', ext));
    } else if (file.fieldname === 'pdf') {
      cb(null, generateSafeFilename('ebook', '.pdf'));
    }
  }
});

export const bookUpload = multer({
  storage: bookStorage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max
    files: 2 // Max 1 cover + 1 ebook per request
  },
  fileFilter: (req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    
    if (file.fieldname === 'cover') {
      if (ALLOWED_IMAGE_MIMES.includes(file.mimetype) && ALLOWED_IMAGE_EXTS.includes(rawExt)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid image file. Only JPG, PNG, and WebP cover images are allowed.'));
      }
    } else if (file.fieldname === 'pdf') {
      if (ALLOWED_PDF_MIMES.includes(file.mimetype) && ALLOWED_PDF_EXTS.includes(rawExt)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid document file. Only PDF files are allowed for e-books.'));
      }
    } else {
      cb(new Error(`Unexpected upload field: '${file.fieldname}'`));
    }
  }
});

// ─── 2. Exam Papers Upload Storage (exampapers.js) ─────────────────────────
const paperStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, PAPERS_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, generateSafeFilename('paper', '.pdf'));
  }
});

export const examPaperUpload = multer({
  storage: paperStorage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max for exam papers
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_PDF_MIMES.includes(file.mimetype) && ALLOWED_PDF_EXTS.includes(rawExt)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid document file. Only PDF format is accepted for exam papers.'));
    }
  }
});
