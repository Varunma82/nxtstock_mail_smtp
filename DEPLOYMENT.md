# MailBlast Deployment Guide (GitHub, Render.com Manual Setup & UptimeRobot)

Follow this step-by-step guide to push your code to GitHub, manually configure your web service and PostgreSQL database on Render.com, and keep the server running 24/7 using UptimeRobot.

---

## Step 1: Commit and Push Code to GitHub

*(Your code has already been successfully pushed to `https://github.com/Varunma82/nxtstock_mail_smtp`! If you make further local changes, commit them with these commands):*
```bash
git add .
git commit -m "update code configuration"
git push origin main
```

---

## Step 2: Create a PostgreSQL Database on Render (Manually)

1. Log in to your [Render Dashboard](https://dashboard.render.com/).
2. Click the **New +** button in the top-right corner and select **PostgreSQL**.
3. Configure the database details:
   - **Name**: `mailblast-db`
   - **Database Name**: `mailblast` (or leave empty)
   - **User**: `mailblast_user` (or leave empty)
   - **Region**: Choose the region closest to you (e.g., Singapore or Oregon).
   - **PostgreSQL Version**: `15` or `16`
4. Scroll down and select the **Free** instance plan.
5. Click **Create Database**.
6. Wait for the status to show **Available**.
7. Copy the **Internal Database URL** (e.g., `postgres://mailblast_user:password@hostname/mailblast`). *We will need this for the Web Service.*

---

## Step 3: Create a Web Service on Render (Manually)

1. Return to the Render Dashboard.
2. Click the **New +** button in the top-right corner and select **Web Service**.
3. Select **Build and deploy from a Git repository**.
4. Connect your GitHub repository: **`nxtstock_mail_smtp`**.
5. Configure the Web Service:
   - **Name**: `mailblast`
   - **Region**: Choose the same region you selected for the database.
   - **Branch**: `main`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
6. Scroll down and select the **Free** instance plan.
7. Click the **Advanced** button to expand settings, then click **Add Environment Variable** to add the following variables:

| Key | Value | Notes |
|---|---|---|
| `DATABASE_URL` | *Paste your copied Internal Database URL* | Links the Web Service to your Postgres DB |
| `SMTP_HOST` | `smtp.hostinger.com` | Hostinger SMTP server |
| `SMTP_PORT` | `465` | SSL Port |
| `SMTP_USER` | `hr@nxtstock.in` | Hostinger email |
| `SMTP_PASS` | `YourHostingerPassword` | Hostinger email password |
| `SMTP_FROM` | `HR <hr@nxtstock.in>` | Name and email shown to recipients |
| `RATE_LIMIT_DELAY_MS` | `2000` | Delay between email sends |

8. Click **Create Web Service**.
9. Once the deployment log completes and shows **Live**, you can click the URL at the top of the dashboard to open your application!

---

## Step 4: Keep Server Active 24/7 with UptimeRobot

Render's free web services automatically spin down (go to sleep) after 15 minutes of inactivity. To prevent this and keep your email scheduler running continuously in the background, set up a free monitor:

1. Copy your live Render website URL (e.g., `https://mailblast-xxx.onrender.com`).
2. Go to [uptimerobot.com](https://uptimerobot.com/) and create a free account.
3. In the Dashboard, click **Add New Monitor**.
4. Configure the monitor details:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `MailBlast Keep-Alive`
   - **URL (or IP)**: Add `/api/health` to the end of your website URL (e.g., `https://mailblast-xxx.onrender.com/api/health`)
   - **Monitoring Interval**: `Every 5 minutes`
5. Click **Create Monitor**.

UptimeRobot will ping your server's health check endpoint every 5 minutes, preventing the container from sleeping, which keeps your outreach schedules active!
