const { ImapFlow } = require('imapflow');

/**
 * Scan the Hostinger IMAP inbox for replies from a list of recipient emails since a given date.
 * @param {Array<string>} recipientEmails - List of recipient email addresses to check for.
 * @param {Date|string} sinceDate - Check emails received since this date.
 * @returns {Promise<Array<string>>} List of emails that have replied.
 */
async function scanForReplies(recipientEmails, sinceDate) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP credentials not configured in .env');
  }

  const client = new ImapFlow({
    host: 'imap.hostinger.com',
    port: 993,
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    logger: false,
  });

  const repliedEmails = new Set();
  const searchSince = new Date(sinceDate);
  
  // Ensure searchSince is a valid Date
  if (isNaN(searchSince.getTime())) {
    throw new Error(`Invalid sinceDate: ${sinceDate}`);
  }

  // Normalize recipient list to lowercase for comparison
  const recipientSet = new Set(recipientEmails.map(email => String(email).trim().toLowerCase()));

  if (recipientSet.size === 0) {
    return [];
  }

  console.log(`IMAP scanning starting for ${recipientSet.size} recipients since ${searchSince.toISOString()}...`);

  await client.connect();

  const lock = await client.getMailboxLock('INBOX');
  try {
    // Search inbox for messages since searchSince date
    const messages = await client.search({
      since: searchSince,
    });

    console.log(`IMAP search found ${messages.length} total emails in INBOX since campaign start.`);

    // Fetch envelopes for found messages to check their senders
    for (const uid of messages) {
      const msg = await client.fetchOne(uid, { envelope: true });
      if (msg && msg.envelope && msg.envelope.from && msg.envelope.from[0]) {
        const fromAddress = String(msg.envelope.from[0].address || '').trim().toLowerCase();
        
        if (recipientSet.has(fromAddress)) {
          console.log(`IMAP Match: Found reply from ${fromAddress}`);
          repliedEmails.add(fromAddress);
        }
      }
    }
  } finally {
    lock.release();
  }

  await client.logout();
  console.log(`IMAP scanning complete. Found ${repliedEmails.size} replies.`);
  
  return Array.from(repliedEmails);
}

module.exports = {
  scanForReplies,
};
