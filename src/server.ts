import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import RequestLog, { IRequestLog } from './models/RequestLog';

console.log(process.cwd())
const envCandidates = [
//   path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../.env')
];

const envPath = envCandidates.find((candidate) => fs.existsSync(candidate));
dotenv.config(envPath ? { path: envPath } : undefined);

const app = express();

// =============================
// MongoDB Connection
// =============================
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!mongoUri) {
  throw new Error('Missing MongoDB URI. Set MONGO_URI or MONGODB_URI in .env');
}

mongoose
  .connect(mongoUri)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.error('❌ Mongo Error:', err));

// =============================
// 🔥 Batch Config
// =============================
const MAX_BATCH_SIZE = 200;         // flush when 200 logs collected
const FLUSH_INTERVAL_MS = 5000;     // flush every 5 seconds
const MAX_MEMORY_BATCH = 5000;      // safety cap

let logBatch: Partial<IRequestLog>[] = [];
let isFlushing = false;

// =============================
// 🔥 Flush Function
// =============================
const flushLogs = async () => {
  if (isFlushing) return;
  if (logBatch.length === 0) return;

  try {
    isFlushing = true;

    const batchToInsert = [...logBatch];
    logBatch = [];

    await RequestLog.insertMany(batchToInsert, { ordered: false });
    console.log(`🚀 Flushed ${batchToInsert.length} logs`);
  } catch (err: any) {
    console.error('❌ Batch Insert Error:', err.message);
  } finally {
    isFlushing = false;
  }
};

// =============================
// 🔥 Periodic Flush
// =============================
setInterval(() => {
  flushLogs();
}, FLUSH_INTERVAL_MS);

// =============================
// 🔥 Logging Middleware
// =============================
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`📥 Incoming request: ${req.method} ${req.originalUrl}`);
  const start = Date.now();
  let isLogged = false;
  const enqueueLog = () => {
    if (isLogged) return;
    isLogged = true;

    const logEntry: Partial<IRequestLog> = {
      method: req.method,
      originalUrl: req.originalUrl,
      path: req.path,
      query: req.query,
      headers: {
        'content-type': req.headers['content-type'],
        'user-agent': req.headers['user-agent']
      }, // keep minimal headers
      body: req.body,
      ip: req.ip,
      userAgent: req.get('user-agent') || '',
      statusCode: res.statusCode,
      responseTimeMs: Date.now() - start,
      createdAt: new Date()
    };

    // Memory safety
    if (logBatch.length < MAX_MEMORY_BATCH) {
      logBatch.push(logEntry);
    }

    // If batch full → flush
    if (logBatch.length >= MAX_BATCH_SIZE) {
      flushLogs();
    }
  };

  // `finish` covers normal responses, `close` covers aborted connections.
  res.on('finish', enqueueLog);
  res.on('close', enqueueLog);

  next();
});

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// =============================
// Catch-All (Express 5 Safe)
// =============================
app.use((_req: Request, res: Response) => {
  res.sendStatus(204); // lightweight response
});

// =============================
// Graceful Shutdown
// =============================
const shutdown = async () => {
  console.log('\n🛑 Shutting down...');
  await flushLogs();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// =============================
const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`🔥 Logger running on port ${PORT}`);
});
