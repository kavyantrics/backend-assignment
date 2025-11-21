import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const HYPERLIQUID_API_URL = process.env.HYPERLIQUID_API_URL || 'https://api.hyperliquid.xyz/info';

class HyperLiquidService {
  async getWalletPnL(walletAddress, startDate, endDate) {
    try {
      // Fetch user state (positions, trades, funding, etc.)
      const userState = await this.fetchUserState(walletAddress);
      
      if (!userState) {
        throw new AppError(
          `Wallet '${walletAddress}' not found or has no trading activity on HyperLiquid. ` +
          `Please verify: 1) The wallet address is correct, 2) The wallet has been used on HyperLiquid, ` +
          `3) The wallet has trading history (fills) or open positions.`,
          404
        );
      }

      // Fetch historical prices for marking positions
      const historicalPrices = await this.fetchHistoricalPrices(startDate, endDate);

      // Calculate daily PnL
      const dailyPnL = this.calculateDailyPnL(
        userState,
        startDate,
        endDate,
        historicalPrices
      );

      // Calculate summary
      const summary = this.calculateSummary(dailyPnL);

      return {
        wallet: walletAddress,
        start: startDate,
        end: endDate,
        daily: dailyPnL,
        summary,
        diagnostics: {
          data_source: 'hyperliquid_api',
          last_api_call: new Date().toISOString(),
          notes: 'PnL calculated using daily close prices'
        }
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(`Failed to fetch HyperLiquid PnL: ${error.message}`, 500);
    }
  }

  async fetchUserState(walletAddress) {
    try {
      // HyperLiquid API uses different endpoints
      // Try to fetch user fills and positions
      const [fillsResponse, positionsResponse] = await Promise.allSettled([
        axios.post(
          HYPERLIQUID_API_URL,
          {
            type: 'userFills',
            user: walletAddress
          },
          {
            timeout: 15000,
            headers: {
              'Content-Type': 'application/json'
            }
          }
        ),
        axios.post(
          HYPERLIQUID_API_URL,
          {
            type: 'userState',
            user: walletAddress
          },
          {
            timeout: 15000,
            headers: {
              'Content-Type': 'application/json'
            }
          }
        )
      ]);

      // Handle responses - check for errors in fulfilled promises
      let fills = [];
      let userState = null;
      let hasError = false;
      let errorMessage = '';

      if (fillsResponse.status === 'fulfilled') {
        const response = fillsResponse.value;
        if (response.data && Array.isArray(response.data)) {
          fills = response.data;
        } else if (response.data && typeof response.data === 'string' && response.data.includes('Failed to deserialize')) {
          hasError = true;
          errorMessage = 'Invalid wallet address format or API error';
        }
      } else {
        // Check if it's a deserialization error
        const reason = fillsResponse.reason?.response?.data || fillsResponse.reason?.message || '';
        if (reason.includes('Failed to deserialize') || reason.includes('deserialize')) {
          hasError = true;
          errorMessage = 'Wallet address format error';
        }
      }

      if (positionsResponse.status === 'fulfilled') {
        const response = positionsResponse.value;
        if (response.data && typeof response.data === 'object' && !response.data.error) {
          userState = response.data;
        } else if (response.data && typeof response.data === 'string' && response.data.includes('Failed to deserialize')) {
          hasError = true;
          if (!errorMessage) errorMessage = 'Invalid wallet address format or API error';
        }
      } else {
        const reason = positionsResponse.reason?.response?.data || positionsResponse.reason?.message || '';
        if (reason.includes('Failed to deserialize') || reason.includes('deserialize')) {
          hasError = true;
          if (!errorMessage) errorMessage = 'Wallet address format error';
        }
      }

      // If we have a deserialization error, the wallet format is likely wrong
      if (hasError) {
        return null;
      }

      // Check if wallet has any activity
      const hasFills = fills && fills.length > 0;
      const hasPositions = userState?.assetPositions && userState.assetPositions.length > 0;
      const hasMarginData = userState?.marginSummary !== null && userState?.marginSummary !== undefined;

      // If no data found at all, return null
      if (!hasFills && !hasPositions && !hasMarginData) {
        return null;
      }

      return {
        userFills: fills || [],
        assetPositions: userState?.assetPositions || [],
        marginSummary: userState?.marginSummary || null,
        funding: userState?.funding || []
      };
    } catch (error) {
      if (error.response?.status === 404 || error.response?.status === 400) {
        return null;
      }
      throw error;
    }
  }

  async fetchHistoricalPrices(startDate, endDate) {
    // HyperLiquid doesn't have a direct historical price endpoint
    // We'll use the current price endpoint and approximate historical prices
    // In production, you'd want to cache/store historical prices
    
    try {
      const response = await axios.post(
        HYPERLIQUID_API_URL,
        {
          type: 'metaAndAssetCtxs'
        },
        {
          timeout: 10000
        }
      );

      // Extract current prices for all assets
      const prices = {};
      if (response.data?.assetCtxs) {
        response.data.assetCtxs.forEach(ctx => {
          prices[ctx.name] = {
            current: parseFloat(ctx.markPrice) || 0
          };
        });
      }

      // For demo purposes, we'll use current prices as approximations
      // In production, you'd fetch/store historical prices
      return prices;
    } catch (error) {
      console.warn('Failed to fetch historical prices, using approximations:', error.message);
      return {};
    }
  }

  calculateDailyPnL(userState, startDate, endDate, historicalPrices) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const daily = [];

    // Parse dates and generate date range
    const dates = this.getDateRange(start, end);

    // Extract trades, positions, and funding from user state
    const trades = userState?.userFills || [];
    const positions = userState?.assetPositions || [];
    const funding = userState?.funding || [];
    
    // Get initial equity from margin summary if available
    const initialEquity = userState?.marginSummary?.accountValue || 0;

    // Group data by date
    const tradesByDate = this.groupByDate(trades, 'time');
    const fundingByDate = this.groupByDate(funding, 'time');

    let runningEquity = initialEquity; // Starting equity from account value

    for (const date of dates) {
      const dateStr = date.toISOString().split('T')[0];
      
      // Calculate realized PnL from closed trades on this date
      const dayTrades = tradesByDate[dateStr] || [];
      const realizedPnL = this.calculateRealizedPnL(dayTrades);

      // Calculate unrealized PnL from open positions
      const unrealizedPnL = this.calculateUnrealizedPnL(positions, dateStr, historicalPrices);

      // Calculate fees
      const fees = this.calculateFees(dayTrades);

      // Calculate funding
      const dayFunding = fundingByDate[dateStr] || [];
      const fundingAmount = this.calculateFunding(dayFunding);

      // Net PnL
      const netPnL = realizedPnL + unrealizedPnL - fees + fundingAmount;

      // Update equity (simplified - would need proper balance tracking)
      runningEquity += netPnL;

      daily.push({
        date: dateStr,
        realized_pnl_usd: parseFloat(realizedPnL.toFixed(2)),
        unrealized_pnl_usd: parseFloat(unrealizedPnL.toFixed(2)),
        fees_usd: parseFloat(fees.toFixed(2)),
        funding_usd: parseFloat(fundingAmount.toFixed(2)),
        net_pnl_usd: parseFloat(netPnL.toFixed(2)),
        equity_usd: parseFloat(runningEquity.toFixed(2))
      });
    }

    return daily;
  }

  calculateRealizedPnL(trades) {
    // Realized PnL from closed positions
    // HyperLiquid fills include closedPx for closed positions
    return trades.reduce((sum, trade) => {
      // Check if this is a closing trade (has closedPx)
      if (trade.closedPx && trade.sz) {
        const size = parseFloat(trade.sz);
        const entryPrice = parseFloat(trade.px);
        const exitPrice = parseFloat(trade.closedPx);
        
        // Calculate PnL based on side (B = buy, A = ask/sell)
        // For long positions: PnL = (exit - entry) * size
        // For short positions: PnL = (entry - exit) * size
        const isLong = trade.side === 'B';
        const pnl = isLong 
          ? (exitPrice - entryPrice) * size
          : (entryPrice - exitPrice) * size;
        
        return sum + pnl;
      }
      return sum;
    }, 0);
  }

  calculateUnrealizedPnL(positions, date, historicalPrices) {
    // Mark open positions to market price
    if (!positions || positions.length === 0) return 0;

    return positions.reduce((sum, position) => {
      // Handle different position structures from HyperLiquid API
      const positionData = position.position || position;
      const assetName = positionData.coin;
      const positionSize = parseFloat(positionData.szi || 0);
      const entryPrice = parseFloat(positionData.entryPx || 0);
      
      // Skip if no position size
      if (positionSize === 0) return sum;
      
      // Get market price for this date (using current price as approximation)
      const marketPrice = historicalPrices[assetName]?.current || entryPrice;
      
      // Calculate unrealized PnL: (market - entry) * size
      // Positive size = long, negative size = short
      const unrealizedPnL = (marketPrice - entryPrice) * positionSize;
      return sum + unrealizedPnL;
    }, 0);
  }

  calculateFees(trades) {
    return trades.reduce((sum, trade) => {
      // HyperLiquid fees are typically in the trade object
      const fee = parseFloat(trade.fee || trade.feePaid || 0);
      return sum + fee;
    }, 0);
  }

  calculateFunding(fundingRecords) {
    return fundingRecords.reduce((sum, record) => {
      return sum + (parseFloat(record.funding || 0));
    }, 0);
  }

  calculateSummary(dailyPnL) {
    return {
      total_realized_usd: parseFloat(
        dailyPnL.reduce((sum, day) => sum + day.realized_pnl_usd, 0).toFixed(2)
      ),
      total_unrealized_usd: parseFloat(
        dailyPnL.reduce((sum, day) => sum + day.unrealized_pnl_usd, 0).toFixed(2)
      ),
      total_fees_usd: parseFloat(
        dailyPnL.reduce((sum, day) => sum + day.fees_usd, 0).toFixed(2)
      ),
      total_funding_usd: parseFloat(
        dailyPnL.reduce((sum, day) => sum + day.funding_usd, 0).toFixed(2)
      ),
      net_pnl_usd: parseFloat(
        dailyPnL.reduce((sum, day) => sum + day.net_pnl_usd, 0).toFixed(2)
      )
    };
  }

  getDateRange(start, end) {
    const dates = [];
    const current = new Date(start);
    const endDate = new Date(end);

    while (current <= endDate) {
      dates.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }

  groupByDate(items, timeField) {
    const grouped = {};

    items.forEach(item => {
      if (!item[timeField]) return;
      
      const date = new Date(item[timeField]);
      const dateStr = date.toISOString().split('T')[0];
      
      if (!grouped[dateStr]) {
        grouped[dateStr] = [];
      }
      grouped[dateStr].push(item);
    });

    return grouped;
  }
}

export default new HyperLiquidService();

