import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../server.js';

describe('API Routes', () => {
  describe('GET /', () => {
    it('should return API information', async () => {
      const response = await request(app)
        .get('/');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('endpoints');
      expect(response.body).toHaveProperty('examples');
      expect(response.body.name).toBe('Token Insight & Analytics API');
      expect(response.body.version).toBe('1.0.0');
    });

    it('should include all endpoint information', async () => {
      const response = await request(app)
        .get('/');

      expect(response.status).toBe(200);
      expect(response.body.endpoints).toHaveProperty('health');
      expect(response.body.endpoints).toHaveProperty('tokenInsight');
      expect(response.body.endpoints).toHaveProperty('hyperliquidValidate');
      expect(response.body.endpoints).toHaveProperty('hyperliquidPnL');
    });

    it('should include example endpoints', async () => {
      const response = await request(app)
        .get('/');

      expect(response.status).toBe(200);
      expect(response.body.examples).toHaveProperty('tokenInsight');
      expect(response.body.examples).toHaveProperty('hyperliquidPnL');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status');
      expect(response.body.status).toBe('ok');
      expect(response.body).toHaveProperty('timestamp');
      expect(typeof response.body.timestamp).toBe('string');
    });

    it('should return a valid ISO timestamp', async () => {
      const response = await request(app)
        .get('/health');

      expect(response.status).toBe(200);
      const timestamp = new Date(response.body.timestamp);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });
  });

  describe('404 Handler', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/non-existent-route');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Route not found');
    });

    it('should return 404 for invalid API paths', async () => {
      const response = await request(app)
        .get('/api/invalid/path');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Route not found');
    });

    it('should return 404 for POST to non-existent routes', async () => {
      const response = await request(app)
        .post('/api/unknown/endpoint')
        .send({});

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Route not found');
    });

    it('should return 404 for PUT requests', async () => {
      const response = await request(app)
        .put('/api/token/test');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Route not found');
    });

    it('should return 404 for DELETE requests', async () => {
      const response = await request(app)
        .delete('/api/token/test');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Route not found');
    });
  });
});

