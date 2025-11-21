import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import tokenRoutes from './routes/token.js';
import hyperliquidRoutes from './routes/hyperliquid.js';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Root route - API information
app.get('/', (req, res) => {
  res.json({
    name: 'Token Insight & Analytics API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      tokenInsight: 'POST /api/token/:id/insight',
      hyperliquidValidate: 'GET /api/hyperliquid/:wallet/validate',
      hyperliquidPnL: 'GET /api/hyperliquid/:wallet/pnl?start=YYYY-MM-DD&end=YYYY-MM-DD'
    },
    examples: {
      tokenInsight: '/api/token/bitcoin/insight',
      hyperliquidPnL: '/api/hyperliquid/0x123.../pnl?start=2025-08-01&end=2025-08-03'
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/token', tokenRoutes);
app.use('/api/hyperliquid', hyperliquidRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Only start server if this file is run directly (not when imported for tests)
const isTest = process.env.NODE_ENV === 'test' || process.argv[1]?.includes('jest');
if (!isTest) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;

