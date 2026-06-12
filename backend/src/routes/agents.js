import express from 'express';
const router = express.Router();

router.post('/run', async (req, res) => {
  res.json({ status: 'agents running' });
});

router.get('/status', async (req, res) => {
  res.json({ agents: ['GraphBuilder', 'FraudDetective', 'Investigator'] });
});

export default router;
