import express from 'express';
import { dbAll, dbGet, dbRun } from '../config/db.js';
import { authenticateJWT } from '../middleware/auth.js';
import { logActivity } from '../utils/logger.js';
import { reviewSubmitRateLimiter, wishlistRateLimiter } from '../middleware/rateLimiter.js';
import { validateIdParam } from '../middleware/validator.js';
import { sanitizeString, isValidPositiveInt } from '../utils/sanitizer.js';

const router = express.Router();

// 1. Submit or Edit Review (Student/Teacher only)
router.post('/books/:bookId/review', authenticateJWT, reviewSubmitRateLimiter, validateIdParam(['bookId']), async (req, res) => {
  const bookId = parseInt(req.params.bookId, 10);
  const { rating } = req.body;
  const comment = sanitizeString(req.body.comment, 2000);
  const userId = req.user.id;

  if (req.user.role !== 'student' && req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Only students and teachers can rate and review books' });
  }

  if (!isValidPositiveInt(rating, 1, 5)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Rating must be an integer between 1 and 5' });
  }
  const numericRating = parseInt(rating, 10);

  try {
    const book = await dbGet('SELECT title FROM books WHERE id = ?', [bookId]);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check if review already exists
    const existingReview = await dbGet(
      'SELECT id FROM reviews WHERE user_id = ? AND book_id = ?',
      [userId, bookId]
    );

    if (existingReview) {
      // Update review
      await dbRun(
        'UPDATE reviews SET rating = ?, comment = ?, created_at = datetime(\'now\') WHERE id = ?',
        [numericRating, comment, existingReview.id]
      );
      await logActivity(userId, 'UPDATE_REVIEW', `Updated review for "${book.title}" (Rating: ${numericRating})`);
      res.json({ message: 'Review updated successfully' });
    } else {
      // Insert review
      await dbRun(
        'INSERT INTO reviews (user_id, book_id, rating, comment) VALUES (?, ?, ?, ?)',
        [userId, bookId, numericRating, comment]
      );
      await logActivity(userId, 'ADD_REVIEW', `Reviewed book "${book.title}" (Rating: ${numericRating})`);
      res.status(201).json({ message: 'Review added successfully' });
    }
  } catch (err) {
    console.error('Review submission error:', err.message);
    res.status(500).json({ message: 'Failed to submit review' });
  }
});

// 1b. Delete Review by Book ID (Protected against IDOR: Author or Staff only)
router.delete('/books/:bookId/review', authenticateJWT, validateIdParam(['bookId']), async (req, res) => {
  const bookId = parseInt(req.params.bookId, 10);

  try {
    const review = await dbGet('SELECT * FROM reviews WHERE user_id = ? AND book_id = ?', [req.user.id, bookId]);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    await dbRun('DELETE FROM reviews WHERE id = ?', [review.id]);
    await logActivity(req.user.id, 'DELETE_REVIEW', `Deleted review for book ID ${bookId}`);
    res.json({ message: 'Review deleted successfully' });
  } catch (err) {
    console.error('Review deletion error:', err.message);
    res.status(500).json({ message: 'Failed to delete review' });
  }
});

// Delete Review by Review ID (Protected against IDOR)
router.delete('/reviews/:id', authenticateJWT, validateIdParam(['id']), async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const review = await dbGet('SELECT * FROM reviews WHERE id = ?', [id]);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const isPrivileged = ['librarian', 'admin'].includes(req.user.role);
    if (!isPrivileged && review.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. You can only delete your own reviews.' });
    }

    await dbRun('DELETE FROM reviews WHERE id = ?', [id]);
    await logActivity(req.user.id, 'DELETE_REVIEW', `Deleted review ID ${id}`);
    res.json({ message: 'Review deleted successfully' });
  } catch (err) {
    console.error('Review deletion error:', err.message);
    res.status(500).json({ message: 'Failed to delete review' });
  }
});

// 2. Toggle Wishlist Item (Student/Teacher only)
router.post('/wishlist/toggle', authenticateJWT, wishlistRateLimiter, async (req, res) => {
  const { bookId } = req.body;
  const userId = req.user.id;

  if (req.user.role !== 'student' && req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Only students and teachers can have wishlists' });
  }

  if (!bookId || !isValidPositiveInt(bookId, 1)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Valid Book ID is required' });
  }
  const numericBookId = parseInt(bookId, 10);

  try {
    const book = await dbGet('SELECT title FROM books WHERE id = ?', [numericBookId]);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const existing = await dbGet('SELECT id FROM wishlists WHERE user_id = ? AND book_id = ?', [userId, numericBookId]);

    if (existing) {
      // Remove from wishlist (strictly checking user_id)
      await dbRun('DELETE FROM wishlists WHERE id = ? AND user_id = ?', [existing.id, userId]);
      await logActivity(userId, 'REMOVE_WISHLIST', `Removed "${book.title}" from wishlist`);
      res.json({ message: 'Removed from wishlist', inWishlist: false });
    } else {
      // Add to wishlist
      await dbRun('INSERT INTO wishlists (user_id, book_id) VALUES (?, ?)', [userId, numericBookId]);
      await logActivity(userId, 'ADD_WISHLIST', `Added "${book.title}" to wishlist`);
      res.json({ message: 'Added to wishlist', inWishlist: true });
    }
  } catch (err) {
    console.error('Wishlist toggle error:', err.message);
    res.status(500).json({ message: 'Failed to update wishlist' });
  }
});

// 2b. Delete item from wishlist by ID or Book ID (Strict ownership check)
router.delete('/wishlist/:id', authenticateJWT, validateIdParam(['id']), async (req, res) => {
  const targetId = parseInt(req.params.id, 10);
  const userId = req.user.id;

  try {
    const result = await dbRun(
      'DELETE FROM wishlists WHERE (id = ? OR book_id = ?) AND user_id = ?',
      [targetId, targetId, userId]
    );

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Wishlist item not found or unauthorized' });
    }

    await logActivity(userId, 'REMOVE_WISHLIST', `Removed item ${targetId} from wishlist`);
    res.json({ message: 'Item removed from wishlist successfully' });
  } catch (err) {
    console.error('Wishlist delete error:', err.message);
    res.status(500).json({ message: 'Failed to remove from wishlist' });
  }
});

// 3. Get Wishlist Items (Student/Teacher only)
router.get('/wishlist', authenticateJWT, async (req, res) => {
  const userId = req.user.id;

  if (req.user.role !== 'student' && req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Only students and teachers can view wishlists' });
  }

  try {
    const items = await dbAll(`
      SELECT w.id as wishlist_id, b.*, a.name as author_name, c.name as category_name
      FROM wishlists w
      JOIN books b ON w.book_id = b.id
      LEFT JOIN authors a ON b.author_id = a.id
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE w.user_id = ?
      ORDER BY w.id DESC
    `, [userId]);

    res.json(items);
  } catch (err) {
    console.error('Fetch wishlist error:', err.message);
    res.status(500).json({ message: 'Failed to fetch wishlist' });
  }
});

export default router;
