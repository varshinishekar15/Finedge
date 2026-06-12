// finedge/backend/src/routes/transactions.js
import express from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../models/database.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

/**
 * POST /api/transactions/upload
 * Upload CSV file with transaction data
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const csvContent = req.file.buffer.toString('utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true
    });

    console.log(`[API] Processing ${records.length} transactions...`);

    let insertedCount = 0;

    for (const record of records) {
      try {
        const transaction = {
          id: uuidv4(),
          from_account_id: record.from_account || `ACC-${Math.random().toString(36).substr(2, 9)}`,
          to_account_id: record.to_account || `ACC-${Math.random().toString(36).substr(2, 9)}`,
          amount: parseFloat(record.amount || '0'),
          transaction_type: record.type || 'transfer',
          merchant_id: record.merchant_id || 'UNKNOWN',
          merchant_category: record.merchant_category || 'general',
          device_id: record.device_id || `DEVICE-${Math.random().toString(36).substr(2, 9)}`,
          ip_geolocation: JSON.stringify({
            country: record.country || 'IN',
            city: record.city || 'Bangalore',
            latitude: record.latitude || 12.9716,
            longitude: record.longitude || 77.5946
          }),
          timestamp: new Date(record.timestamp || new Date()).toISOString(),
          is_flagged: record.is_flagged === 'true' || false
        };

        // Insert into database
        await db.query(
          `INSERT INTO transactions 
           (id, from_account_id, to_account_id, amount, transaction_type, 
            merchant_id, merchant_category, device_id, ip_geolocation, timestamp, is_flagged)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            transaction.id,
            transaction.from_account_id,
            transaction.to_account_id,
            transaction.amount,
            transaction.transaction_type,
            transaction.merchant_id,
            transaction.merchant_category,
            transaction.device_id,
            transaction.ip_geolocation,
            transaction.timestamp,
            transaction.is_flagged
          ]
        );

        insertedCount++;
      } catch (error) {
        console.warn('[API] Skipping row due to error:', error.message);
      }
    }

    res.json({
      status: 'success',
      total_records: records.length,
      inserted: insertedCount,
      failed: records.length - insertedCount
    });
  } catch (error) {
    console.error('[API] CSV upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/transactions/stream
 * Real-time transaction stream (for WebSocket)
 */
router.post('/stream', async (req, res) => {
  try {
    const { transaction } = req.body;

    if (!transaction) {
      return res.status(400).json({ error: 'No transaction data' });
    }

    // Insert transaction
    const tx = {
      id: uuidv4(),
      from_account_id: transaction.from_account,
      to_account_id: transaction.to_account,
      amount: transaction.amount,
      transaction_type: transaction.type || 'transfer',
      merchant_id: transaction.merchant_id || 'UNKNOWN',
      merchant_category: transaction.merchant_category || 'general',
      device_id: transaction.device_id || `DEVICE-${Math.random().toString(36).substr(2, 9)}`,
      ip_geolocation: JSON.stringify(transaction.location || {}),
      timestamp: new Date().toISOString()
    };

    await db.query(
      `INSERT INTO transactions 
       (id, from_account_id, to_account_id, amount, transaction_type, 
        merchant_id, merchant_category, device_id, ip_geolocation, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        tx.id,
        tx.from_account_id,
        tx.to_account_id,
        tx.amount,
        tx.transaction_type,
        tx.merchant_id,
        tx.merchant_category,
        tx.device_id,
        tx.ip_geolocation,
        tx.timestamp
      ]
    );

    // Broadcast to connected WebSocket clients
    req.app.locals.io?.emit('transaction_received', tx);

    res.json({
      status: 'success',
      transaction_id: tx.id
    });
  } catch (error) {
    console.error('[API] Stream error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/transactions
 * Query transactions with filters
 */
router.get('/', async (req, res) => {
  try {
    const { from_account, to_account, limit = 100, offset = 0, min_amount, max_amount } = req.query;

    let query = 'SELECT * FROM transactions WHERE 1=1';
    const params = [];
    let paramCount = 1;

    if (from_account) {
      query += ` AND from_account_id = $${paramCount}`;
      params.push(from_account);
      paramCount++;
    }

    if (to_account) {
      query += ` AND to_account_id = $${paramCount}`;
      params.push(to_account);
      paramCount++;
    }

    if (min_amount) {
      query += ` AND amount >= $${paramCount}`;
      params.push(parseFloat(min_amount));
      paramCount++;
    }

    if (max_amount) {
      query += ` AND amount <= $${paramCount}`;
      params.push(parseFloat(max_amount));
      paramCount++;
    }

    query += ` ORDER BY timestamp DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await db.query(query, params);

    // Get total count
    const countQuery = 'SELECT COUNT(*) FROM transactions';
    const countResult = await db.query(countQuery);

    res.json({
      transactions: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: parseInt(countResult.rows[0].count)
      }
    });
  } catch (error) {
    console.error('[API] Query error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/transactions/:transactionId
 * Get single transaction details
 */
router.get('/:transactionId', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM transactions WHERE id = $1',
      [req.params.transactionId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    res.json({
      transaction: {
        ...result.rows[0],
        ip_geolocation: JSON.parse(result.rows[0].ip_geolocation || '{}')
      }
    });
  } catch (error) {
    console.error('[API] Get transaction error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/transactions (Admin: Clear all transactions)
 */
router.delete('/', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'Not allowed in production' });
    }

    await db.query('DELETE FROM transactions');
    res.json({ status: 'success', message: 'All transactions cleared' });
  } catch (error) {
    console.error('[API] Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
