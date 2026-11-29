require('dotenv').config();

// Validate required production configuration. The local backend/.env is gitignored
// and is never deployed, so these must be set in the hosting provider (e.g. Vercel)
// project environment variables.
const REQUIRED_ENV = ['MONGO_URI', 'JWT_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
const isProduction = process.env.VERCEL || process.env.NODE_ENV === 'production';
if (missing.length && isProduction) {
  console.error(
    `Missing required production environment variables: ${missing.join(
      ', '
    )}. Set them in your hosting provider (e.g. Vercel) and redeploy.`,
  );
}
if (!process.env.FRONTEND_URL && isProduction) {
  console.warn(
    'FRONTEND_URL is not set in production. CORS falls back to allowing *.vercel.app origins only; ' +
      'set FRONTEND_URL if you use a custom domain.',
  );
}

const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');
const connectDB = require('../config/db');
const authRoutes = require('../routes/auth.routes');
const productRoutes = require('../routes/product.routes');
const categoryRoutes = require('../routes/category.routes');
const reviewRoutes = require('../routes/review.routes');
const ceoCornerRoutes = require('../routes/ceoCorner.routes');
const settingsRoutes = require('../routes/settings.routes');

const app = express();

app.use(
  cors({
    origin(origin, cb) {
      const allowed = (process.env.FRONTEND_URL || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!origin) return cb(null, true); // server-to-server, curl, same-origin
      if (!allowed.length || allowed.includes(origin)) return cb(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return cb(null, true);
      if (/\.vercel\.app$/.test(new URL(origin).hostname)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'gods-own-store-api', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/ceo-corner', ceoCornerRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/*', (req, res) => res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` }));
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});
// Vercel @vercel/node invokes (req, res) directly; export the Express app.
// Netlify/Lambda consumers can use the serverless-http wrapped handler.
const serverlessHandler = serverless(app);

module.exports = app;
module.exports.app = app;
module.exports.handler = serverlessHandler;

// Start a real HTTP server when run directly (local dev).
// On Vercel / serverless platforms the exported handler above is used instead.
if (require.main === module) {
  const PORT = Number(process.env.PORT) || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  });
}
