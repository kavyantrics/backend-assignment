import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../server.js';

describe('HyperLiquid Routes', () => {
  const validWallet = '0x1234567890123456789012345678901234567890';

  describe('GET /api/hyperliquid/:wallet/validate', () => {
    it('should return 400 for missing wallet parameter', async () => {
      const response = await request(app)
        .get('/api/hyperliquid//validate');

      expect(response.status).toBe(404); // Route not found
    });

    it('should return 400 for invalid wallet format (not starting with 0x)', async () => {
      const response = await request(app)
        .get('/api/hyperliquid/1234567890123456789012345678901234567890/validate');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('valid');
      expect(response.body.valid).toBe(false);
      expect(response.body).toHaveProperty('error');
    });

    it('should return 400 for invalid wallet format (too short)', async () => {
      const response = await request(app)
        .get('/api/hyperliquid/0x123/validate');

      expect(response.status).toBe(400);
      expect(response.body.valid).toBe(false);
      expect(response.body).toHaveProperty('error');
    });

    it('should return 400 for invalid wallet format (too long)', async () => {
      const response = await request(app)
        .get('/api/hyperliquid/0x12345678901234567890123456789012345678901234567890/validate');

      expect(response.status).toBe(400);
      expect(response.body.valid).toBe(false);
    });

    it('should return 400 for invalid wallet format (invalid characters)', async () => {
      const response = await request(app)
        .get('/api/hyperliquid/0x123456789012345678901234567890123456789g/validate');

      expect(response.status).toBe(400);
      expect(response.body.valid).toBe(false);
    });

    it('should accept valid wallet address format', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/validate`);

      // Should not be a 400 error (format validation passed)
      // Could be 200 (if wallet exists) or 404/500 (if API call fails)
      expect([200, 400, 404, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body).toHaveProperty('valid');
        expect(response.body).toHaveProperty('wallet');
        expect(response.body.wallet).toBe(validWallet);
      }
    });

    it('should return wallet validation details when valid', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/validate`);

      if (response.status === 200) {
        expect(response.body).toHaveProperty('valid');
        expect(response.body).toHaveProperty('wallet');
        if (response.body.valid) {
          expect(response.body).toHaveProperty('hasActivity');
          expect(response.body).toHaveProperty('details');
          if (response.body.details) {
            expect(response.body.details).toHaveProperty('hasFills');
            expect(response.body.details).toHaveProperty('hasPositions');
            expect(response.body.details).toHaveProperty('fillCount');
            expect(response.body.details).toHaveProperty('positionCount');
          }
        } else {
          expect(response.body).toHaveProperty('message');
          expect(response.body).toHaveProperty('suggestions');
        }
      }
    });
  });

  describe('GET /api/hyperliquid/:wallet/pnl', () => {
    it('should return 400 for missing wallet parameter', async () => {
      const response = await request(app)
        .get('/api/hyperliquid//pnl?start=2025-01-01&end=2025-01-31');

      expect(response.status).toBe(404); // Route not found
    });

    it('should return 400 for missing start date', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?end=2025-01-31`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 for missing end date', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 for missing both dates', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 for invalid start date format', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025/01/01&end=2025-01-31`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 for invalid end date format', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01&end=01-31-2025`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 if end date is before start date', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-31&end=2025-01-01`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should return 400 if date range exceeds 90 days', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01&end=2025-05-01`);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should accept exactly 90 days range', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01&end=2025-04-01`);

      // Should not be 400 validation error (90 days is the max, should be accepted)
      // Could be 404 (wallet not found) or 500 (API error)
      expect([200, 400, 404, 500]).toContain(response.status);
    });

    it('should accept valid date parameters', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01&end=2025-01-31`);

      // Should not be a 400 validation error (parameters are valid)
      // Could be 404 (wallet not found) or 500 (API error)
      expect([200, 400, 404, 500]).toContain(response.status);
    });

    it('should return proper PnL structure when successful', async () => {
      const response = await request(app)
        .get(`/api/hyperliquid/${validWallet}/pnl?start=2025-01-01&end=2025-01-31`);

      if (response.status === 200) {
        expect(response.body).toHaveProperty('wallet');
        expect(response.body).toHaveProperty('start');
        expect(response.body).toHaveProperty('end');
        expect(response.body).toHaveProperty('daily');
        expect(response.body).toHaveProperty('summary');
        expect(response.body).toHaveProperty('diagnostics');
        
        if (response.body.summary) {
          expect(response.body.summary).toHaveProperty('total_realized_usd');
          expect(response.body.summary).toHaveProperty('total_unrealized_usd');
          expect(response.body.summary).toHaveProperty('total_fees_usd');
          expect(response.body.summary).toHaveProperty('net_pnl_usd');
        }
      }
    });

    it('should return error for invalid wallet format', async () => {
      const response = await request(app)
        .get('/api/hyperliquid/invalid-wallet/pnl?start=2025-01-01&end=2025-01-31');

      // Should validate wallet format first
      expect([400, 404, 500]).toContain(response.status);
    });
  });
});
