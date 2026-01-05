// ============================================================
// ai.service.ts
// Description: Service for calling KozoFlow AI endpoints
// ============================================================

// ─────────────────────────────────────────────────────────────
// CONFIGURATION
// ─────────────────────────────────────────────────────────────

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:6000';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

export interface CVAnalyzeResult {
  name: string;
  email: string | null;
  skills: string[];
  years_experience: number | null;
  current_role: string | null;
  error?: string;
}

export interface CVEmbedResult {
  success: boolean;
  vector_id: string;
}

export interface ChatQueryResult {
  answer: string;
  sources: string[];
  error?: string;
}

interface HealthCheckResponse {
  status: string;
}

// ─────────────────────────────────────────────────────────────
// API FUNCTIONS
// ─────────────────────────────────────────────────────────────

/**
 * Analyze CV text and extract structured data.
 */
export async function analyzeCv(rawText: string): Promise<CVAnalyzeResult> {
  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/cv/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw_text: rawText })
    });
    
    if (!response.ok) {
      throw new Error(`AI service error: ${response.status}`);
    }
    
    return await response.json() as CVAnalyzeResult;
  } catch (error) {
    console.error('CV analysis error:', error);
    throw error;
  }
}

/**
 * Create and store embedding for a candidate.
 */
export async function embedCandidate(
  candidateId: string, 
  text: string,
  metadata?: Record<string, unknown>
): Promise<CVEmbedResult> {
  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/cv/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        candidate_id: candidateId, 
        text,
        metadata 
      })
    });
    
    if (!response.ok) {
      throw new Error(`AI service error: ${response.status}`);
    }
    
    return await response.json() as CVEmbedResult;
  } catch (error) {
    console.error('CV embedding error:', error);
    throw error;
  }
}

/**
 * Send a chat query to the Smart Integrator.
 */
export async function chatQuery(
  message: string, 
  conversationHistory: unknown[] = []
): Promise<ChatQueryResult> {
  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/chat/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        message, 
        conversation_history: conversationHistory 
      })
    });
    
    if (!response.ok) {
      throw new Error(`AI service error: ${response.status}`);
    }
    
    return await response.json() as ChatQueryResult;
  } catch (error) {
    console.error('Chat query error:', error);
    throw error;
  }
}

/**
 * Check if AI service is healthy.
 */
export async function checkAIHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${AI_SERVICE_URL}/health`);
    const data = await response.json() as HealthCheckResponse;
    return data.status === 'ok';
  } catch {
    return false;
  }
}
