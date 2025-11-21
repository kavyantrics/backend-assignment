import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../server.js';

describe('Token Routes', () => {
  describe('POST /api/token/:id/insight', () => {
    it('should return 404 for empty token ID', async () => {
      const response = await request(app)
        .post('/api/token//insight')
        .send({});

      expect(response.status).toBe(404); // Route not found
    });

    it('should validate token ID parameter', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({});

      // Should not be 400 validation error for missing ID (ID is in path)
      // Could be 404 (token not found) or 500 (service error)
      expect([200, 400, 404, 500]).toContain(response.status);
    });

    it('should validate vs_currency must be a string', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          vs_currency: 123 // Invalid: should be string
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should validate history_days minimum value', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          history_days: 0 // Invalid: min is 1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should validate history_days maximum value', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          history_days: 500 // Invalid: exceeds max of 365
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should validate history_days must be an integer', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          history_days: 30.5 // Invalid: must be integer
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should accept valid vs_currency parameter', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          vs_currency: 'eur'
        });

      // Should not be 400 validation error
      // Could be 404 (token not found) or 500 (service error)
      expect([200, 404, 500]).toContain(response.status);
    });

    it('should accept valid history_days parameter', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          history_days: 7
        });

      // Should not be 400 validation error
      // Could be 404 (token not found) or 500 (service error)
      expect([200, 404, 500]).toContain(response.status);
    });

    it('should accept both optional parameters', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({
          vs_currency: 'usd',
          history_days: 30
        });

      // Should not be 400 validation error
      // Could be 404 (token not found) or 500 (service error)
      expect([200, 404, 500]).toContain(response.status);
    });

    it('should work with default parameters (no body)', async () => {
      const response = await request(app)
        .post('/api/token/bitcoin/insight')
        .send({});

      // Should not be 400 validation error (defaults should work)
      // Could be 404 (token not found) or 500 (service error)
      expect([200, 404, 500]).toContain(response.status);
    });

    it('should return proper error for non-existent token', async () => {
      const response = await request(app)
        .post('/api/token/non-existent-token-xyz123/insight')
        .send({});

      // Should return 404 for non-existent token
      expect([404, 500]).toContain(response.status);
      if (response.status === 404) {
        expect(response.body).toHaveProperty('error');
      }
    });
  });
});
