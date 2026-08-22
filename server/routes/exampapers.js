import express from 'express';
import { dbAll, dbGet, dbRun } from '../config/db.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/logger.js';
import { examPaperRateLimiter } from '../middleware/rateLimiter.js';
import { examPaperUpload } from '../utils/secureUpload.js';
import { validateIdParam } from '../middleware/validator.js';
import { sanitizeString, isValidPositiveInt } from '../utils/sanitizer.js';

const router = express.Router();

// GET /api/exam-papers — List all papers
router.get('/', authenticateJWT, examPaperRateLimiter, async (req, res) => {
  try {
    const papers = await dbAll('SELECT * FROM exam_papers ORDER BY created_at DESC');
    res.json(papers);
  } catch (err) {
    console.error('Exam Papers GET Error:', err.message);
    res.status(500).json({ message: 'Failed to fetch exam papers' });
  }
});

// POST /api/exam-papers — Upload new paper (librarian/admin only)
router.post('/', authenticateJWT, requireRole(['librarian', 'admin']), examPaperUpload.single('paper'), async (req, res) => {
  const title = sanitizeString(req.body.title, 200);
  const subject = sanitizeString(req.body.subject, 100);
  const branch = sanitizeString(req.body.branch, 100);
  const year = req.body.year;

  if (!title || !subject || !branch || !year) {
    return res.status(400).json({ error: 'Validation Error', message: 'Title, subject, branch, and year are required' });
  }

  if (!isValidPositiveInt(year, 2000, 2100)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Year must be a valid 4-digit year between 2000 and 2100.' });
  }

  try {
    const fileUrl = req.file
      ? `/uploads/papers/${req.file.filename}`
      : null;

    if (!fileUrl) {
      return res.status(400).json({ error: 'Validation Error', message: 'PDF document file is required' });
    }

    const yearNum = parseInt(year, 10);

    const result = await dbRun(
      'INSERT INTO exam_papers (title, subject, branch, year, file_url, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)',
      [title, subject, branch, yearNum, fileUrl, req.user.id]
    );

    await logActivity(req.user.id, 'UPLOAD_EXAM_PAPER', `Uploaded exam paper: "${title}" (${branch} - ${subject} ${yearNum})`);

    res.status(201).json({ id: result.id, message: 'Exam paper uploaded successfully' });
  } catch (err) {
    console.error('Exam Paper Upload Error:', err.message);
    res.status(500).json({ message: 'Failed to upload exam paper' });
  }
});

// DELETE /api/exam-papers/:id (librarian/admin only)
router.delete('/:id', authenticateJWT, requireRole(['librarian', 'admin']), validateIdParam(['id']), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    const paper = await dbGet('SELECT * FROM exam_papers WHERE id = ?', [id]);
    if (!paper) return res.status(404).json({ message: 'Exam paper not found' });

    await dbRun('DELETE FROM exam_papers WHERE id = ?', [id]);
    await logActivity(req.user.id, 'DELETE_EXAM_PAPER', `Deleted exam paper: "${paper.title}" (ID: ${id})`);
    res.json({ message: 'Exam paper deleted successfully' });
  } catch (err) {
    console.error('Exam Paper Delete Error:', err.message);
    res.status(500).json({ message: 'Failed to delete exam paper' });
  }
});

export default router;
