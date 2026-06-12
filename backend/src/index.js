// finedge/backend/src/index.js

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';

import transactionRoutes from './routes/transactions.js';
import fraudRingRoutes from './routes/fraudRings.js';
import agentRoutes from './routes/agents.js';
import dashboardRoutes from './routes/dashboard.js';

import { initializeDatabase } from './models/database.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.locals.io = io;

async function startServer() {
  try {
    console.log('[Database] Starting initialization...');

    await initializeDatabase();

    console.log('✅ Database initialized successfully');

    const PORT = process.env.PORT || 3000;

    httpServer.listen(PORT, () => {
      console.log(`✅ FinEdge Backend running on http://localhost:${PORT}`);
      console.log('🤖 Agents: Ready for fraud detection');
    });

  } catch (error) {
    console.error('❌ Failed to initialize database:', error);
    process.exit(1);
  }
}

startServer();

app.use('/api/transactions', transactionRoutes);
app.use('/api/fraud-rings', fraudRingRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

io.on('connection', (socket) => {
  console.log(`[WebSocket] Client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`[WebSocket] Client disconnected: ${socket.id}`);
  });
});

app.use((err, req, res, next) => {
  console.error('[ERROR]', err);

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

export { app, io };
