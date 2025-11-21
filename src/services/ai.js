import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

class AIService {
  constructor() {
    this.provider = process.env.AI_PROVIDER || 'openai';
    this.openaiApiKey = process.env.OPENAI_API_KEY;
    this.huggingfaceApiKey = process.env.HUGGINGFACE_API_KEY;
    this.model = process.env.AI_MODEL || 'gpt-4o-mini';
  }

  async generateInsight(tokenData, prompt = null) {
    if (!prompt) {
      prompt = this.buildPrompt(tokenData);
    }

    try {
      let response;
      switch (this.provider.toLowerCase()) {
        case 'openai':
          response = await this.callOpenAI(prompt);
          break;
        case 'huggingface':
          response = await this.callHuggingFace(prompt);
          break;
        default:
          throw new AppError(`Unsupported AI provider: ${this.provider}`, 400);
      }

      return this.parseAIResponse(response);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(`AI service error: ${error.message}`, 500);
    }
  }

  buildPrompt(tokenData) {
    const { name, symbol, market_data } = tokenData;
    
    return `Analyze the following cryptocurrency token data and provide insights in JSON format with "reasoning" and "sentiment" fields. 
Sentiment should be one of: "Bullish", "Bearish", or "Neutral".

Token: ${name} (${symbol.toUpperCase()})
Current Price: $${market_data.current_price_usd.toFixed(2)}
Market Cap: $${this.formatNumber(market_data.market_cap_usd)}
24h Volume: $${this.formatNumber(market_data.total_volume_usd)}
24h Change: ${market_data.price_change_percentage_24h.toFixed(2)}%
7d Change: ${market_data.price_change_percentage_7d?.toFixed(2) || 'N/A'}%
30d Change: ${market_data.price_change_percentage_30d?.toFixed(2) || 'N/A'}%
24h High: $${market_data.high_24h.toFixed(2)}
24h Low: $${market_data.low_24h.toFixed(2)}

Provide a brief reasoning (2-3 sentences) and sentiment assessment. Return ONLY valid JSON in this format:
{
  "reasoning": "Your analysis here",
  "sentiment": "Bullish|Bearish|Neutral"
}`;
  }

  async callOpenAI(prompt) {
    if (!this.openaiApiKey) {
      throw new AppError('OpenAI API key not configured', 500);
    }

    try {
      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a cryptocurrency market analyst. Always respond with valid JSON only, no markdown formatting.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 300
        },
        {
          headers: {
            'Authorization': `Bearer ${this.openaiApiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      return response.data.choices[0].message.content;
    } catch (error) {
      if (error.response?.status === 401) {
        throw new AppError('Invalid OpenAI API key', 401);
      }
      throw new AppError(`OpenAI API error: ${error.message}`, 500);
    }
  }

  async callHuggingFace(prompt) {
    if (!this.huggingfaceApiKey) {
      throw new AppError('Hugging Face API key not configured', 500);
    }

    // Using a text generation model
    const model = 'mistralai/Mistral-7B-Instruct-v0.2';
    
    try {
      const response = await axios.post(
        `https://api-inference.huggingface.co/models/${model}`,
        {
          inputs: prompt,
          parameters: {
            max_new_tokens: 300,
            temperature: 0.7,
            return_full_text: false
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.huggingfaceApiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      if (Array.isArray(response.data) && response.data[0]?.generated_text) {
        return response.data[0].generated_text;
      }
      return JSON.stringify(response.data);
    } catch (error) {
      if (error.response?.status === 401) {
        throw new AppError('Invalid Hugging Face API key', 401);
      }
      throw new AppError(`Hugging Face API error: ${error.message}`, 500);
    }
  }

  parseAIResponse(responseText) {
    try {
      // Remove markdown code blocks if present
      let cleaned = responseText.trim();
      cleaned = cleaned.replace(/^```json\s*/i, '');
      cleaned = cleaned.replace(/^```\s*/i, '');
      cleaned = cleaned.replace(/\s*```$/i, '');
      cleaned = cleaned.trim();

      const parsed = JSON.parse(cleaned);

      // Validate structure
      if (!parsed.reasoning || !parsed.sentiment) {
        throw new Error('Missing required fields in AI response');
      }

      // Validate sentiment
      const validSentiments = ['Bullish', 'Bearish', 'Neutral'];
      if (!validSentiments.includes(parsed.sentiment)) {
        parsed.sentiment = 'Neutral'; // Default to Neutral if invalid
      }

      return parsed;
    } catch (error) {
      throw new AppError(`Failed to parse AI response as JSON: ${error.message}`, 500);
    }
  }

  formatNumber(num) {
    if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
    return num.toFixed(2);
  }

  getProviderInfo() {
    return {
      provider: this.provider,
      model: this.model
    };
  }
}

export default new AIService();

