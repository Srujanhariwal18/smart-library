import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dbAll, dbGet, dbRun, dbTransaction } from '../config/db.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/logger.js';
import {
  bookCatalogRateLimiter,
  downloadRateLimiter,
  aiGenerationRateLimiter
} from '../middleware/rateLimiter.js';
import { bookUpload } from '../utils/secureUpload.js';
import { validateIdParam, validatePagination } from '../middleware/validator.js';
import {
  sanitizeString,
  isValidPositiveInt,
  isValidISBN,
  isValidEnum,
  sanitizeSearchQuery
} from '../utils/sanitizer.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



// Autocomplete suggestions
router.get('/autocomplete', bookCatalogRateLimiter, async (req, res) => {
  const query = sanitizeString(req.query.query, 100);
  if (!query || query.length < 2) {
    return res.json([]);
  }

  try {
    const searchPattern = `%${query}%`;
    const books = await dbAll(
      `SELECT id, title, 'book' as type FROM books WHERE title LIKE ? LIMIT 5`,
      [searchPattern]
    );
    const authors = await dbAll(
      `SELECT id, name as title, 'author' as type FROM authors WHERE name LIKE ? LIMIT 5`,
      [searchPattern]
    );

    res.json([...books, ...authors]);
  } catch (err) {
    console.error('Autocomplete Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get Categories and Authors list (used in forms)
router.get('/meta', async (req, res) => {
  try {
    const categories = await dbAll('SELECT * FROM categories ORDER BY name ASC');
    const authors = await dbAll('SELECT * FROM authors ORDER BY name ASC');
    res.json({ categories, authors });
  } catch (err) {
    console.error('Metadata retrieval failed:', err.message);
    res.status(500).json({ message: 'Failed to retrieve metadata' });
  }
});

// Create Category (Librarian/Admin only)
router.post('/categories', authenticateJWT, requireRole(['librarian', 'admin']), async (req, res) => {
  const name = sanitizeString(req.body.name, 100);
  const description = sanitizeString(req.body.description, 500);

  if (!name) {
    return res.status(400).json({ error: 'Validation Error', message: 'Category name is required' });
  }

  try {
    const existing = await dbGet('SELECT id FROM categories WHERE name = ?', [name]);
    if (existing) return res.status(400).json({ message: 'Category already exists' });

    const { id } = await dbRun('INSERT INTO categories (name, description) VALUES (?, ?)', [name, description]);
    await logActivity(req.user.id, 'ADD_CATEGORY', `Created category: ${name}`);
    res.status(201).json({ id, name, description });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Failed to create category' });
  }
});

// Create Author (Librarian/Admin only)
router.post('/authors', authenticateJWT, requireRole(['librarian', 'admin']), async (req, res) => {
  const name = sanitizeString(req.body.name, 100);
  const biography = sanitizeString(req.body.biography, 5000);

  if (!name) {
    return res.status(400).json({ error: 'Validation Error', message: 'Author name is required' });
  }

  try {
    const { id } = await dbRun('INSERT INTO authors (name, biography) VALUES (?, ?)', [name, biography]);
    await logActivity(req.user.id, 'ADD_AUTHOR', `Created author: ${name}`);
    res.status(201).json({ id, name, biography });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Failed to create author' });
  }
});

// Search & Paginate Books
router.get('/', bookCatalogRateLimiter, validatePagination(6, 100), async (req, res) => {
  const { search, category, author, status } = req.query;
  const { page, limit, offset } = req.pagination;

  try {
    let sql = `
      SELECT b.*, a.name as author_name, c.name as category_name,
             (SELECT file_path FROM ebooks e WHERE e.book_id = b.id) as ebook_path
      FROM books b
      LEFT JOIN authors a ON b.author_id = a.id
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (b.title LIKE ? OR b.isbn LIKE ? OR a.name LIKE ?)';
      const p = `%${search}%`;
      params.push(p, p, p);
    }
    if (category && isValidPositiveInt(category, 1)) {
      sql += ' AND b.category_id = ?';
      params.push(parseInt(category, 10));
    }
    if (author && isValidPositiveInt(author, 1)) {
      sql += ' AND b.author_id = ?';
      params.push(parseInt(author, 10));
    }
    if (status === 'available') {
      sql += ' AND b.available_copies > 0';
    } else if (status === 'unavailable') {
      sql += ' AND b.available_copies = 0';
    }

    // Get total count for pagination
    const countSql = `SELECT COUNT(*) as count FROM (${sql})`;
    const countResult = await dbGet(countSql, params);
    const totalCount = countResult.count;

    // Apply pagination
    sql += ' ORDER BY b.title ASC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const books = await dbAll(sql, params);
    res.json({
      books,
      pagination: {
        page,
        limit,
        totalItems: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (err) {
    console.error('Books Retrieval Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get Book Details by ID
router.get('/:id', validateIdParam(['id']), async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const book = await dbGet(`
      SELECT b.*, a.name as author_name, c.name as category_name,
             (SELECT file_path FROM ebooks e WHERE e.book_id = b.id) as ebook_path
      FROM books b
      LEFT JOIN authors a ON b.author_id = a.id
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.id = ?
    `, [id]);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Retrieve reviews
    const reviews = await dbAll(`
      SELECT r.*, u.name as user_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.book_id = ?
      ORDER BY r.created_at DESC
    `, [id]);

    res.json({ book, reviews });
  } catch (err) {
    console.error('Book Detail Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Add Book (Librarian/Admin only)
router.post('/', authenticateJWT, requireRole(['librarian', 'admin']), bookUpload.single('cover'), async (req, res) => {
  const title = sanitizeString(req.body.title, 255);
  const isbn = sanitizeString(req.body.isbn, 30);
  const description = sanitizeString(req.body.description, 5000);
  const location = sanitizeString(req.body.location, 100);
  const total_copies = req.body.total_copies;
  const category_id = req.body.category_id;
  const author_id = req.body.author_id;
  const publication_year = req.body.publication_year;

  if (!title || !isbn || total_copies === undefined) {
    return res.status(400).json({ error: 'Validation Error', message: 'Title, ISBN, and total copies are required' });
  }

  if (!isValidISBN(isbn)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Invalid ISBN format. Must be a valid 10 or 13-digit ISBN.' });
  }

  if (!isValidPositiveInt(total_copies, 1, 10000)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Total copies must be a positive integer between 1 and 10000.' });
  }

  const validCategoryId = category_id && isValidPositiveInt(category_id, 1) ? parseInt(category_id, 10) : null;
  const validAuthorId = author_id && isValidPositiveInt(author_id, 1) ? parseInt(author_id, 10) : null;
  const validYear = publication_year && isValidPositiveInt(publication_year, 1000, 2100) ? parseInt(publication_year, 10) : null;

  try {
    const existing = await dbGet('SELECT id FROM books WHERE isbn = ?', [isbn]);
    if (existing) {
      return res.status(400).json({ message: 'ISBN already exists' });
    }

    const coverPath = req.file 
      ? `/uploads/covers/${req.file.filename}` 
      : (req.body.cover_image && typeof req.body.cover_image === 'string' && req.body.cover_image.startsWith('https://')
        ? req.body.cover_image
        : '/uploads/covers/placeholder.jpg');

    const totalCopiesNum = parseInt(total_copies, 10);

    const { id } = await dbRun(`
      INSERT INTO books (title, isbn, category_id, author_id, publication_year, description, cover_image, total_copies, available_copies, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      title,
      isbn,
      validCategoryId,
      validAuthorId,
      validYear,
      description || '',
      coverPath,
      totalCopiesNum,
      totalCopiesNum, // available copies start at total
      location || ''
    ]);

    await logActivity(req.user.id, 'ADD_BOOK', `Added book: "${title}" (ISBN: ${isbn})`);

    res.status(201).json({ id, message: 'Book added successfully' });
  } catch (err) {
    console.error('Add Book Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Edit Book (Librarian/Admin only)
router.put('/:id', authenticateJWT, requireRole(['librarian', 'admin']), validateIdParam(['id']), bookUpload.single('cover'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const title = req.body.title !== undefined ? sanitizeString(req.body.title, 255) : undefined;
  const isbn = req.body.isbn !== undefined ? sanitizeString(req.body.isbn, 30) : undefined;
  const description = req.body.description !== undefined ? sanitizeString(req.body.description, 5000) : undefined;
  const location = req.body.location !== undefined ? sanitizeString(req.body.location, 100) : undefined;
  const total_copies = req.body.total_copies;
  const category_id = req.body.category_id;
  const author_id = req.body.author_id;
  const publication_year = req.body.publication_year;

  if (isbn && !isValidISBN(isbn)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Invalid ISBN format.' });
  }

  if (total_copies !== undefined && !isValidPositiveInt(total_copies, 1, 10000)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Total copies must be a positive integer between 1 and 10000.' });
  }

  try {
    const book = await dbGet('SELECT * FROM books WHERE id = ?', [id]);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check unique ISBN
    if (isbn && isbn !== book.isbn) {
      const existing = await dbGet('SELECT id FROM books WHERE isbn = ?', [isbn]);
      if (existing) {
        return res.status(400).json({ message: 'ISBN is already in use by another book' });
      }
    }

    let coverPath = book.cover_image;
    if (req.file) {
      coverPath = `/uploads/covers/${req.file.filename}`;
      // Clean up old file if it wasn't the placeholder
      if (book.cover_image && !book.cover_image.endsWith('placeholder.jpg')) {
        const oldPath = path.join(__dirname, '..', book.cover_image);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (req.body.cover_image && typeof req.body.cover_image === 'string' && req.body.cover_image.startsWith('https://')) {
      coverPath = req.body.cover_image;
    }

    // Adjust availability based on total_copies difference
    const newTotal = total_copies !== undefined ? parseInt(total_copies, 10) : book.total_copies;
    const diff = newTotal - book.total_copies;
    const newAvailable = Math.max(0, book.available_copies + diff);

    const validCategoryId = category_id !== undefined ? (category_id && isValidPositiveInt(category_id, 1) ? parseInt(category_id, 10) : null) : book.category_id;
    const validAuthorId = author_id !== undefined ? (author_id && isValidPositiveInt(author_id, 1) ? parseInt(author_id, 10) : null) : book.author_id;
    const validYear = publication_year !== undefined ? (publication_year && isValidPositiveInt(publication_year, 1000, 2100) ? parseInt(publication_year, 10) : null) : book.publication_year;

    await dbRun(`
      UPDATE books
      SET title = ?, isbn = ?, category_id = ?, author_id = ?, publication_year = ?,
          description = ?, cover_image = ?, total_copies = ?, available_copies = ?, location = ?
      WHERE id = ?
    `, [
      title || book.title,
      isbn || book.isbn,
      validCategoryId,
      validAuthorId,
      validYear,
      description !== undefined ? description : book.description,
      coverPath,
      newTotal,
      newAvailable,
      location !== undefined ? location : book.location,
      id
    ]);

    await logActivity(req.user.id, 'EDIT_BOOK', `Updated book: "${title || book.title}" (ID: ${id})`);

    res.json({ message: 'Book updated successfully' });
  } catch (err) {
    console.error('Edit Book Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete Book (Librarian/Admin only)
router.delete('/:id', authenticateJWT, requireRole(['librarian', 'admin']), validateIdParam(['id']), async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const book = await dbGet('SELECT * FROM books WHERE id = ?', [id]);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Clean up cover image
    if (book.cover_image && !book.cover_image.endsWith('placeholder.jpg')) {
      const coverPath = path.join(__dirname, '..', book.cover_image);
      if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
    }

    // Clean up ebook PDF if exists
    const ebook = await dbGet('SELECT file_path FROM ebooks WHERE book_id = ?', [id]);
    if (ebook) {
      const ebookPath = path.join(__dirname, '..', ebook.file_path);
      if (fs.existsSync(ebookPath)) fs.unlinkSync(ebookPath);
    }

    await dbRun('DELETE FROM books WHERE id = ?', [id]);

    await logActivity(req.user.id, 'DELETE_BOOK', `Deleted book: "${book.title}" (ID: ${id})`);

    res.json({ message: 'Book deleted successfully' });
  } catch (err) {
    console.error('Delete Book Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Upload Ebook PDF (Librarian/Admin only)
router.post('/:id/ebook', authenticateJWT, requireRole(['librarian', 'admin']), validateIdParam(['id']), bookUpload.single('pdf'), async (req, res) => {
  const id = parseInt(req.params.id, 10);

  if (!req.file) {
    return res.status(400).json({ error: 'Validation Error', message: 'Please upload a valid PDF document' });
  }

  try {
    const book = await dbGet('SELECT id, title FROM books WHERE id = ?', [id]);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const pdfPath = `/uploads/ebooks/${req.file.filename}`;

    // Upsert ebook
    const existing = await dbGet('SELECT id, file_path FROM ebooks WHERE book_id = ?', [id]);
    if (existing) {
      // Delete old ebook file
      const oldPath = path.join(__dirname, '..', existing.file_path);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);

      await dbRun('UPDATE ebooks SET file_path = ? WHERE book_id = ?', [pdfPath, id]);
    } else {
      await dbRun('INSERT INTO ebooks (book_id, file_path) VALUES (?, ?)', [id, pdfPath]);
    }

    await logActivity(req.user.id, 'UPLOAD_EBOOK', `Uploaded e-book for "${book.title}"`);

    res.json({ message: 'E-book PDF uploaded successfully' });
  } catch (err) {
    console.error('E-book Upload Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Download Ebook PDF (Student/Librarian/Admin)
router.get('/:id/ebook/download', authenticateJWT, downloadRateLimiter, validateIdParam(['id']), async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const ebook = await dbGet(`
      SELECT e.*, b.title 
      FROM ebooks e
      JOIN books b ON e.book_id = b.id
      WHERE e.book_id = ?
    `, [id]);

    if (!ebook) {
      return res.status(404).json({ message: 'E-book not found for this book' });
    }

    const canonicalUploadsDir = path.resolve(__dirname, '../uploads/ebooks');
    const fullFilePath = path.resolve(__dirname, '..', ebook.file_path.replace(/^\//, ''));

    // Path traversal defense
    if (!fullFilePath.startsWith(canonicalUploadsDir) || !fs.existsSync(fullFilePath)) {
      return res.status(404).json({ message: 'E-book file is missing from server storage' });
    }

    // Increment download count
    await dbRun('UPDATE ebooks SET download_count = download_count + 1 WHERE id = ?', [ebook.id]);
    await logActivity(req.user.id, 'DOWNLOAD_EBOOK', `Downloaded e-book: "${ebook.title}"`);

    const safeFilename = `${sanitizeString(ebook.title, 50).replace(/[^a-zA-Z0-9_\- ]/g, '_')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.sendFile(fullFilePath);
  } catch (err) {
    console.error('E-book Download Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// ── FEATURE A: Personalised Recommendations (Student / Teacher) ───────────────
// Logic: find the user's top 1-2 most-borrowed genres, then return available
// books in those genres that the user has not already borrowed or wishlisted.
// Falls back to newest available books if the user has no history.
router.get('/recommendations', authenticateJWT, aiGenerationRateLimiter, async (req, res) => {
  try {
    const userId = req.user.id;

    // Step 1: Which categories has this user borrowed most?
    const catFreqRows = await dbAll(`
      SELECT b.category_id, COUNT(*) as cnt
      FROM borrows br
      JOIN books b ON br.book_id = b.id
      WHERE br.user_id = ? AND b.category_id IS NOT NULL
      GROUP BY b.category_id
      ORDER BY cnt DESC
      LIMIT 2
    `, [userId]);
    const topCats = catFreqRows.map(r => r.category_id);

    // Step 2: Books the user has already borrowed or wishlisted (to exclude)
    const borrowedRows = await dbAll('SELECT book_id FROM borrows WHERE user_id = ?', [userId]);
    const wishlistRows = await dbAll('SELECT book_id FROM wishlists WHERE user_id = ?', [userId]);
    const excludeIds = [...new Set([
      ...borrowedRows.map(r => r.book_id),
      ...wishlistRows.map(r => r.book_id)
    ])];
    const excludePlaceholders = excludeIds.length > 0 ? excludeIds.map(() => '?').join(',') : '0';

    // Step 3: Query recommended books in the top genres
    let recs = [];
    if (topCats.length > 0) {
      const catPlaceholders = topCats.map(() => '?').join(',');
      recs = await dbAll(`
        SELECT b.*, a.name as author_name, c.name as category_name,
               (SELECT file_path FROM ebooks e WHERE e.book_id = b.id) as ebook_path
        FROM books b
        LEFT JOIN authors a ON b.author_id = a.id
        LEFT JOIN categories c ON b.category_id = c.id
        WHERE b.available_copies > 0
          AND b.category_id IN (${catPlaceholders})
          AND b.id NOT IN (${excludePlaceholders})
        ORDER BY b.id DESC
        LIMIT 12
      `, [...topCats, ...excludeIds]);
    }

    // Step 4: Cold start fallback — return newest available books
    if (recs.length === 0) {
      recs = await dbAll(`
        SELECT b.*, a.name as author_name, c.name as category_name,
               (SELECT file_path FROM ebooks e WHERE e.book_id = b.id) as ebook_path
        FROM books b
        LEFT JOIN authors a ON b.author_id = a.id
        LEFT JOIN categories c ON b.category_id = c.id
        WHERE b.available_copies > 0
          AND b.id NOT IN (${excludePlaceholders})
        ORDER BY b.id DESC
        LIMIT 12
      `, excludeIds);
    }

    res.json(recs);
  } catch (err) {
    console.error('Recommendations Error:', err.message);
    res.status(500).json({ message: 'Failed to load recommendations' });
  }
});

// ── FEATURE B: Genre Popularity Stats (All Roles) ────────────────────────────
// Logic: count borrows + wishlist entries grouped by genre/category name.
// This shows which genres are most popular across the whole library.
router.get('/genre-stats', authenticateJWT, async (req, res) => {
  try {
    const borrowStats = await dbAll(`
      SELECT c.name as genre, COUNT(*) as borrow_count
      FROM borrows br
      JOIN books b ON br.book_id = b.id
      JOIN categories c ON b.category_id = c.id
      GROUP BY c.name
    `);

    const wishlistStats = await dbAll(`
      SELECT c.name as genre, COUNT(*) as wish_count
      FROM wishlists w
      JOIN books b ON w.book_id = b.id
      JOIN categories c ON b.category_id = c.id
      GROUP BY c.name
    `);

    // Merge borrow + wishlist counts by genre name
    const genreMap = {};
    for (const row of borrowStats) {
      genreMap[row.genre] = (genreMap[row.genre] || 0) + row.borrow_count;
    }
    for (const row of wishlistStats) {
      genreMap[row.genre] = (genreMap[row.genre] || 0) + row.wish_count;
    }

    const result = Object.entries(genreMap)
      .sort((a, b) => b[1] - a[1])
      .map(([genre, count]) => ({ genre, count }));

    res.json(result);
  } catch (err) {
    console.error('Genre Stats Error:', err.message);
    res.status(500).json({ message: 'Failed to load genre stats' });
  }
});

export default router;

