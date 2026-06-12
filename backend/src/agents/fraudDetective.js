// finedge/backend/src/agents/fraudDetective.js
import ClaudeAgent from './claudeClient.js';
import { db } from '../models/database.js';

const SYSTEM_PROMPT = `You are a Bank Fraud Investigation Expert with 15+ years experience.
Your role: Analyze behavioral clusters and identify organized fraud rings.

Look for these fraud hallmarks:
1. CIRCULAR TRANSFERS: A→B→C→A pattern (money returns to originator)
2. MULE ACCOUNTS: Dormant for months, then 50+ transactions in 1 hour
3. VELOCITY ANOMALIES: Account avg ₹50K/day, suddenly ₹500K/day
4. MERCHANT MULES: Always send to same 3-5 e-commerce/money transfer apps
5. TEMPORAL SYNCHRONIZATION: All accounts send at exact same time (2 AM)
6. AMOUNT LAYERING: All amounts just below ₹10L (AML threshold)
7. DEVICE HOPPING: Multiple device IDs from same account (burner phones)
8. GEOGRAPHIC SPOOFING: Transactions from different countries in same hour

For EACH cluster, calculate:
- Fraud Ring Score (0-100): How likely this is organized fraud
- Confidence Score (0-1): How confident are you?
- Fraud Type: 'circular_transfers', 'mule_network', 'layering', 'integration', etc
- Estimated Financial Exposure: Total ₹ at risk

Output JSON:
{
  "fraud_rings": [
    {
      "cluster_id": 1,
      "fraud_score": 94,
      "confidence": 0.94,
      "fraud_type": "circular_transfers",
      "member_count": 23,
      "evidence": [
        {"type": "circular_transfer", "description": "A→B→C→A cycle", "weight": 0.25},
        {"type": "temporal_sync", "description": "All send 2 AM IST", "weight": 0.30}
      ],
      "estimated_exposure": 8200000,
      "recommended_action": "block_accounts"
    }
  ]
}`;

export class FraudDetectiveAgent {
  constructor() {
    this.agent = new ClaudeAgent('FraudDetective', SYSTEM_PROMPT);
  }

  /**
   * Analyze clusters and detect fraud rings
   */
  async detectFraudRings(graph, behavioralProfiles) {
    console.log('[FraudDetective] Starting fraud ring detection...');

    // Step 1: Ask Claude to identify fraud markers
    const prompt1 = `Analyze this behavioral graph for organized fraud patterns:

GRAPH CLUSTERS:
${JSON.stringify(graph.clusters?.slice(0, 10) || [], null, 2)}

ACCOUNT PROFILES:
${JSON.stringify(behavioralProfiles?.slice(0, 15) || [], null, 2)}

What fraud markers do you see?`;

    const response1 = await this.agent.think(prompt1);

    // Step 2: Ask Claude to calculate fraud scores
    const prompt2 = `For each cluster, estimate:
1. Probability this is organized fraud (0-100%)
2. Type of fraud (circular transfers, mule network, layering, integration, etc)
3. Estimated money at risk
4. Confidence in your assessment (0-1)

Be specific with evidence for each cluster.`;

    const response2 = await this.agent.think(prompt2);

    // Step 3: Ask Claude to generate risk-scored rings
    const prompt3 = `Generate a JSON array of detected fraud rings with:
- cluster_id, fraud_score (0-100), confidence_score (0-1), fraud_type
- member_count, evidence array (each with type, description, weight)
- estimated_exposure (₹ amount), recommended_action

Return ONLY valid JSON array, no markdown.`;

    const response3 = await this.agent.think(prompt3);

    // Parse rings
    let fraudRings = this.parseFraudRingsResponse(response3.message);

    // Store in database
    const ringIds = await this.storeRings(fraudRings);

    return {
      fraud_rings: fraudRings,
      detected_count: fraudRings.length,
      total_exposure: fraudRings.reduce((sum, r) => sum + (r.estimated_exposure || 0), 0),
      reasoning_steps: [
        { step: 1, title: 'Fraud Marker Detection', response: response1.message },
        { step: 2, title: 'Risk Scoring', response: response2.message },
        { step: 3, title: 'Ring Generation', response: response3.message }
      ],
      stored_ring_ids: ringIds
    };
  }

  /**
   * Cross-reference with external databases (mocked)
   */
  async crossReferenceExternalData(fraudRings) {
    // Mock: In production, call real PAN / CIBIL / blacklist APIs
    return fraudRings.map(ring => ({
      ...ring,
      pan_blacklist_matches: Math.random() > 0.7 ? ['PAN1', 'PAN2'] : [],
      cibil_default_flags: Math.random() > 0.8 ? ['ACC123'] : []
    }));
  }

  /**
   * Parse fraud rings from Claude response
   */
  parseFraudRingsResponse(response) {
    try {
      // Extract JSON array
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.warn('[FraudDetective] No JSON array found, using fallback');
        return [];
      }
      const rings = JSON.parse(jsonMatch[0]);
      
      // Validate and normalize
      return rings.map((ring, idx) => ({
        cluster_id: ring.cluster_id || `CLUSTER-${idx}`,
        fraud_score: Math.min(100, Math.max(0, ring.fraud_score || 0)),
        confidence_score: Math.min(1, Math.max(0, ring.confidence_score || ring.confidence || 0)),
        fraud_type: ring.fraud_type || 'unknown',
        member_count: ring.member_count || 0,
        evidence: ring.evidence || [],
        estimated_exposure: ring.estimated_exposure || 0,
        recommended_action: ring.recommended_action || 'investigate'
      }));
    } catch (err) {
      console.error('[FraudDetective] Parse error:', err);
      return [];
    }
  }

  /**
   * Store fraud rings in database
   */
  async storeRings(fraudRings) {
    const ringIds = [];

    for (const ring of fraudRings) {
      try {
        const result = await db.query(
          `INSERT INTO fraud_rings 
           (bank_id, cluster_id, member_count, fraud_type, fraud_score, 
            confidence_score, evidence_summary, estimated_exposure, detected_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
           RETURNING id`,
          [
            process.env.BANK_ID || 'DEMO_BANK',
            ring.cluster_id,
            ring.member_count,
            ring.fraud_type,
            ring.fraud_score,
            ring.confidence_score,
            JSON.stringify(ring.evidence),
            ring.estimated_exposure
          ]
        );
        ringIds.push(result.rows[0].id);
      } catch (error) {
        console.error('[FraudDetective] DB Error storing ring:', error);
      }
    }

    return ringIds;
  }

  /**
   * Calculate fraud score components
   */
  calculateFraudScoreComponents(ring) {
    return {
      circular_transfer_weight: ring.evidence?.find(e => e.type === 'circular_transfer')?.weight || 0,
      mule_account_weight: ring.evidence?.find(e => e.type === 'mule_account')?.weight || 0,
      temporal_sync_weight: ring.evidence?.find(e => e.type === 'temporal_sync')?.weight || 0,
      merchant_mule_weight: ring.evidence?.find(e => e.type === 'merchant_mule')?.weight || 0
    };
  }

  /**
   * Reset agent state
   */
  reset() {
    this.agent.reset();
  }
}

export default new FraudDetectiveAgent();
