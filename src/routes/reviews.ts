// ============================================================
// reviews.ts
// Description: API routes for code review analytics
// ============================================================

import { Router, Request, Response } from 'express';
import { pool } from '../config/database';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface CodeReview extends RowDataPacket {
  id: number;
  developer_name: string;
  pr_link: string;
  review_date: Date;
  total_errors: number;
  error_types: { syntax: number; logic: number; security: number };
  reviewer_comments: string;
  created_at: Date;
}

// ─────────────────────────────────────────────────────────────
// ROUTER
// ─────────────────────────────────────────────────────────────
const router = Router();

/**
 * GET /api/reviews
 * Get all code reviews with optional filtering
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { developer, period } = req.query;
    
    let query = 'SELECT * FROM code_reviews ORDER BY review_date DESC, created_at DESC LIMIT 100';
    const params: any[] = [];

    if (developer) {
      query = `
        SELECT * FROM code_reviews 
        WHERE developer_name LIKE ?
        ORDER BY review_date DESC 
        LIMIT 100
      `;
      params.push(`%${developer}%`);
    }

    if (period === 'week') {
      query = `
        SELECT * FROM code_reviews 
        WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        ORDER BY review_date DESC
      `;
    } else if (period === 'month') {
      query = `
        SELECT * FROM code_reviews 
        WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        ORDER BY review_date DESC
      `;
    }

    const [rows] = await pool.execute<CodeReview[]>(query, params);
    
    // Parse JSON error_types field
    const reviews = rows.map(row => ({
      ...row,
      error_types: typeof row.error_types === 'string' ? JSON.parse(row.error_types) : row.error_types
    }));

    res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch reviews' });
  }
});

/**
 * POST /api/reviews/ingest
 * Ingest code review data (from webhook or manual upload)
 */
router.post('/ingest', async (req: Request, res: Response) => {
  try {
    const { developer_name, pr_link, review_date, total_errors, error_types, reviewer_comments } = req.body;

    if (!developer_name) {
      return res.status(400).json({ success: false, error: 'Developer name is required' });
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO code_reviews (developer_name, pr_link, review_date, total_errors, error_types, reviewer_comments)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        developer_name, 
        pr_link, 
        review_date || new Date(), 
        total_errors || 0, 
        JSON.stringify(error_types || { syntax: 0, logic: 0, security: 0 }), 
        reviewer_comments
      ]
    );

    res.status(201).json({ 
      success: true, 
      data: { id: result.insertId, message: 'Review ingested successfully' }
    });
  } catch (error) {
    console.error('Error ingesting review:', error);
    res.status(500).json({ success: false, error: 'Failed to ingest review' });
  }
});

/**
 * GET /api/reviews/stats
 * Get aggregated statistics for dashboards
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const { period } = req.query;
    let dateFilter = '';
    
    if (period === 'week') {
      dateFilter = 'WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)';
    } else if (period === 'month') {
      dateFilter = 'WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)';
    }

    // Total reviews and errors
    const [totals] = await pool.execute<RowDataPacket[]>(`
      SELECT 
        COUNT(*) as totalReviews,
        COALESCE(SUM(total_errors), 0) as totalErrors,
        COALESCE(AVG(total_errors), 0) as avgErrorsPerReview
      FROM code_reviews ${dateFilter}
    `);

    // Top errors by developer
    const [developerStats] = await pool.execute<RowDataPacket[]>(`
      SELECT 
        developer_name,
        SUM(total_errors) as errors
      FROM code_reviews ${dateFilter}
      GROUP BY developer_name
      ORDER BY errors DESC
      LIMIT 5
    `);

    // Error type breakdown
    const [errorTypes] = await pool.execute<RowDataPacket[]>(`
      SELECT 
        COALESCE(SUM(JSON_EXTRACT(error_types, '$.syntax')), 0) as syntax,
        COALESCE(SUM(JSON_EXTRACT(error_types, '$.logic')), 0) as logic,
        COALESCE(SUM(JSON_EXTRACT(error_types, '$.security')), 0) as security
      FROM code_reviews ${dateFilter}
    `);

    // Weekly trend (last 4 weeks)
    const [weeklyTrend] = await pool.execute<RowDataPacket[]>(`
      SELECT 
        WEEK(review_date) as week,
        SUM(total_errors) as errors
      FROM code_reviews
      WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 28 DAY)
      GROUP BY WEEK(review_date)
      ORDER BY week
    `);

    // Security issues count
    const [securityIssues] = await pool.execute<RowDataPacket[]>(`
      SELECT COALESCE(SUM(JSON_EXTRACT(error_types, '$.security')), 0) as count
      FROM code_reviews ${dateFilter}
    `);

    res.json({
      success: true,
      data: {
        totalReviews: totals[0]?.totalReviews || 0,
        totalErrors: totals[0]?.totalErrors || 0,
        avgErrorsPerReview: Math.round((totals[0]?.avgErrorsPerReview || 0) * 10) / 10,
        securityIssues: securityIssues[0]?.count || 0,
        developerStats: developerStats.map((d, i) => ({
          name: d.developer_name,
          errors: d.errors,
          color: ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4'][i] || '#6366f1'
        })),
        errorTypes: {
          syntax: parseInt(errorTypes[0]?.syntax) || 0,
          logic: parseInt(errorTypes[0]?.logic) || 0,
          security: parseInt(errorTypes[0]?.security) || 0
        },
        weeklyTrend: weeklyTrend.map((w, i) => ({
          week: `Week ${i + 1}`,
          errors: w.errors || 0
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching review stats:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

export default router;
