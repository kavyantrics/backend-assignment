import express from 'express';
import { param, query, validationResult } from 'express-validator';
import hyperliquidService from '../services/hyperliquid.js';

const router = express.Router();

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Date validation helper
const isValidDate = (dateString) => {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date) && dateString.match(/^\d{4}-\d{2}-\d{2}$/);
};

// GET /api/hyperliquid/:wallet/validate
router.get(
  '/:wallet/validate',
  [
    param('wallet').notEmpty().withMessage('Wallet address is required')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { wallet } = req.params;
      
      // Basic format validation
      const isValidFormat = /^0x[a-fA-F0-9]{40}$/.test(wallet);
      if (!isValidFormat) {
        return res.status(400).json({
          valid: false,
          error: 'Invalid wallet address format. Must be a 42-character Ethereum address starting with 0x.',
          wallet
        });
      }

      // Try to fetch user state to check if wallet has activity
      const userState = await hyperliquidService.fetchUserState(wallet);
      
      if (!userState) {
        return res.json({
          valid: false,
          wallet,
          message: 'Wallet address format is valid, but no trading activity found on HyperLiquid.',
          suggestions: [
            'Verify the wallet has been used on HyperLiquid',
            'Check if the wallet has any trades (fills)',
            'Ensure the wallet has open positions or trading history',
            'Make sure you are using the Main Wallet Address, not an API key address'
          ]
        });
      }

      const hasFills = userState.userFills && userState.userFills.length > 0;
      const hasPositions = userState.assetPositions && userState.assetPositions.length > 0;

      return res.json({
        valid: true,
        wallet,
        hasActivity: hasFills || hasPositions,
        details: {
          hasFills,
          fillCount: userState.userFills?.length || 0,
          hasPositions: hasPositions,
          positionCount: userState.assetPositions?.length || 0,
          hasMarginData: userState.marginSummary !== null
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/hyperliquid/:wallet/pnl
router.get(
  '/:wallet/pnl',
  [
    param('wallet').notEmpty().withMessage('Wallet address is required'),
    query('start')
      .notEmpty()
      .withMessage('Start date is required')
      .custom((value) => {
        if (!isValidDate(value)) {
          throw new Error('Start date must be in YYYY-MM-DD format');
        }
        return true;
      }),
    query('end')
      .notEmpty()
      .withMessage('End date is required')
      .custom((value) => {
        if (!isValidDate(value)) {
          throw new Error('End date must be in YYYY-MM-DD format');
        }
        return true;
      })
      .custom((value, { req }) => {
        const start = new Date(req.query.start);
        const end = new Date(value);
        if (end < start) {
          throw new Error('End date must be after start date');
        }
        // Limit to 90 days max
        const daysDiff = (end - start) / (1000 * 60 * 60 * 24);
        if (daysDiff > 90) {
          throw new Error('Date range cannot exceed 90 days');
        }
        return true;
      })
  ],
  validate,
  async (req, res, next) => {
    try {
      const { wallet } = req.params;
      const { start, end } = req.query;

      const result = await hyperliquidService.getWalletPnL(wallet, start, end);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

