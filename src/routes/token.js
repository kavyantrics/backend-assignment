import express from 'express';
import { body, param, validationResult } from 'express-validator';
import coingeckoService from '../services/coingecko.js';
import aiService from '../services/ai.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// POST /api/token/:id/insight
router.post(
  '/:id/insight',
  [
    param('id').notEmpty().withMessage('Token ID is required'),
    body('vs_currency').optional().isString().withMessage('vs_currency must be a string'),
    body('history_days').optional().isInt({ min: 1, max: 365 }).withMessage('history_days must be between 1 and 365')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { vs_currency = 'usd', history_days = 30 } = req.body;

      // Fetch token data from CoinGecko
      const tokenData = await coingeckoService.getTokenData(id, vs_currency, history_days);

      // Generate AI insight
      const insight = await aiService.generateInsight(tokenData);

      // Get AI provider info
      const modelInfo = aiService.getProviderInfo();

      res.json({
        source: 'coingecko',
        token: {
          id: tokenData.id,
          symbol: tokenData.symbol,
          name: tokenData.name,
          market_data: tokenData.market_data
        },
        insight,
        model: modelInfo
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

