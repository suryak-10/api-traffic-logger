import mongoose, { Document, Schema } from 'mongoose';

export interface IRequestLog extends Document {
  method: string;
  originalUrl: string;
  path: string;
  query: Record<string, any>;
  headers: Record<string, any>;
  body: Record<string, any>;
  ip: string;
  userAgent: string;
  statusCode: number;
  responseTimeMs: number;
  createdAt: Date;
}

const RequestLogSchema: Schema = new Schema<IRequestLog>({
  method: String,
  originalUrl: String,
  path: String,
  query: Object,
  headers: Object,
  body: Object,
  ip: String,
  userAgent: String,
  statusCode: Number,
  responseTimeMs: Number,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model<IRequestLog>('RequestLog', RequestLogSchema);