const nodemailer = require('nodemailer');
const dbService = require('./dbService');
const imapService = require('./imapService');

let transporter = null;
let isProcessing = false; // Prevent overlapping runs

/**
 * Initialize the Nodemailer transporter.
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
 * Replace {{variable}} placeholders with recipient data.
 */
function interpolateTemplate(template, rowData) {
  if (!template) return '';
  return template.replace(/\{\{(\w+(?:\s+\w+)*)\}\}/g, (match, key) => {
    if (rowData[key] !== undefined) return rowData[key];
    const lowerKey = key.toLowerCase();
    for (const [k, v] of Object.entries(rowData)) {
      if (k.toLowerCase() === lowerKey) return v;
    }
    return match;
  });
}

/**
 * Send a specific sequence step to a recipient.
 */
async function sendStepEmail(campaign, recipient) {
  if (!transporter) initTransporter();

  const stepIndex = recipient.currentStepIndex;
  const step = campaign.steps[stepIndex];
  if (!step) {
    throw new Error(`Step index ${stepIndex} not found in campaign steps.`);
  }

  const toEmail = recipient.email;
  const rowData = recipient.data;

  // Personalize subject & body
  let subject = interpolateTemplate(step.subject, rowData);
  const body = interpolateTemplate(step.body, rowData);

  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const mailOptions = {
    from: fromAddress,
    to: toEmail,
  };

  if (step.isHtml) {
    mailOptions.html = body;
  } else {
    mailOptions.text = body;
  }

  // Setup Threading for Follow-ups (Step index > 0)
  if (stepIndex > 0) {
    // Find the message-ID of the first email (Step 0) to thread the conversation
    const initialSend = recipient.history.find(h => h.stepIndex === 0 && h.status === 'sent');
    if (initialSend && initialSend.messageId) {
      mailOptions.inReplyTo = initialSend.messageId;
      mailOptions.references = [initialSend.messageId];
      
      // Enforce Re: subject if not already present
      if (!subject.toLowerCase().startsWith('re:')) {
        subject = `Re: ${subject}`;
      }
    }
  }

  mailOptions.subject = subject;

  console.log(`Sending Campaign [${campaign.name}] Step ${stepIndex + 1} to ${toEmail}...`);
  const info = await transporter.sendMail(mailOptions);
  
  // Extract messageId from SMTP info
  const messageId = info.messageId ? info.messageId.replace(/[<>]/g, '') : null;
  console.log(`Email sent. Message-ID: ${messageId}`);
  
  return {
    messageId,
    subject,
  };
}

/**
 * Calculate if a step is due for a recipient.
 */
function isStepDue(campaign, recipient) {
  if (recipient.status !== 'pending' && recipient.status !== 'sent') {
    return false;
  }

  const stepIndex = recipient.currentStepIndex;
  
  if (stepIndex >= campaign.steps.length) {
    return false;
  }

  const step = campaign.steps[stepIndex];

  if (stepIndex === 0 && recipient.status === 'pending') {
    return true;
  }

  if (!recipient.lastSentAt) {
    return stepIndex === 0;
  }

  const prevStep = campaign.steps[stepIndex - 1];
  const daysDiff = step.day - (prevStep ? prevStep.day : 0);

  let delayMs = 0;
  if (campaign.timeScale === 'test_seconds') {
    delayMs = daysDiff * 10 * 1000; // 1 day = 10 seconds
  } else if (campaign.timeScale === 'test_minutes') {
    delayMs = daysDiff * 60 * 1000; // 1 day = 1 minute
  } else {
    delayMs = daysDiff * 24 * 60 * 60 * 1000; // 1 day = 24 hours
  }

  const elapsedMs = Date.now() - new Date(recipient.lastSentAt).getTime();
  return elapsedMs >= delayMs;
}

/**
 * Scan for replies for a campaign and mark recipients as 'replied'.
 */
async function checkCampaignReplies(campaignId) {
  const campaign = await dbService.getCampaign(campaignId);
  if (!campaign || campaign.status !== 'active') return 0;

  const activeRecipients = campaign.recipients.filter(
    (r) => r.status === 'sent' && r.currentStepIndex > 0
  );

  if (activeRecipients.length === 0) return 0;

  const emailsToCheck = activeRecipients.map((r) => r.email);
  
  try {
    const repliedEmails = await imapService.scanForReplies(emailsToCheck, campaign.createdAt);

    if (repliedEmails.length > 0) {
      await dbService.updateCampaign(campaignId, (camp) => {
        repliedEmails.forEach((email) => {
          const rec = camp.recipients.find((r) => r.email.toLowerCase() === email.toLowerCase());
          if (rec && rec.status !== 'replied') {
            rec.status = 'replied';
            camp.logs.unshift({
              timestamp: new Date().toISOString(),
              type: 'success',
              message: `Recipient ${rec.email} replied. Stopped subsequent follow-ups.`,
            });
          }
        });
      });
      return repliedEmails.length;
    }
  } catch (err) {
    console.error(`IMAP scan error for campaign ${campaignId}:`, err);
    await dbService.addLog(campaignId, 'error', `IMAP check failed: ${err.message}`);
    throw err;
  }

  return 0;
}

/**
 * Send due emails for a campaign.
 */
async function sendCampaignDueEmails(campaignId) {
  const campaign = await dbService.getCampaign(campaignId);
  if (!campaign || campaign.status !== 'active') return 0;

  const dueRecipients = campaign.recipients.filter((r) => isStepDue(campaign, r));
  if (dueRecipients.length === 0) return 0;

  const delay = parseInt(process.env.RATE_LIMIT_DELAY_MS, 10) || 2000;
  let sentCount = 0;

  await dbService.addLog(campaignId, 'info', `Processing sends: found ${dueRecipients.length} recipients due.`);

  for (const recipient of dueRecipients) {
    const stepIndex = recipient.currentStepIndex;
    try {
      const { messageId, subject } = await sendStepEmail(campaign, recipient);
      
      await dbService.updateCampaign(campaignId, (camp) => {
        const rec = camp.recipients.find((r) => r.email === recipient.email);
        if (rec) {
          rec.lastSentAt = new Date().toISOString();
          rec.currentStepIndex++;
          rec.status = rec.currentStepIndex >= camp.steps.length ? 'completed' : 'sent';
          rec.history.push({
            stepIndex,
            subject,
            sentAt: rec.lastSentAt,
            status: 'sent',
            messageId,
            error: null,
          });
        }
      });

      await dbService.addLog(
        campaignId,
        'success',
        `Sent Step ${stepIndex + 1} (${subject}) to ${recipient.email}`
      );
      sentCount++;
    } catch (err) {
      console.error(`Failed to send to ${recipient.email}:`, err);
      await dbService.updateCampaign(campaignId, (camp) => {
        const rec = camp.recipients.find((r) => r.email === recipient.email);
        if (rec) {
          rec.status = 'failed';
          rec.history.push({
            stepIndex,
            subject: camp.steps[stepIndex].subject,
            sentAt: new Date().toISOString(),
            status: 'failed',
            messageId: null,
            error: err.message,
          });
        }
      });
      await dbService.addLog(
        campaignId,
        'error',
        `Failed to send Step ${stepIndex + 1} to ${recipient.email}: ${err.message}`
      );
    }

    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  const updatedCampaign = await dbService.getCampaign(campaignId);
  const remaining = updatedCampaign.recipients.filter(
    (r) => r.status === 'pending' || r.status === 'sent'
  ).length;

  if (remaining === 0 && updatedCampaign.status === 'active') {
    await dbService.updateCampaign(campaignId, (camp) => {
      camp.status = 'completed';
    });
    await dbService.addLog(campaignId, 'info', 'Campaign completed! All recipients processed.');
  }

  return sentCount;
}

/**
 * Background loop to check replies and send due emails for all active campaigns.
 */
async function processAllActiveCampaigns() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const campaigns = (await dbService.getCampaigns()).filter((c) => c.status === 'active');
    for (const campaign of campaigns) {
      console.log(`[Scheduler] Checking campaign: ${campaign.name} (${campaign.id})`);
      
      try {
        await checkCampaignReplies(campaign.id);
      } catch (e) {
        console.error(`[Scheduler] IMAP scan failed for ${campaign.id}`);
      }

      try {
        await sendCampaignDueEmails(campaign.id);
      } catch (e) {
        console.error(`[Scheduler] Send due emails failed for ${campaign.id}`);
      }
    }
  } catch (err) {
    console.error('[Scheduler] Error processing campaigns:', err);
  } finally {
    isProcessing = false;
  }
}

/**
 * Start the scheduler interval.
 */
function startScheduler(intervalMs = 60 * 1000) {
  console.log(`🚀 Campaign scheduler started (checks every ${intervalMs / 1000}s)`);
  
  setTimeout(() => {
    processAllActiveCampaigns();
  }, 5000);

  setInterval(processAllActiveCampaigns, intervalMs);
}

module.exports = {
  checkCampaignReplies,
  sendCampaignDueEmails,
  processAllActiveCampaigns,
  startScheduler,
};
