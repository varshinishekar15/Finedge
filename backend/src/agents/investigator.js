// finedge/backend/src/agents/investigator.js
import ClaudeAgent from './claudeClient.js';
import { db } from '../models/database.js';
import axios from 'axios';

const SYSTEM_PROMPT = `You are a Bank Fraud Investigation Report Generator.
Your role: Create human-readable investigation dossiers for fraud rings.

Generate a comprehensive report including:
1. Executive Summary: 2-3 sentence overview of fraud ring
2. Ring Profile: Member accounts, total exposure, fraud type
3. Evidence Timeline: Transaction timeline with key events
4. Suspected Fraud Type: Detailed explanation (circular, mule, layering, etc)
5. Risk Assessment: Why this is high-confidence fraud
6. Recommended Actions: Specific steps to take (block accounts, escalate KYC, investigate, etc)
7. Investigation Notes: What investigators should look for

Format as markdown. Be specific with account numbers, amounts, and dates.`;

export class InvestigatorAgent {
  constructor() {
    this.agent = new ClaudeAgent('Investigator', SYSTEM_PROMPT);
  }

  /**
   * Generate investigation dossier for a fraud ring
   */
  async generateDossier(fraudRing, transactions, accounts) {
    console.log(`[Investigator] Generating dossier for ring ${fraudRing.cluster_id}...`);

    // Step 1: Summarize the ring
    const prompt1 = `Create a brief executive summary of this fraud ring:
Ring ID: ${fraudRing.cluster_id}
Fraud Type: ${fraudRing.fraud_type}
Member Count: ${fraudRing.member_count}
Fraud Score: ${fraudRing.fraud_score}%
Confidence: ${fraudRing.confidence_score * 100}%
Exposure: ₹${fraudRing.estimated_exposure?.toLocaleString() || 0}
Evidence: ${JSON.stringify(fraudRing.evidence?.slice(0, 3) || [])}

What's the risk?`;

    const response1 = await this.agent.think(prompt1);

    // Step 2: Build timeline
    const prompt2 = `Build a timeline of key transactions in this fraud ring:
- First transaction date
- Pattern emergence date
- Peak activity date
- Suspicious activity indicators

Transactions: ${JSON.stringify(transactions?.slice(0, 20) || [])}`;

    const response2 = await this.agent.think(prompt2);

    // Step 3: Generate full dossier
    const prompt3 = `Generate a complete investigation dossier in markdown format with:
- Executive Summary
- Ring Profile (member accounts, total exposure)
- Evidence Timeline
- Suspected Fraud Type & Explanation
- Risk Assessment
- Recommended Actions (block_accounts, escalate_kyc, investigate, freeze_funds)
- Investigation Notes

Make it professional and actionable for bank investigators.`;

    const response3 = await this.agent.think(prompt3);

    const dossier = {
      ring_id: fraudRing.id,
      cluster_id: fraudRing.cluster_id,
      markdown_content: response3.message,
      summary: response1.message,
      timeline: response2.message,
      generated_at: new Date().toISOString(),
      investigation_status: 'pending'
    };

    // Store dossier
    await this.storeDossier(dossier);

    return dossier;
  }

  /**
   * Send Slack alert for high-risk fraud ring
   */
  async sendSlackAlert(fraudRing, dossier) {
    if (!process.env.SLACK_WEBHOOK_URL) {
      console.warn('[Investigator] No Slack webhook configured');
      return null;
    }

    try {
      const message = {
        text: `🚨 HIGH-RISK FRAUD RING DETECTED`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `🚨 *Fraud Ring Detected*\n*Ring ID:* ${fraudRing.cluster_id}\n*Fraud Score:* ${fraudRing.fraud_score}%\n*Exposure:* ₹${fraudRing.estimated_exposure?.toLocaleString() || 0}`
            }
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*Fraud Type*\n${fraudRing.fraud_type}`
              },
              {
                type: 'mrkdwn',
                text: `*Member Count*\n${fraudRing.member_count} accounts`
              },
              {
                type: 'mrkdwn',
                text: `*Confidence*\n${(fraudRing.confidence_score * 100).toFixed(0)}%`
              },
              {
                type: 'mrkdwn',
                text: `*Status*\n${fraudRing.investigation_status || 'pending'}`
              }
            ]
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '*Key Evidence:*\n' + (fraudRing.evidence || [])
                .slice(0, 3)
                .map(e => `• ${e.description} (weight: ${(e.weight * 100).toFixed(0)}%)`)
                .join('\n')
            }
          },
          {
            type: 'divider'
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '*Recommended Actions:*\n• 🔒 Block member accounts\n• 📋 Flag for KYC review\n• 🔍 Escalate to enforcement\n• 💾 Create investigation case'
            }
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: '📖 View Full Dossier'
                },
                url: `${process.env.DASHBOARD_URL || 'http://localhost:5173'}/fraud-rings/${fraudRing.id}`,
                style: 'danger'
              },
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: '✅ Mark as Reviewed'
                },
                action_id: `fraud_ring_${fraudRing.id}_reviewed`
              }
            ]
          }
        ]
      };

      const response = await axios.post(process.env.SLACK_WEBHOOK_URL, message);
      
      // Store message timestamp for tracking
      const msgTs = response.data?.ts;
      if (msgTs) {
        await db.query(
          'UPDATE fraud_rings SET slack_message_ts = $1, slack_alert_sent = true WHERE id = $2',
          [msgTs, fraudRing.id]
        );
      }

      return msgTs;
    } catch (error) {
      console.error('[Investigator] Slack error:', error);
      throw error;
    }
  }

  /**
   * Store dossier in database
   */
  async storeDossier(dossier) {
    try {
      await db.query(
        `UPDATE fraud_rings 
         SET dossier_generated = $1, investigation_status = $2
         WHERE id = $3`,
        [JSON.stringify(dossier), 'dossier_generated', dossier.ring_id]
      );
    } catch (error) {
      console.error('[Investigator] Store dossier error:', error);
    }
  }

  /**
   * Learn from feedback (false positives, true positives)
   */
  async learnFromFeedback(fraudRingId, feedbackType, humanNotes) {
    console.log(`[Investigator] Learning from feedback: ${feedbackType}`);

    try {
      // Store feedback
      await db.query(
        `INSERT INTO agent_feedback (fraud_ring_id, feedback_type, human_feedback, applied)
         VALUES ($1, $2, $3, false)`,
        [fraudRingId, feedbackType, humanNotes]
      );

      // Adjust scoring weights based on feedback
      const weightAdjustment = feedbackType === 'false_positive'
        ? { fraud_score_factor: 0.85, confidence_factor: 0.9 }
        : { fraud_score_factor: 1.15, confidence_factor: 1.05 };

      // In production, this would retrain the model
      // For now, we store it for later analysis
      await db.query(
        `UPDATE agent_feedback 
         SET weight_adjustment = $1, applied = true
         WHERE fraud_ring_id = $2 AND feedback_type = $3`,
        [JSON.stringify(weightAdjustment), fraudRingId, feedbackType]
      );

      console.log(`[Investigator] Feedback processed and stored`);
      return weightAdjustment;
    } catch (error) {
      console.error('[Investigator] Feedback learning error:', error);
      throw error;
    }
  }

  /**
   * Create audit log entry
   */
  async logAction(fraudRingId, action, actor, details) {
    try {
      await db.query(
        `INSERT INTO investigation_logs (fraud_ring_id, action, actor, details, timestamp)
         VALUES ($1, $2, $3, $4, NOW())`,
        [fraudRingId, action, actor, JSON.stringify(details)]
      );
    } catch (error) {
      console.error('[Investigator] Audit log error:', error);
    }
  }

  /**
   * Reset agent state
   */
  reset() {
    this.agent.reset();
  }
}

export default new InvestigatorAgent();
