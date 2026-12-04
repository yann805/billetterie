import mongoose, { Connection } from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let connection: Connection | null = null;
let closingConnection = false;

/**
 * Connect to MongoDB.
 * The URI MUST point to a Replica Set so multi-document transactions
 * (used to guarantee no double-sale) are available.
 */
export async function connectDB(): Promise<Connection> {
  if (connection) return connection;

  mongoose.set('strictQuery', true);

  logger.info('Connecting to MongoDB Replica Set...', { uri: maskUri(env.mongo.uri) });

  const conn = await mongoose.createConnection(env.mongo.uri, {
    dbName: env.mongo.dbName,
    autoIndex: env.isDev,
    serverSelectionTimeoutMS: 10000,
    writeConcern: 'majority' as any,
    readPreference: 'primary',
    retryWrites: true,
  });

  conn.on('connected', () => logger.info('MongoDB connected'));
  conn.on('error', (err) => logger.error('MongoDB connection error', { err }));
  conn.on('disconnected', () => {
    if (closingConnection) {
      logger.info('MongoDB connection disconnected during shutdown');
    } else {
      logger.warn('MongoDB disconnected');
    }
  });
  conn.on('reconnected', () => logger.info('MongoDB reconnected'));

  connection = conn;

  // Default mongoose connection (used by models via mongoose.model)
  await mongoose.connect(env.mongo.uri, {
    dbName: env.mongo.dbName,
    autoIndex: env.isDev,
    serverSelectionTimeoutMS: 10000,
    writeConcern: 'majority' as any,
    readPreference: 'primary',
    retryWrites: true,
  });

  return conn;
}

export function getDB(): Connection {
  if (!connection) {
    throw new Error('MongoDB not connected. Call connectDB() first.');
  }
  return connection;
}

export async function closeDB(): Promise<void> {
  if (connection) {
    closingConnection = true;
    try {
      await connection.close();
      await mongoose.disconnect();
      connection = null;
      logger.info('MongoDB connection closed');
    } finally {
      closingConnection = false;
    }
  }
}

function maskUri(uri: string): string {
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^:]+):([^@]+)@/, '$1***:***@');
}
