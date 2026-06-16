const express = require('express');
const router = express.Router();
const dbService = require('../services/dbService');
const campaignService = require('../services/campaignService');
const emailService = require('../services/emailService');

/**
 * POST /api/campaigns
 * Create a new campaign and start sending Step 1 immediately.
 */
router.post('/', async (req, res) => {
  try {
    const { name, emailColumn, steps, recipients, timeScale } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Campaign name is required.' });
    }
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ error: 'No recipients provided.' });
    }
    if (!emailColumn) {
      return res.status(400).json({ error: 'Email column must be specified.' });
    }
    if (!steps || !Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ error: 'At least one email step is required.' });
    }

    // Verify SMTP connection before starting
    try {
      await emailService.verifyConnection();
    } catch (smtpErr) {
      return res.status(500).json({
        error: `SMTP connection failed: ${smtpErr.message}. Verify your SMTP settings in .env.`,
      });
    }

    // Create the campaign in db
    const campaign = await dbService.createCampaign({
      name,
      emailColumn,
      steps,
      recipients,
      timeScale,
    });

    // Run the initial send of due emails (Step 1 - Day 1) in the background
    res.json({
      success: true,
      message: `Campaign "${name}" created successfully with ${recipients.length} recipients. Sending Step 1...`,
      campaignId: campaign.id,
    });

    // Fire off send of due emails in the background
    setTimeout(() => {
      campaignService.sendCampaignDueEmails(campaign.id).catch((err) => {
        console.error(`Background initial send failed for campaign ${campaign.id}:`, err);
      });
    }, 500);

  } catch (err) {
    console.error('Error creating campaign:', err);
    res.status(500).json({ error: err.message || 'Failed to create campaign.' });
  }
});

/**
 * GET /api/campaigns
 * List all campaigns with summarized metrics.
 */
router.get('/', async (req, res) => {
  try {
    const campaigns = await dbService.getCampaigns();
    const summary = campaigns.map((c) => {
      const stats = {
        total: c.recipients.length,
        pending: 0,
        sent: 0,
        replied: 0,
        failed: 0,
        completed: 0,
      };

      c.recipients.forEach((r) => {
        if (stats[r.status] !== undefined) {
          stats[r.status]++;
        }
      });

      return {
        id: c.id,
        name: c.name,
        createdAt: c.createdAt,
        status: c.status,
        timeScale: c.timeScale,
        stepsCount: c.steps.length,
        stats,
      };
    });

    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/campaigns/:id
 * Get full campaign details, recipients, and logs.
 */
router.get('/:id', async (req, res) => {
  try {
    const campaign = await dbService.getCampaign(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/campaigns/:id/toggle
 * Pause or resume a campaign.
 */
router.post('/:id/toggle', async (req, res) => {
  try {
    const campaign = await dbService.getCampaign(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    const newStatus = campaign.status === 'active' ? 'paused' : 'active';
    await dbService.updateCampaign(req.params.id, (camp) => {
      camp.status = newStatus;
    });

    await dbService.addLog(
      req.params.id,
      'info',
      `Campaign status toggled. Now: ${newStatus.toUpperCase()}`
    );

    res.json({ success: true, status: newStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/campaigns/:id/check-replies
 * Manually trigger IMAP checking for replies.
 */
router.post('/:id/check-replies', async (req, res) => {
  try {
    const campaignId = req.params.id;
    const campaign = await dbService.getCampaign(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    await dbService.addLog(campaignId, 'info', 'Manual check for replies requested.');
    const repliesCount = await campaignService.checkCampaignReplies(campaignId);
    
    res.json({
      success: true,
      repliesFound: repliesCount,
      message: `Reply check complete. Found ${repliesCount} new replies.`,
    });
  } catch (err) {
    res.status(500).json({ error: `IMAP check failed: ${err.message}` });
  }
});

/**
 * POST /api/campaigns/:id/send-due
 * Manually trigger sending of due follow-up emails.
 */
router.post('/:id/send-due', async (req, res) => {
  try {
    const campaignId = req.params.id;
    const campaign = await dbService.getCampaign(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    await dbService.addLog(campaignId, 'info', 'Manual process for sending due emails requested.');
    const sentCount = await campaignService.sendCampaignDueEmails(campaignId);

    res.json({
      success: true,
      emailsSent: sentCount,
      message: `Send process complete. Sent ${sentCount} due follow-up emails.`,
    });
  } catch (err) {
    res.status(500).json({ error: `Send process failed: ${err.message}` });
  }
});

/**
 * DELETE /api/campaigns/:id
 * Delete a campaign.
 */
router.delete('/:id', async (req, res) => {
  try {
    const success = await dbService.deleteCampaign(req.params.id);
    res.json({ success, message: 'Campaign deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
