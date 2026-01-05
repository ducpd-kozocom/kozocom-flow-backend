// ============================================================
// server.ts
// Description: Main Express server with all routes and middleware
// ============================================================

import express from 'express';
import cors from 'cors';
import { testConnection, initDatabase } from './config/database';
import candidatesRouter from './routes/candidates';
import reviewsRouter from './routes/reviews';
import chatRouter from './routes/chat';

// ─────────────────────────────────────────────────────────────
// SERVER CONFIGURATION
// ─────────────────────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 8000;

// ─────────────────────────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} | ${req.method} ${req.path}`);
  next();
});

// ─────────────────────────────────────────────────────────────
// API ROUTES
// ─────────────────────────────────────────────────────────────
app.use('/api/candidates', candidatesRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/chat', chatRouter);

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API info endpoint
app.get('/api', (_req, res) => {
  res.json({
    name: 'KozoFlow API',
    version: '1.0.0',
    endpoints: {
      candidates: '/api/candidates',
      reviews: '/api/reviews',
      chat: '/api/chat'
    }
  });
});

// ─────────────────────────────────────────────────────────────
// ERROR HANDLING
// ─────────────────────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

// ─────────────────────────────────────────────────────────────
// SERVER STARTUP
// ─────────────────────────────────────────────────────────────
async function startServer() {
  // Test database connection
  const dbConnected = await testConnection();
  
  if (dbConnected) {
    // Initialize database tables
    await initDatabase();
  } else {
    console.warn('⚠️ Database not connected. Server will start but database features will fail.');
  }

  app.listen(PORT, () => {
    console.log(`\n🚀 KozoFlow API Server running at http://localhost:${PORT}`);
    console.log('📚 API Documentation: http://localhost:' + PORT + '/api');
    console.log('\n');
  });
}

startServer();
