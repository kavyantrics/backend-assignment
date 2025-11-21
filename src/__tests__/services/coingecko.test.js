import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import axios from 'axios';
import coingeckoService from '../../services/coingecko.js';
import { AppError } from '../../middleware/errorHandler.js';

describe('CoinGeckoService', () => {
  let axiosGetSpy;

  beforeEach(() => {
    // Use jest.spyOn to mock axios.get - works better with ES modules
    axiosGetSpy = jest.spyOn(axios, 'get').mockImplementation(() => Promise.resolve({ data: {} }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getTokenData', () => {
    it('should fetch and format token data correctly', async () => {
      const mockTokenInfo = {
        id: 'bitcoin',
        symbol: 'btc',
        name: 'Bitcoin',
        market_data: {
          current_price: { usd: 50000 },
          market_cap: { usd: 1000000000000 },
          total_volume: { usd: 50000000000 },
          price_change_percentage_24h: 2.5,
          price_change_percentage_7d: 5.0,
          price_change_percentage_30d: 10.0,
          high_24h: { usd: 51000 },
          low_24h: { usd: 49000 },
          circulating_supply: 20000000,
          total_supply: 21000000
        }
      };

      const mockMarketChart = {
        prices: [[1000, 50000]],
        market_caps: [[1000, 1000000000000]],
        total_volumes: [[1000, 50000000000]]
      };

      // Mock the two axios calls: fetchTokenInfo and fetchMarketChart
      axiosGetSpy
        .mockResolvedValueOnce({ data: mockTokenInfo })
        .mockResolvedValueOnce({ data: mockMarketChart });

      const result = await coingeckoService.getTokenData('bitcoin', 'usd', 30);

      expect(result.id).toBe('bitcoin');
      expect(result.symbol).toBe('btc');
      expect(result.name).toBe('Bitcoin');
      expect(result.market_data.current_price_usd).toBe(50000);
      expect(result.market_data.market_cap_usd).toBe(1000000000000);
      expect(axiosGetSpy).toHaveBeenCalledTimes(2);
    });

    it('should throw AppError for non-existent token', async () => {
      const error = {
        response: { status: 404 }
      };
      axiosGetSpy.mockRejectedValueOnce(error);

      await expect(coingeckoService.getTokenData('invalid-token')).rejects.toThrow(AppError);
      expect(axiosGetSpy).toHaveBeenCalled();
    });
  });
});
