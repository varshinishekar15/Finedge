import express from 'express';
import { db } from '../models/database.js';

const router = express.Router();

router.get('/summary', async (req, res) => {
  try {
    const txCount = await db.query(
      'SELECT COUNT(*) as count FROM transactions'
    );

    const exposure = await db.query(
      'SELECT COALESCE(SUM(amount),0) as total FROM transactions'
    );

    const flagged = await db.query(
      'SELECT COUNT(*) as count FROM transactions WHERE is_flagged = true'
    );

    const rings = await db.query(
      'SELECT COUNT(*) as count FROM fraud_rings'
    );

    res.json({
      rings_detected: Number(rings.rows[0].count),
      total_exposure: Number(exposure.rows[0].total),
      confidence_avg: 0.92,
      rings_blocked: Number(flagged.rows[0].count),
      transactions: Number(txCount.rows[0].count)
    });

  } catch (error) {
    console.error('[Dashboard Error]', error);

    res.status(500).json({
      error: error.message
    });
  }
});

export default router;
