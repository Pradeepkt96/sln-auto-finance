const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');

dotenv.config();

const app = express();

// Middleware
const configuredOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://sln-auto-finance.vercel.app',
  ...configuredOrigins,
]);

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Auth-Refresh'],
}));
app.use(express.json());

// Routes
app.use('/auth', require('./routes/authRoutes'));
app.use('/customerDetails', require('./routes/customerRoutes'));
app.use('/loans', require('./routes/loanRoutes'));
app.use('/dashboard', require('./routes/dashboardRoutes'));
app.use('/userDetails', require('./routes/customerPortalRoutes'));

app.get('/', (req, res) => {
  res.send('API is running...');
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

startServer();
