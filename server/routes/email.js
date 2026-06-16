const express = require('express');
const router = express.Router();
const emailService = require('../services/emailService');

/**
 * POST /api/send
 * Start sending bulk emails.
 * Body: { recipients, emailColumn, subject, body, isHtml }
 */
router.post('/', async (req, res) => {
  try {
    const { recipients, emailColumn, subject, body, isHtml } = req.body;

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ error: 'No recipients provided.' });
    }
    if (!emailColumn) {
      return res.status(400).json({ error: 'Email column not specified.' });
    }
    if (!subject || !body) {
      return res.status(400).json({ error: 'Subject and body are required.' });
    }

    // Verify SMTP connection first
    try {
      await emailService.verifyConnection();
    } catch (smtpErr) {
      return res.status(500).json({
        error: `SMTP connection failed: ${smtpErr.message}. Check your .env credentials.`,
      });
    }

    // Start sending in background
    res.json({
      success: true,
      message: `Started sending to ${recipients.length} recipients. Monitor progress via SSE.`,
    });

    // Fire and forget — progress is tracked via SSE
    emailService.sendBulkEmails({ recipients, emailColumn, subject, body, isHtml });
  } catch (err) {
    console.error('Send error:', err);
    res.status(500).json({ error: err.message || 'Failed to start sending emails.' });
  }
});

/**
 * GET /api/send/progress
 * Server-Sent Events endpoint for real-time progress updates.
 */
router.get('/progress', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  // Send initial state
  const state = emailService.getState();
  res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);

  // Register this connection as a listener
  emailService.addListener(res);
});

/**
 * POST /api/send/cancel
 * Cancel the current sending operation.
 */
router.post('/cancel', (req, res) => {
  emailService.cancelSending();
  res.json({ success: true, message: 'Cancellation requested.' });
});

/**
 * GET /api/send/status
 * Get the current sending status.
 */
router.get('/status', (req, res) => {
  res.json(emailService.getState());
});

/**
 * POST /api/send/verify
 * Verify SMTP connection.
 */
router.post('/verify', async (req, res) => {
  try {
    await emailService.verifyConnection();
    res.json({ success: true, message: 'SMTP connection verified successfully!' });
  } catch (err) {
    res.status(500).json({ error: `SMTP verification failed: ${err.message}` });
  }
});

module.exports = router;
