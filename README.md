# MailBlast — Outreach Campaign Sequence Dashboard

A powerful, dark-themed Node.js outreach campaign manager with Hostinger SMTP/IMAP integration.

## Features
- **Multi-Day Outreach Campaigns**: Create email sequences that send follow-ups based on day delays.
- **Threaded Follow-Ups**: Automatically replies in the same conversation thread as previous steps (using SMTP `In-Reply-To`/`References` headers).
- **IMAP Reply-Halting**: Connects to Hostinger IMAP to check for replies from leads and automatically halts subsequent follow-ups.
- **Dual-Engine DB Support**: Runs locally on a JSON database fallback (`data/db.json`) and automatically switches to PostgreSQL in production.
- **Render.com Deployment Configuration**: Pre-packaged with `render.yaml` for 1-click database and web server provisioning.

## Getting Started

### Local Setup
1. Configure SMTP & IMAP in `.env`.
2. Start the server:
   ```bash
   npm install
   npm run dev
   ```

### Production Setup
See [DEPLOYMENT.md](DEPLOYMENT.md) for step-by-step guidelines on deploying to GitHub, Render Postgres, and setting up UptimeRobot monitors.
