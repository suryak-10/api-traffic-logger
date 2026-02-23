import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env')
];

const envPath = envCandidates.find((candidate) => fs.existsSync(candidate));
dotenv.config(envPath ? { path: envPath } : undefined);

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

const testConnection = async () => {
  if (!mongoUri) {
    console.error('❌ Missing MongoDB URI. Set MONGO_URI or MONGODB_URI in .env');
    process.exit(1);
  }

  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000
    });

    console.log('✅ MongoDB Connected');

    // Create simple schema
    const TestSchema = new mongoose.Schema({
      message: String,
      createdAt: {
        type: Date,
        default: Date.now
      }
    });

    const TestModel = mongoose.model('TestLog', TestSchema);

    console.log('📥 Inserting test document...');

    const doc = await TestModel.create({
      message: 'MongoDB connection test successful'
    });

    console.log('✅ Inserted:', doc);

    await mongoose.disconnect();
    console.log('🔌 Disconnected');

    process.exit(0);

  } catch (err: any) {
    console.error('❌ Mongo Test Failed');
    console.error(err.message);
    process.exit(1);
  }
};

testConnection();
