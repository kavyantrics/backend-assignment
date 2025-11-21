# Backend Assignment - Token Insight & Analytics API

A Node.js/Express backend service that provides token insights using CoinGecko data and AI analysis, plus HyperLiquid wallet PnL tracking.

## Features

- **Token Insight API**: Fetches cryptocurrency data from CoinGecko and generates AI-powered insights
- **HyperLiquid PnL API**: Calculates daily profit/loss for HyperLiquid wallets
- Docker support for easy deployment
- Comprehensive error handling and validation
- Unit tests included

## Tech Stack

- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **AI Providers**: OpenAI, Hugging Face (configurable)
- **APIs**: CoinGecko (free, no key required), HyperLiquid

## Prerequisites

- Node.js 20+ or Docker
- OpenAI API key (or Hugging Face API key) for AI insights

## Setup Instructions

### Option 1: Docker (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd backend-assignment
   ```

2. **Create `.env` file**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` and add your API keys:
   ```env
   AI_PROVIDER=openai
   OPENAI_API_KEY=your_openai_api_key_here
   AI_MODEL=gpt-4o-mini
   PORT=3000
   ```

3. **Build and run with Docker Compose**
   ```bash
   docker-compose up --build
   ```

   The API will be available at `http://localhost:3000`

### Option 2: Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create `.env` file**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your configuration (add your API keys).

3. **Run the server**
   ```bash
   npm start
   # or for development with auto-reload
   npm run dev
   ```

4. **Run tests**
   ```bash
   npm test
   ```

## API Endpoints

### 1. Token Insight API

**POST** `/api/token/:id/insight`

Fetches token data from CoinGecko and generates AI-powered insights.

**Path Parameters:**
- `id` (string, required): CoinGecko token ID (e.g., `bitcoin`, `chainlink`, `ethereum`)

**Request Body (optional):**
```json
{
  "vs_currency": "usd",
  "history_days": 30
}
```

**Response:**
```json
{
  "source": "coingecko",
  "token": {
    "id": "chainlink",
    "symbol": "link",
    "name": "Chainlink",
    "market_data": {
      "current_price_usd": 7.23,
      "market_cap_usd": 3500000000,
      "total_volume_usd": 120000000,
      "price_change_percentage_24h": -1.2
    }
  },
  "insight": {
    "reasoning": "Generic market comment",
    "sentiment": "Neutral"
  },
  "model": {
    "provider": "openai",
    "model": "gpt-4o-mini"
  }
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/token/bitcoin/insight \
  -H "Content-Type: application/json" \
  -d '{"vs_currency": "usd", "history_days": 30}'
```

### 2. HyperLiquid Wallet APIs

#### Validate Wallet

**GET** `/api/hyperliquid/:wallet/validate`

Validates a wallet address and checks if it has activity on HyperLiquid.

**Example:**
```bash
curl http://localhost:3000/api/hyperliquid/0x123.../validate
```

**Response:**
```json
{
  "valid": true,
  "wallet": "0x123...",
  "hasActivity": true,
  "details": {
    "hasFills": true,
    "fillCount": 10,
    "hasPositions": false,
    "positionCount": 0,
    "hasMarginData": true
  }
}
```

#### Get Wallet PnL

**GET** `/api/hyperliquid/:wallet/pnl?start=YYYY-MM-DD&end=YYYY-MM-DD`

Calculates daily profit/loss for a HyperLiquid wallet.

**Path Parameters:**
- `wallet` (string, required): HyperLiquid wallet address (Ethereum address starting with `0x`)

  > **How to get your wallet address?** See [HYPERLIQUID_WALLET_GUIDE.md](./HYPERLIQUID_WALLET_GUIDE.md) for detailed instructions.

**Query Parameters:**
- `start` (string, required): Start date in YYYY-MM-DD format
- `end` (string, required): End date in YYYY-MM-DD format (max 90 days from start)

**Response:**
```json
{
  "wallet": "0xabc123...",
  "start": "2025-08-01",
  "end": "2025-08-03",
  "daily": [
    {
      "date": "2025-08-01",
      "realized_pnl_usd": 120.5,
      "unrealized_pnl_usd": -15.3,
      "fees_usd": 2.1,
      "funding_usd": -0.5,
      "net_pnl_usd": 102.6,
      "equity_usd": 10102.6
    }
  ],
  "summary": {
    "total_realized_usd": 120.5,
    "total_unrealized_usd": -25.3,
    "total_fees_usd": 3.3,
    "total_funding_usd": -0.8,
    "net_pnl_usd": 91.1
  },
  "diagnostics": {
    "data_source": "hyperliquid_api",
    "last_api_call": "2025-09-22T12:00:00Z",
    "notes": "PnL calculated using daily close prices"
  }
}
```

**Example:**
```bash
curl "http://localhost:3000/api/hyperliquid/0x123.../pnl?start=2025-08-01&end=2025-08-03"
```

### Health Check

**GET** `/health`

Returns server status.

```bash
curl http://localhost:3000/health
```

## AI Configuration

### OpenAI Setup

1. Get an API key from [OpenAI](https://platform.openai.com/api-keys)
2. Set in `.env`:
   ```env
   AI_PROVIDER=openai
   OPENAI_API_KEY=sk-...
   AI_MODEL=gpt-4o-mini
   ```

### Hugging Face Setup

1. Get an API key from [Hugging Face](https://huggingface.co/settings/tokens)
2. Set in `.env`:
   ```env
   AI_PROVIDER=huggingface
   HUGGINGFACE_API_KEY=hf_...
   ```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `AI_PROVIDER` | AI provider (`openai` or `huggingface`) | `openai` |
| `OPENAI_API_KEY` | OpenAI API key | - |
| `HUGGINGFACE_API_KEY` | Hugging Face API key | - |
| `AI_MODEL` | AI model name | `gpt-4o-mini` |
| `COINGECKO_API_URL` | CoinGecko API URL | `https://api.coingecko.com/api/v3` |
| `HYPERLIQUID_API_URL` | HyperLiquid API URL | `https://api.hyperliquid.xyz/info` |

## Project Structure

```
backend-assignment/
├── src/
│   ├── server.js              # Express server entry point
│   ├── routes/                # API routes
│   │   ├── token.js          # Token insight routes
│   │   └── hyperliquid.js    # HyperLiquid PnL routes
│   ├── services/              # Business logic
│   │   ├── coingecko.js      # CoinGecko API integration
│   │   ├── ai.js             # AI service integration
│   │   └── hyperliquid.js   # HyperLiquid API integration
│   ├── middleware/            # Express middleware
│   │   └── errorHandler.js   # Error handling
│   └── __tests__/            # Unit tests
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

## Testing

Run unit tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

### Test Status

- **All Tests**: ✅ All passing (46 tests total)
  - **API Route Tests**: 11 tests passing
    - Root route (`GET /`) - 3 tests
    - Health check (`GET /health`) - 2 tests
    - 404 handler - 5 tests
  - **Token Route Tests**: 11 tests passing
    - Validation tests for all parameters
    - Edge cases and error handling
  - **HyperLiquid Route Tests**: 18 tests passing
    - Wallet validation endpoint - 7 tests
    - PnL endpoint - 11 tests
    - Comprehensive validation and error handling
  - **Service Tests**: 6 tests passing
    - CoinGecko service tests (2 tests) - using `jest.spyOn` for ES module compatibility
    - AI service tests (4 tests) - using `jest.spyOn` and direct property assignment

## Postman Collection

A Postman collection is included in `postman_collection.json`. Import it into Postman to test the APIs:

1. Open Postman
2. Click "Import"
3. Select `postman_collection.json`
4. Update the `base_url` variable if needed (default: `http://localhost:3000`)

## Error Handling

The API returns standardized error responses:

```json
{
  "error": "Error message",
  "details": "Additional details (optional)"
}
```

Common HTTP status codes:
- `400`: Bad Request (validation errors)
- `404`: Not Found (token/wallet not found)
- `500`: Internal Server Error

## Limitations & Notes

1. **HyperLiquid PnL**: The current implementation uses approximations for historical prices. In production, you'd want to cache/store historical price data.

2. **AI Response Parsing**: The service attempts to parse AI responses as JSON and handles markdown code blocks. Invalid responses will return an error.

3. **Rate Limiting**: CoinGecko has rate limits (50 calls/minute for free tier). Consider implementing rate limiting middleware for production.

4. **Date Range**: HyperLiquid PnL API limits date ranges to 90 days maximum.

## License

ISC

