const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const DB_PATH = path.join(__dirname, '../../data/db.json');
const isPostgres = !!process.env.DATABASE_URL;

// PostgreSQL Connection Pool Configuration
let pool = null;
let pgInitialized = false;

function getPgPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false, // Required for Render Postgres free tier SSL connections
      },
    });
  }
  return pool;
}

/**
 * Automatically create campaigns table in Postgres if not exists.
 */
async function initPgDb() {
  if (pgInitialized) return;
  const p = getPgPool();
  await p.query(`
    CREATE TABLE IF NOT EXISTS campaigns (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      email_column VARCHAR(255) NOT NULL,
      status VARCHAR(50) DEFAULT 'active',
      time_scale VARCHAR(50) DEFAULT 'real',
      steps JSONB NOT NULL,
      recipients JSONB NOT NULL,
      logs JSONB NOT NULL DEFAULT '[]'
    );
  `);
  pgInitialized = true;
}

// Ensure local JSON DB exists
function initJsonDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ campaigns: [] }, null, 2), 'utf8');
  }
}

// ─── JSON File Database Engine Implementation ───
const jsonDb = {
  getCampaigns() {
    initJsonDb();
    const data = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(data);
    return parsed.campaigns || [];
  },

  saveCampaigns(campaigns) {
    initJsonDb();
    fs.writeFileSync(DB_PATH, JSON.stringify({ campaigns }, null, 2), 'utf8');
    return true;
  },

  createCampaign({ name, emailColumn, steps, recipients, timeScale }) {
    const campaigns = this.getCampaigns();
    
    const newCampaign = {
      id: 'camp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      name: name || `Campaign ${new Date().toLocaleDateString()}`,
      createdAt: new Date().toISOString(),
      emailColumn: emailColumn,
      status: 'active',
      timeScale: timeScale || 'real',
      steps: steps.map((s, idx) => ({
        index: idx,
        day: parseInt(s.day, 10),
        subject: s.subject,
        body: s.body,
        isHtml: s.isHtml !== false,
      })),
      recipients: recipients.map((r) => ({
        email: String(r[emailColumn] || '').trim(),
        data: r,
        status: 'pending',
        currentStepIndex: 0,
        lastSentAt: null,
        history: [],
      })),
      logs: [
        {
          timestamp: new Date().toISOString(),
          type: 'info',
          message: `Campaign created with ${recipients.length} recipients.`,
        }
      ]
    };

    campaigns.push(newCampaign);
    this.saveCampaigns(campaigns);
    return newCampaign;
  },

  getCampaign(id) {
    const campaigns = this.getCampaigns();
    return campaigns.find((c) => c.id === id) || null;
  },

  updateCampaign(id, updateFn) {
    const campaigns = this.getCampaigns();
    const idx = campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return null;

    updateFn(campaigns[idx]);
    this.saveCampaigns(campaigns);
    return campaigns[idx];
  },

  deleteCampaign(id) {
    const campaigns = this.getCampaigns();
    const filtered = campaigns.filter((c) => c.id !== id);
    this.saveCampaigns(filtered);
    return true;
  }
};

// ─── PostgreSQL Database Engine Implementation ───
const pgDb = {
  async getCampaigns() {
    await initPgDb();
    const p = getPgPool();
    const res = await p.query(
      `SELECT id, name, created_at as "createdAt", email_column as "emailColumn", 
              status, time_scale as "timeScale", steps, recipients, logs 
       FROM campaigns ORDER BY created_at DESC`
    );
    return res.rows;
  },

  async createCampaign({ name, emailColumn, steps, recipients, timeScale }) {
    await initPgDb();
    const p = getPgPool();

    const id = 'camp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const createdAt = new Date().toISOString();
    const status = 'active';
    const finalSteps = steps.map((s, idx) => ({
      index: idx,
      day: parseInt(s.day, 10),
      subject: s.subject,
      body: s.body,
      isHtml: s.isHtml !== false,
    }));
    const finalRecipients = recipients.map((r) => ({
      email: String(r[emailColumn] || '').trim(),
      data: r,
      status: 'pending',
      currentStepIndex: 0,
      lastSentAt: null,
      history: [],
    }));
    const logs = [
      {
        timestamp: new Date().toISOString(),
        type: 'info',
        message: `Campaign created with ${recipients.length} recipients.`,
      }
    ];

    await p.query(
      `INSERT INTO campaigns (id, name, created_at, email_column, status, time_scale, steps, recipients, logs)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, name, createdAt, emailColumn, status, timeScale || 'real', JSON.stringify(finalSteps), JSON.stringify(finalRecipients), JSON.stringify(logs)]
    );

    return {
      id,
      name,
      createdAt,
      emailColumn,
      status,
      timeScale,
      steps: finalSteps,
      recipients: finalRecipients,
      logs
    };
  },

  async getCampaign(id) {
    await initPgDb();
    const p = getPgPool();
    const res = await p.query(
      `SELECT id, name, created_at as "createdAt", email_column as "emailColumn", 
              status, time_scale as "timeScale", steps, recipients, logs 
       FROM campaigns WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  },

  async updateCampaign(id, updateFn) {
    await initPgDb();
    const p = getPgPool();
    
    // Fetch current state
    const current = await this.getCampaign(id);
    if (!current) return null;

    // Apply update logic
    updateFn(current);

    // Save back to PostgreSQL
    await p.query(
      `UPDATE campaigns 
       SET name = $1, status = $2, steps = $3, recipients = $4, logs = $5 
       WHERE id = $6`,
      [
        current.name,
        current.status,
        JSON.stringify(current.steps),
        JSON.stringify(current.recipients),
        JSON.stringify(current.logs),
        id
      ]
    );

    return current;
  },

  async deleteCampaign(id) {
    await initPgDb();
    const p = getPgPool();
    await p.query('DELETE FROM campaigns WHERE id = $1', [id]);
    return true;
  }
};

// ─── Dual-Engine Wrapper Exports (Asynchronous Interface) ───
module.exports = {
  async getCampaigns() {
    if (isPostgres) return pgDb.getCampaigns();
    return jsonDb.getCampaigns();
  },

  async createCampaign(data) {
    if (isPostgres) return pgDb.createCampaign(data);
    return jsonDb.createCampaign(data);
  },

  async getCampaign(id) {
    if (isPostgres) return pgDb.getCampaign(id);
    return jsonDb.getCampaign(id);
  },

  async updateCampaign(id, updateFn) {
    if (isPostgres) return pgDb.updateCampaign(id, updateFn);
    return jsonDb.updateCampaign(id, updateFn);
  },

  async deleteCampaign(id) {
    if (isPostgres) return pgDb.deleteCampaign(id);
    return jsonDb.deleteCampaign(id);
  },

  async addLog(campaignId, type, message) {
    return this.updateCampaign(campaignId, (campaign) => {
      if (!campaign.logs) campaign.logs = [];
      campaign.logs.unshift({
        timestamp: new Date().toISOString(),
        type,
        message,
      });
      if (campaign.logs.length > 200) {
        campaign.logs = campaign.logs.slice(0, 200);
      }
    });
  }
};
