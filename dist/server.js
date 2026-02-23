"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const RequestLog_1 = __importDefault(require("./models/RequestLog"));
dotenv_1.default.config();
const app = (0, express_1.default)();
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// =============================
// MongoDB Connection
// =============================
mongoose_1.default.connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch((err) => console.error('Mongo Error:', err));
// =============================
// 🔥 BATCH CONFIG
// =============================
const MAX_BATCH_SIZE = 20; // flush when batch reaches 100
const FLUSH_INTERVAL_MS = 1000 * 30; // flush every 5 seconds
let logBatch = [];
let isFlushing = false;
// =============================
// 🔥 Flush Function
// =============================
const flushLogs = () => __awaiter(void 0, void 0, void 0, function* () {
    if (isFlushing)
        return;
    if (logBatch.length === 0)
        return;
    try {
        isFlushing = true;
        const batchToInsert = [...logBatch];
        logBatch = [];
        yield RequestLog_1.default.insertMany(batchToInsert, { ordered: false });
        console.log(`✅ Flushed ${batchToInsert.length} logs`);
    }
    catch (err) {
        console.error('❌ Batch Insert Error:', err.message);
    }
    finally {
        isFlushing = false;
    }
});
// =============================
// 🔥 Auto Periodic Flush
// =============================
setInterval(() => {
    flushLogs();
}, FLUSH_INTERVAL_MS);
// =============================
// Logging Middleware
// =============================
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const logEntry = {
            method: req.method,
            originalUrl: req.originalUrl,
            path: req.path,
            query: req.query,
            headers: req.headers,
            body: req.body,
            ip: req.ip,
            userAgent: req.get('user-agent') || '',
            statusCode: res.statusCode,
            responseTimeMs: Date.now() - start,
            createdAt: new Date()
        };
        logBatch.push(logEntry);
        // 🔥 If batch full → flush immediately
        if (logBatch.length >= MAX_BATCH_SIZE) {
            flushLogs();
        }
    });
    next();
});
// =============================
// Catch-all Route
// =============================
app.all('*', (_req, res) => {
    res.status(200).json({ message: 'Request Logged' });
});
// =============================
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`🚀 Logger running on port ${PORT}`);
});
