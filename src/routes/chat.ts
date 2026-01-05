// ============================================================
// chat.ts
// Description: API routes for Smart Integrator chatbot
// ============================================================

import { Router, Request, Response } from 'express';
import { pool } from '../config/database';
import { RowDataPacket } from 'mysql2';

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

// ─────────────────────────────────────────────────────────────
// ROUTER
// ─────────────────────────────────────────────────────────────
const router = Router();

/**
 * Generates context from database for RAG
 */
async function generateContext(query: string): Promise<string> {
  const lowerQuery = query.toLowerCase();
  let context = '';

  try {
    // If asking about candidates/developers
    if (lowerQuery.includes('candidate') || lowerQuery.includes('developer') || lowerQuery.includes('find') || lowerQuery.includes('who')) {
      const [candidates] = await pool.execute<RowDataPacket[]>(
        'SELECT name, current_role, years_experience, skills, match_score FROM candidates ORDER BY match_score DESC LIMIT 10'
      );
      if (candidates.length > 0) {
        context += 'CANDIDATES DATA:\n' + JSON.stringify(candidates, null, 2) + '\n\n';
      }
    }

    // If asking about errors/reviews/code
    if (lowerQuery.includes('error') || lowerQuery.includes('review') || lowerQuery.includes('bug') || lowerQuery.includes('security')) {
      const [reviews] = await pool.execute<RowDataPacket[]>(
        'SELECT developer_name, total_errors, error_types, review_date FROM code_reviews ORDER BY review_date DESC LIMIT 20'
      );
      if (reviews.length > 0) {
        context += 'CODE REVIEW DATA:\n' + JSON.stringify(reviews, null, 2) + '\n\n';
      }

      // Get error statistics
      const [stats] = await pool.execute<RowDataPacket[]>(`
        SELECT 
          developer_name,
          SUM(total_errors) as total_errors,
          SUM(JSON_EXTRACT(error_types, '$.security')) as security_errors
        FROM code_reviews 
        WHERE review_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        GROUP BY developer_name
        ORDER BY total_errors DESC
      `);
      if (stats.length > 0) {
        context += 'WEEKLY ERROR STATS:\n' + JSON.stringify(stats, null, 2) + '\n\n';
      }
    }
  } catch (error) {
    console.error('Error generating context:', error);
  }

  return context;
}

/**
 * Calls Ollama API for chat completion
 */
async function callOllama(messages: { role: string; content: string }[]): Promise<string> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages,
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = await response.json();
    return data.message?.content || 'I apologize, but I could not generate a response.';
  } catch (error) {
    console.error('Ollama API error:', error);
    // Fallback response if Ollama is not available
    return generateFallbackResponse(messages[messages.length - 1]?.content || '');
  }
}

/**
 * Generates fallback response when Ollama is not available
 */
function generateFallbackResponse(query: string): string {
  const lowerQuery = query.toLowerCase();

  if (lowerQuery.includes('security') && lowerQuery.includes('error')) {
    return '📊 **Security Error Analysis**\n\nI can analyze security errors from your code reviews. Currently checking the database for recent security issues.\n\nTo get detailed analytics, make sure:\n1. Code review data is being ingested\n2. Ollama is running for AI-powered insights\n\nWould you like me to show the raw statistics instead?';
  }

  if (lowerQuery.includes('candidate') || lowerQuery.includes('find')) {
    return '👥 **Candidate Search**\n\nI can help you find candidates based on skills, experience, or role. Currently searching the database.\n\nFor AI-powered matching, ensure Ollama is running with llama3.2 model.';
  }

  if (lowerQuery.includes('error') || lowerQuery.includes('bug')) {
    return '🐛 **Error Analysis**\n\nI can analyze error trends from your code reviews. The system tracks:\n- Syntax errors\n- Logic errors\n- Security vulnerabilities\n\nCheck the Code Reviews page for visual analytics.';
  }

  return "👋 **Hello! I'm the Smart Integrator.**\n\nI can help you with:\n• Finding candidates by skills\n• Analyzing code review trends\n• Identifying top error types\n\nNote: For full AI capabilities, please ensure Ollama is running locally.";
}

/**
 * POST /api/chat/query
 * Main chat endpoint
 */
router.post('/query', async (req: Request, res: Response) => {
  try {
    const { message, sessionId } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    // Generate context from database
    const context = await generateContext(message);

    // Build messages for Ollama
    const systemPrompt = `You are the Smart Integrator, an AI assistant for KozoFlow - a workforce and code quality platform.
You have access to the following data context:

${context || 'No specific data available for this query.'}

Based on this context, answer the user's question. Be concise and helpful.
Format your responses with markdown (bold, lists, etc.) for better readability.
If you don't have enough data, suggest what the user could do.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message }
    ];

    // Get response from Ollama
    const response = await callOllama(messages);

    // Save to chat history (optional)
    if (sessionId) {
      await pool.execute(
        'INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)',
        [sessionId, 'user', message]
      );
      await pool.execute(
        'INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)',
        [sessionId, 'assistant', response]
      );
    }

    res.json({
      success: true,
      data: {
        message: response,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Chat query error:', error);
    res.status(500).json({ success: false, error: 'Failed to process query' });
  }
});

/**
 * GET /api/chat/history
 * Get chat history for a session
 */
router.get('/history', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.query;

    if (!sessionId) {
      return res.json({ success: true, data: [] });
    }

    const [messages] = await pool.execute<RowDataPacket[]>(
      'SELECT role, content, created_at FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC',
      [sessionId]
    );

    res.json({ success: true, data: messages });
  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch history' });
  }
});

export default router;
