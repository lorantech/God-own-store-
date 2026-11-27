const mongoose = require('mongoose');

let isConnected = false;
let connectionPromise = null;

const connectDB = async () => {
  // Already connected on this (warm) container.
  if (isConnected) return;
  // Dedupe concurrent connection attempts.
  if (connectionPromise) return connectionPromise;

  if (!process.env.MONGO_URI) {
    const msg =
      'MONGO_URI is not set — the backend cannot connect to the database. ' +
      'Set MONGO_URI in your hosting provider environment variables (e.g. Vercel) and redeploy.';
    connectionPromise = Promise.reject(new Error(msg));
    return connectionPromise;
  }

  connectionPromise = (async () => {
    try {
      await mongoose.connect(process.env.MONGO_URI, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      });
      isConnected = true;
      console.log('MongoDB connected');
    } catch (error) {
      isConnected = false;
      connectionPromise = null; // allow retry on next request
      console.error('MongoDB connection error:', error.message);
      throw error;
    }
  })();

  return connectionPromise;
};

// Surface connection lifecycle issues in production logs.
mongoose.connection.on('disconnected', () => {
  isConnected = false;
  connectionPromise = null;
  console.warn('MongoDB disconnected');
});
mongoose.connection.on('reconnected', () => {
  isConnected = true;
  console.log('MongoDB reconnected');
});
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});

module.exports = connectDB;
