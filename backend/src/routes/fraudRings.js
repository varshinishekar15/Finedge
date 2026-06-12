import express from 'express';

const router = express.Router();

const demoRings = [
  {
    id: 'ring-001',
    cluster_id: 'FR-2026-001',
    member_count: 12,
    fraud_type: 'Money Laundering',
    fraud_score: 94,
    confidence_score: 0.92,
    estimated_exposure: 25000000,
    investigation_status: 'open',
    detected_at: new Date().toISOString()
  },
  {
    id: 'ring-002',
    cluster_id: 'FR-2026-002',
    member_count: 8,
    fraud_type: 'Mule Network',
    fraud_score: 87,
    confidence_score: 0.88,
    estimated_exposure: 18000000,
    investigation_status: 'pending',
    detected_at: new Date().toISOString()
  },
  {
    id: 'ring-003',
    cluster_id: 'FR-2026-003',
    member_count: 21,
    fraud_type: 'Circular Transactions',
    fraud_score: 98,
    confidence_score: 0.96,
    estimated_exposure: 42000000,
    investigation_status: 'critical',
    detected_at: new Date().toISOString()
  }
];

router.get('/', (req, res) => {
  res.json({
    fraud_rings: demoRings,
    pagination: {
      page: 1,
      limit: 20,
      total: demoRings.length,
      pages: 1
    }
  });
});

router.get('/:ringId', (req, res) => {
  const ring = demoRings.find(r => r.id === req.params.ringId);

  if (!ring) {
    return res.status(404).json({
      error: 'Fraud ring not found'
    });
  }

  res.json({
    fraud_ring: ring,
    investigation_logs: [],
    feedback: []
  });
});

router.post('/detect', (req, res) => {
  res.json({
    status: 'success',
    graph_result: {
      graph_id: 'demo-graph',
      cluster_count: 3
    },
    fraud_detection_result: {
      rings_detected: 3,
      total_exposure: 85000000,
      fraud_rings: demoRings
    }
  });
});

router.post('/:ringId/investigate', (req, res) => {
  res.json({
    status: 'success',
    dossier: {
      ring_id: req.params.ringId,
      summary: 'AI-generated investigation dossier (demo mode)'
    }
  });
});

router.post('/:ringId/feedback', (req, res) => {
  res.json({
    status: 'success',
    message: 'Feedback recorded (demo mode)'
  });
});

export default router;
