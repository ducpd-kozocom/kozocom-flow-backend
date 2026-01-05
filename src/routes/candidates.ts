// ============================================================
// candidates.ts
// Description: API routes for candidate/talent management
// ============================================================

import { Router, Request, Response } from 'express';
import { pool } from '../config/database';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface Candidate extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  current_role: string;
  years_experience: number;
  skills: string[];
  raw_cv_text: string;
  match_score: number;
  created_at: Date;
}

// ─────────────────────────────────────────────────────────────
// ROUTER
// ─────────────────────────────────────────────────────────────
const router = Router();

/**
 * GET /api/candidates
 * Get all candidates with optional search
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, skill } = req.query;
    
    let query = 'SELECT * FROM candidates ORDER BY created_at DESC';
    const params: any[] = [];

    if (search) {
      query = `
        SELECT * FROM candidates 
        WHERE name LIKE ? OR current_role LIKE ?
        ORDER BY created_at DESC
      `;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (skill) {
      query = `
        SELECT * FROM candidates 
        WHERE JSON_CONTAINS(skills, ?)
        ORDER BY match_score DESC
      `;
      params.push(JSON.stringify(skill));
    }

    const [rows] = await pool.execute<Candidate[]>(query, params);
    
    // Parse JSON skills field
    const candidates = rows.map(row => ({
      ...row,
      skills: typeof row.skills === 'string' ? JSON.parse(row.skills) : row.skills
    }));

    res.json({ success: true, data: candidates });
  } catch (error) {
    console.error('Error fetching candidates:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch candidates' });
  }
});

/**
 * GET /api/candidates/:id
 * Get a single candidate by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.execute<Candidate[]>(
      'SELECT * FROM candidates WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }

    const candidate = {
      ...rows[0],
      skills: typeof rows[0].skills === 'string' ? JSON.parse(rows[0].skills) : rows[0].skills
    };

    res.json({ success: true, data: candidate });
  } catch (error) {
    console.error('Error fetching candidate:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch candidate' });
  }
});

/**
 * POST /api/candidates
 * Create a new candidate
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, email, current_role, years_experience, skills, raw_cv_text, match_score } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'Name is required' });
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO candidates (name, email, current_role, years_experience, skills, raw_cv_text, match_score)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, email, current_role, years_experience, JSON.stringify(skills || []), raw_cv_text, match_score || 0]
    );

    res.status(201).json({ 
      success: true, 
      data: { id: result.insertId, message: 'Candidate created successfully' }
    });
  } catch (error) {
    console.error('Error creating candidate:', error);
    res.status(500).json({ success: false, error: 'Failed to create candidate' });
  }
});

/**
 * PUT /api/candidates/:id
 * Update a candidate
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, email, current_role, years_experience, skills, match_score } = req.body;

    await pool.execute(
      `UPDATE candidates 
       SET name = ?, email = ?, current_role = ?, years_experience = ?, skills = ?, match_score = ?
       WHERE id = ?`,
      [name, email, current_role, years_experience, JSON.stringify(skills || []), match_score, id]
    );

    res.json({ success: true, message: 'Candidate updated successfully' });
  } catch (error) {
    console.error('Error updating candidate:', error);
    res.status(500).json({ success: false, error: 'Failed to update candidate' });
  }
});

/**
 * DELETE /api/candidates/:id
 * Delete a candidate
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.execute('DELETE FROM candidates WHERE id = ?', [id]);
    res.json({ success: true, message: 'Candidate deleted successfully' });
  } catch (error) {
    console.error('Error deleting candidate:', error);
    res.status(500).json({ success: false, error: 'Failed to delete candidate' });
  }
});

/**
 * GET /api/candidates/stats/overview
 * Get candidate statistics for dashboard
 */
router.get('/stats/overview', async (_req: Request, res: Response) => {
  try {
    const [totalResult] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) as total FROM candidates'
    );
    
    const [weekResult] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) as newThisWeek FROM candidates WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)'
    );

    const [avgScoreResult] = await pool.execute<RowDataPacket[]>(
      'SELECT AVG(match_score) as avgScore FROM candidates WHERE match_score > 0'
    );

    res.json({
      success: true,
      data: {
        total: totalResult[0]?.total || 0,
        newThisWeek: weekResult[0]?.newThisWeek || 0,
        avgMatchScore: Math.round(avgScoreResult[0]?.avgScore || 0)
      }
    });
  } catch (error) {
    console.error('Error fetching candidate stats:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

export default router;
