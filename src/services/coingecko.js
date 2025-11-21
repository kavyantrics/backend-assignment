import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const COINGECKO_API_URL = process.env.COINGECKO_API_URL || 'https://api.coingecko.com/api/v3';

class CoinGeckoService {
  async getTokenData(tokenId, vsCurrency = 'usd', historyDays = 30) {
    try {
      // Fetch token metadata and market data
      const [tokenInfo, marketChart] = await Promise.all([
        this.fetchTokenInfo(tokenId),
        this.fetchMarketChart(tokenId, vsCurrency, historyDays)
      ]);

      return {
        id: tokenInfo.id,
        symbol: tokenInfo.symbol,
        name: tokenInfo.name,
        market_data: {
          current_price_usd: tokenInfo.market_data?.current_price?.[vsCurrency] || 0,
          market_cap_usd: tokenInfo.market_data?.market_cap?.[vsCurrency] || 0,
          total_volume_usd: tokenInfo.market_data?.total_volume?.[vsCurrency] || 0,
          price_change_percentage_24h: tokenInfo.market_data?.price_change_percentage_24h || 0,
          price_change_percentage_7d: tokenInfo.market_data?.price_change_percentage_7d || 0,
          price_change_percentage_30d: tokenInfo.market_data?.price_change_percentage_30d || 0,
          high_24h: tokenInfo.market_data?.high_24h?.[vsCurrency] || 0,
          low_24h: tokenInfo.market_data?.low_24h?.[vsCurrency] || 0,
          circulating_supply: tokenInfo.market_data?.circulating_supply || 0,
          total_supply: tokenInfo.market_data?.total_supply || 0
        },
        market_chart: marketChart
      };
    } catch (error) {
      if (error.response?.status === 404) {
        throw new AppError(`Token '${tokenId}' not found`, 404);
      }
      throw new AppError(`Failed to fetch token data: ${error.message}`, 500);
    }
  }

  async fetchTokenInfo(tokenId) {
    const response = await axios.get(`${COINGECKO_API_URL}/coins/${tokenId}`, {
      params: {
        localization: false,
        tickers: false,
        market_data: true,
        community_data: false,
        developer_data: false,
        sparkline: false
      },
      timeout: 10000
    });
    return response.data;
  }

  async fetchMarketChart(tokenId, vsCurrency, days) {
    try {
      const response = await axios.get(`${COINGECKO_API_URL}/coins/${tokenId}/market_chart`, {
        params: {
          vs_currency: vsCurrency,
          days: days
        },
        timeout: 10000
      });
      return response.data;
    } catch (error) {
      // Market chart is optional, return empty data if it fails
      console.warn(`Failed to fetch market chart for ${tokenId}:`, error.message);
      return { prices: [], market_caps: [], total_volumes: [] };
    }
  }
}

export default new CoinGeckoService();

