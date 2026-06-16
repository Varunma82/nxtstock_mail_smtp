const nodemailer = require('nodemailer');

let transporter = null;
let sendingState = {
  isRunning: false,
  cancelled: false,
  total: 0,
  sent: 0,
  failed: 0,
  results: [],
  listeners: [],
};

/**
 * Initialize (or reinitialize) the Nodemailer transporter with Hostinger SMTP.
 */
function initTransporter() {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.hostinger.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 465,
    secure: parseInt(process.env.SMTP_PORT, 10) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });
}

/**
 * Verify the SMTP connection is working.
 */
async function verifyConnection() {
  if (!transporter) initTransporter();
  return transporter.verify();
}

/**
 * Replace {{variable}} placeholders in a template string with row data.
 */
function interpolateTemplate(template, rowData) {
  return template.replace(/\{\{(\w+(?:\s+\w+)*)\}\}/g, (match, key) => {
    // Try exact match first
    if (rowData[key] !== undefined) return rowData[key];
    // Try case-insensitive match
    const lowerKey = key.toLowerCase();
    for (const [k, v] of Object.entries(rowData)) {
      if (k.toLowerCase() === lowerKey) return v;
    }
    return match; // Keep placeholder if no match
  });
}

/**
 * Broadcast progress to all SSE listeners.
 */
function broadcastProgress(event, data) {
  sendingState.listeners.forEach((res) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  });
}

/**
 * Add an SSE listener.
 */
function addListener(res) {
  sendingState.listeners.push(res);
  // Remove listener when connection closes
  res.on('close', () => {
    sendingState.listeners = sendingState.listeners.filter((l) => l !== res);
  });
}

/**
 * Get current sending state (without listeners).
 */
function getState() {
  const { listeners, ...state } = sendingState;
  return state;
}

/**
 * Cancel the current sending operation.
 */
function cancelSending() {
  sendingState.cancelled = true;
}

/**
 * Send bulk emails with rate limiting and progress tracking.
 */
async function sendBulkEmails({ recipients, emailColumn, subject, body, isHtml }) {
  if (!transporter) initTransporter();

  const delay = parseInt(process.env.RATE_LIMIT_DELAY_MS, 10) || 2000;
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;

  // Reset state
  sendingState = {
    ...sendingState,
    isRunning: true,
    cancelled: false,
    total: recipients.length,
    sent: 0,
    failed: 0,
    results: [],
  };

  broadcastProgress('start', {
    total: recipients.length,
    message: `Starting to send ${recipients.length} emails...`,
  });

  for (let i = 0; i < recipients.length; i++) {
    if (sendingState.cancelled) {
      broadcastProgress('cancelled', {
        sent: sendingState.sent,
        failed: sendingState.failed,
        remaining: recipients.length - i,
        message: 'Sending cancelled by user.',
      });
      break;
    }

    const row = recipients[i];
    const toEmail = String(row[emailColumn] || '').trim();

    if (!toEmail || !toEmail.includes('@')) {
      sendingState.failed++;
      const result = {
        index: i + 1,
        email: toEmail || '(empty)',
        status: 'failed',
        error: 'Invalid email address',
      };
      sendingState.results.push(result);
      broadcastProgress('progress', {
        ...result,
        sent: sendingState.sent,
        failed: sendingState.failed,
        total: sendingState.total,
      });
      continue;
    }

    // Interpolate subject and body with row data
    const personalizedSubject = interpolateTemplate(subject, row);
    const personalizedBody = interpolateTemplate(body, row);

    try {
      const mailOptions = {
        from: fromAddress,
        to: toEmail,
        subject: personalizedSubject,
      };

      if (isHtml) {
        mailOptions.html = personalizedBody;
      } else {
        mailOptions.text = personalizedBody;
      }

      await transporter.sendMail(mailOptions);

      sendingState.sent++;
      const result = {
        index: i + 1,
        email: toEmail,
        status: 'sent',
        error: null,
      };
      sendingState.results.push(result);
      broadcastProgress('progress', {
        ...result,
        sent: sendingState.sent,
        failed: sendingState.failed,
        total: sendingState.total,
      });
    } catch (err) {
      sendingState.failed++;
      const result = {
        index: i + 1,
        email: toEmail,
        status: 'failed',
        error: err.message,
      };
      sendingState.results.push(result);
      broadcastProgress('progress', {
        ...result,
        sent: sendingState.sent,
        failed: sendingState.failed,
        total: sendingState.total,
      });
    }

    // Rate limiting delay (skip after last email)
    if (i < recipients.length - 1 && !sendingState.cancelled) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  sendingState.isRunning = false;

  broadcastProgress('complete', {
    sent: sendingState.sent,
    failed: sendingState.failed,
    total: sendingState.total,
    results: sendingState.results,
    message: `Done! ${sendingState.sent} sent, ${sendingState.failed} failed.`,
  });

  return {
    sent: sendingState.sent,
    failed: sendingState.failed,
    total: sendingState.total,
    results: sendingState.results,
  };
}

module.exports = {
  initTransporter,
  verifyConnection,
  sendBulkEmails,
  addListener,
  getState,
  cancelSending,
};
