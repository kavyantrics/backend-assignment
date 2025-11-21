import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import axios from 'axios';
import aiService from '../../services/ai.js';
import { AppError } from '../../middleware/errorHandler.js';

describe('AIService', () => {
  let axiosPostSpy;

  beforeEach(() => {
    // Set the API key directly on the service instance to bypass env var issues
    aiService.openaiApiKey = 'test-key';
    aiService.provider = 'openai';
    
    // Use jest.spyOn to mock axios.post - works better with ES modules
    axiosPostSpy = jest.spyOn(axios, 'post').mockImplementation(() => 
      Promise.resolve({ 
        data: { 
          choices: [{ 
            message: { 
              content: JSON.stringify({ reasoning: 'Test', sentiment: 'Neutral' }) 
            } 
          }] 
        } 
      })
    );
  });

  beforeEach(() => {
    // Use jest.spyOn to mock axios.post - works better with ES modules
    axiosPostSpy = jest.spyOn(axios, 'post').mockImplementation(() => 
      Promise.resolve({ 
        data: { 
          choices: [{ 
            message: { 
              content: JSON.stringify({ reasoning: 'Test', sentiment: 'Neutral' }) 
            } 
          }] 
        } 
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('generateInsight', () => {
    const mockTokenData = {
      name: 'Bitcoin',
      symbol: 'btc',
      market_data: {
        current_price_usd: 50000,
        market_cap_usd: 1000000000000,
        total_volume_usd: 50000000000,
        price_change_percentage_24h: 2.5,
        price_change_percentage_7d: 5.0,
        price_change_percentage_30d: 10.0,
        high_24h: 51000,
        low_24h: 49000
      }
    };

    it('should generate insight with OpenAI', async () => {
      const mockResponse = {
        data: {
          choices: [{
            message: {
              content: JSON.stringify({
                reasoning: 'Bitcoin shows strong momentum',
                sentiment: 'Bullish'
              })
            }
          }]
        }
      };

      axiosPostSpy.mockResolvedValueOnce(mockResponse);

      const result = await aiService.generateInsight(mockTokenData);

      expect(result.reasoning).toBeDefined();
      expect(result.sentiment).toBe('Bullish');
      expect(axiosPostSpy).toHaveBeenCalled();
    });

    it('should parse AI response with markdown code blocks', async () => {
      const mockResponse = {
        data: {
          choices: [{
            message: {
              content: '```json\n{"reasoning": "Test", "sentiment": "Neutral"}\n```'
            }
          }]
        }
      };

      axiosPostSpy.mockResolvedValueOnce(mockResponse);

      const result = await aiService.generateInsight(mockTokenData);

      expect(result.reasoning).toBe('Test');
      expect(result.sentiment).toBe('Neutral');
      expect(axiosPostSpy).toHaveBeenCalled();
    });

    it('should throw error for invalid JSON response', async () => {
      const mockResponse = {
        data: {
          choices: [{
            message: {
              content: 'Invalid JSON response'
            }
          }]
        }
      };

      axiosPostSpy.mockResolvedValueOnce(mockResponse);

      await expect(aiService.generateInsight(mockTokenData)).rejects.toThrow(AppError);
      expect(axiosPostSpy).toHaveBeenCalled();
    });

    it('should default sentiment to Neutral if invalid', async () => {
      const mockResponse = {
        data: {
          choices: [{
            message: {
              content: JSON.stringify({
                reasoning: 'Test',
                sentiment: 'Invalid'
              })
            }
          }]
        }
      };

      axiosPostSpy.mockResolvedValueOnce(mockResponse);

      const result = await aiService.generateInsight(mockTokenData);

      expect(result.sentiment).toBe('Neutral');
      expect(axiosPostSpy).toHaveBeenCalled();
    });
  });
});
