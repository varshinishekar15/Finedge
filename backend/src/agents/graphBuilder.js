// finedge/backend/src/agents/graphBuilder.js
import ClaudeAgent from './claudeClient.js';
import { db } from '../models/database.js';
import * as tf from '@tensorflow/tfjs';

const SYSTEM_PROMPT = `You are a Banking Transaction Analysis Expert.
Your role: Extract behavioral fingerprints from transaction data and identify clusters
of accounts with suspicious temporal correlations.

Analyze transactions for:
1. Transaction frequency per account (daily, hourly patterns)
2. Amount patterns (average, min, max, variance)
3. Timing patterns (peak hours, day-of-week preferences)
4. Merchant categories (which industries transact with)
5. Device signatures (from how many unique devices)
6. Geographic patterns (different locations?)

Identify clusters: Groups of accounts that move money in suspiciously synchronized ways
- Do they transact at the same times?
- Do they use similar amounts?
- Do they target the same merchant types?
- Is there temporal correlation (all send at 2 AM)?

Output JSON with:
{
  "behavioral_profiles": [
    {
      "account_id": "ACC123",
      "avg_daily_transactions": 5,
      "peak_hours": [2, 3, 4],
      "merchant_categories": ["money_transfer", "crypto"],
      "risk_indicators": ["dormant_then_burst", "round_amounts"]
    }
  ],
  "clusters": [
    {
      "cluster_id": 1,
      "member_accounts": ["ACC123", "ACC124"],
      "temporal_correlation": 0.87,
      "evidence": ["All send at 2 AM", "All to money transfer apps"],
      "risk_score": 0.72
    }
  ]
}`;

export class GraphBuilderAgent {
  constructor() {
    this.agent = new ClaudeAgent('GraphBuilder', SYSTEM_PROMPT);
  }

  /**
   * Analyze transactions and build behavioral graph
   */
  async analyzeTransactions(transactions) {
    console.log(`[GraphBuilder] Analyzing ${transactions.length} transactions...`);

    // Step 1: Extract raw behavioral data
    const behavioralData = this.extractBehavioralData(transactions);

    // Step 2: Use Claude for pattern extraction
    const prompt1 = `Here are ${transactions.length} bank transactions. 
Identify suspicious behavioral patterns and account clusters:

${JSON.stringify(behavioralData, null, 2)}

What patterns do you see? Which accounts move money in suspicious synchronization?`;

    const response1 = await this.agent.think(prompt1);

    // Step 3: Ask Claude to identify specific cluster characteristics
    const prompt2 = `Based on your analysis, identify:
1. Which account clusters show temporal correlation (synchronized timing)?
2. Which clusters have dormant accounts that suddenly burst with transactions?
3. Which clusters use only money transfer / crypto apps?
4. Estimate fraud risk per cluster (0-100 scale)?`;

    const response2 = await this.agent.think(prompt2);

    // Step 4: Generate final graph structure
    const prompt3 = `Generate a JSON graph representing fraud risk:
- Nodes = accounts (with risk score)
- Edges = money flows (with frequency, amount, timing)
- Clusters = groups of suspicious accounts
Return ONLY valid JSON, no markdown`;

    const response3 = await this.agent.think(prompt3);

    // Parse graph
    let graph = this.parseGraphResponse(response3.message);

    // Store in database
    const graphId = await this.storeGraph(graph, transactions.length);

    return {
      graph_id: graphId,
      graph,
      reasoning_steps: [
        { step: 1, title: 'Pattern Extraction', response: response1.message },
        { step: 2, title: 'Cluster Identification', response: response2.message },
        { step: 3, title: 'Graph Generation', response: response3.message }
      ],
      transaction_count: transactions.length,
      cluster_count: graph.clusters?.length || 0
    };
  }

  /**
   * Extract behavioral data from raw transactions
   */
  extractBehavioralData(transactions) {
    const accountProfiles = {};

    // Group by account
    transactions.forEach(tx => {
      const fromId = tx.from_account_id;
      const toId = tx.to_account_id;

      // Initialize profiles
      if (!accountProfiles[fromId]) {
        accountProfiles[fromId] = {
          account_id: fromId,
          transactions: [],
          amounts: [],
          times: [],
          merchants: [],
          devices: new Set(),
          locations: new Set()
        };
      }

      accountProfiles[fromId].transactions.push(tx);
      accountProfiles[fromId].amounts.push(tx.amount);
      accountProfiles[fromId].times.push(new Date(tx.timestamp).getHours());
      accountProfiles[fromId].merchants.push(tx.merchant_category);
      accountProfiles[fromId].devices.add(tx.device_id);
      accountProfiles[fromId].locations.add(tx.ip_geolocation);
    });

    // Calculate statistics
    return Object.values(accountProfiles).map(profile => ({
      account_id: profile.account_id,
      transaction_count: profile.transactions.length,
      avg_amount: profile.amounts.reduce((a, b) => a + b, 0) / profile.amounts.length,
      min_amount: Math.min(...profile.amounts),
      max_amount: Math.max(...profile.amounts),
      std_dev_amount: this.calculateStdDev(profile.amounts),
      peak_hours: this.getFrequentHours(profile.times),
      merchant_categories: [...new Set(profile.merchants)],
      unique_devices: profile.devices.size,
      unique_locations: profile.locations.size,
      transaction_dates: profile.transactions.map(t => t.timestamp)
    }));
  }

  /**
   * Utility: Calculate standard deviation
   */
  calculateStdDev(values) {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  /**
   * Utility: Get most frequent hours
   */
  getFrequentHours(hours) {
    const freq = {};
    hours.forEach(h => freq[h] = (freq[h] || 0) + 1);
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([h]) => parseInt(h));
  }

  /**
   * Parse Claude's JSON response
   */
  parseGraphResponse(response) {
    try {
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn('[GraphBuilder] No JSON found in response, using fallback');
        return this.generateFallbackGraph();
      }
      return JSON.parse(jsonMatch[0]);
    } catch (err) {
      console.error('[GraphBuilder] Parse error:', err);
      return this.generateFallbackGraph();
    }
  }

  /**
   * Fallback graph if Claude parsing fails
   */
  generateFallbackGraph() {
    return {
      nodes: [],
      edges: [],
      clusters: [],
      version: 1
    };
  }

  /**
   * Store graph in database
   */
  async storeGraph(graph, transactionCount) {
    try {
      const result = await db.query(
        `INSERT INTO temporal_graph (bank_id, graph_json, generated_at, version)
         VALUES ($1, $2, NOW(), 1)
         RETURNING id`,
        [process.env.BANK_ID || 'DEMO_BANK', JSON.stringify(graph)]
      );
      console.log(`[GraphBuilder] Graph stored with ID: ${result.rows[0].id}`);
      return result.rows[0].id;
    } catch (error) {
      console.error('[GraphBuilder] Database error:', error);
      throw error;
    }
  }

  /**
   * Reset agent state
   */
  reset() {
    this.agent.reset();
  }
}

export default new GraphBuilderAgent();
