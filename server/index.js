require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
const uploadRoutes = require('./routes/upload');
const emailRoutes = require('./routes/email');
const campaignRoutes = require('./routes/campaign');

app.use('/api/upload', uploadRoutes);
app.use('/api/send', emailRoutes);
app.use('/api/campaigns', campaignRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Handle multer errors
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File is too large. Maximum size is 10MB.' });
  }
  if (err.message && err.message.includes('Only CSV')) {
    return res.status(400).json({ error: err.message });
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Bulk SMTP Mailer running at http://localhost:${PORT}`);
  console.log(`📧 SMTP Host: ${process.env.SMTP_HOST || '(not configured)'}`);
  console.log(`📤 SMTP User: ${process.env.SMTP_USER || '(not configured)'}`);
  console.log(`⏱️  Rate Limit: ${process.env.RATE_LIMIT_DELAY_MS || 2000}ms between emails\n`);

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('⚠️  WARNING: SMTP credentials not set. Copy .env.example to .env and fill in your Hostinger credentials.\n');
  } else {
    // Start campaign background scheduler (runs check every 60 seconds)
    const campaignService = require('./services/campaignService');
    campaignService.startScheduler(60 * 1000);
  }
});
