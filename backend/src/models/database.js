import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';

dotenv.config();

export const db = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/finedge',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

db.on('error', (err) => {
  console.error('[Database] Unexpected error on idle client', err);
});

export async function initializeDatabase() {
  try {
    console.log('[Database] Initializing schema...');

    await db.query(`
      CREATE TABLE IF NOT EXISTS accounts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bank_id VARCHAR(50) DEFAULT 'DEMO_BANK',
        account_number VARCHAR(50) UNIQUE,
        customer_name VARCHAR(255),
        pan VARCHAR(10),
        kyc_status VARCHAR(20) DEFAULT 'verified',
        account_created_at TIMESTAMP DEFAULT NOW(),
        last_transaction_at TIMESTAMP,
        risk_score_baseline FLOAT DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        from_account_id VARCHAR(100),
        to_account_id VARCHAR(100),
        amount NUMERIC(15,2),
        transaction_type VARCHAR(50),
        merchant_id VARCHAR(100),
        merchant_category VARCHAR(50),
        device_id VARCHAR(100),
        ip_geolocation JSONB,
        timestamp TIMESTAMP,
        is_flagged BOOLEAN DEFAULT FALSE,
        fraud_ring_cluster_id UUID,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_transactions_timestamp
      ON transactions(timestamp);
    `);

    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_transactions_from_to
      ON transactions(from_account_id, to_account_id);
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS behavioral_profiles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        account_id UUID,
        avg_transaction_amount NUMERIC(15,2),
        daily_transaction_frequency INT,
        peak_transaction_hours INT[],
        merchant_categories JSONB,
        device_signatures JSONB,
        geographic_patterns JSONB,
        last_updated TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS fraud_rings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bank_id VARCHAR(50) DEFAULT 'DEMO_BANK',
        cluster_id VARCHAR(100),
        member_account_ids TEXT[],
        member_count INT,
        fraud_type VARCHAR(100),
        fraud_score FLOAT,
        confidence_score FLOAT,
        evidence_summary JSONB,
        temporal_correlation_score FLOAT,
        circular_transfer_detected BOOLEAN DEFAULT FALSE,
        mule_account_flags INT DEFAULT 0,
        estimated_exposure NUMERIC(15,2),
        investigation_status VARCHAR(20) DEFAULT 'pending',
        dossier_generated JSONB,
        slack_alert_sent BOOLEAN DEFAULT FALSE,
        slack_message_ts VARCHAR(100),
        feedback JSONB,
        detected_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_fraud_rings_score
      ON fraud_rings(fraud_score DESC);
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS temporal_graph (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bank_id VARCHAR(50) DEFAULT 'DEMO_BANK',
        graph_json JSONB,
        generated_at TIMESTAMP,
        version INT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS investigation_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        fraud_ring_id UUID,
        action VARCHAR(255),
        actor VARCHAR(100),
        details JSONB,
        timestamp TIMESTAMP DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS agent_feedback (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        fraud_ring_id UUID,
        feedback_type VARCHAR(20),
        human_feedback VARCHAR(1000),
        weight_adjustment JSONB,
        applied BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    console.log('✅ Database schema initialized successfully');
  } catch (error) {
    console.error('[Database] Schema initialization error:', error);
    throw error;
  }
}

export async function clearDatabase() {
  try {
    await db.query('DELETE FROM agent_feedback');
    await db.query('DELETE FROM investigation_logs');
    await db.query('DELETE FROM fraud_rings');
    await db.query('DELETE FROM temporal_graph');
    await db.query('DELETE FROM behavioral_profiles');
    await db.query('DELETE FROM transactions');
    await db.query('DELETE FROM accounts');

    console.log('✅ Database cleared');
  } catch (error) {
    console.error('[Database] Clear error:', error);
  }
}

export async function closeDatabase() {
  await db.end();
  console.log('✅ Database connection closed');
}
