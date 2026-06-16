# MailBlast Deployment Guide (GitHub, Render.com & UptimeRobot)

Follow this step-by-step guide to push your code to GitHub, deploy it for free on Render.com with a linked PostgreSQL database, and keep the server running 24/7 using UptimeRobot.

---

## Step 1: Commit and Push Code to GitHub

1. **Open your terminal** and navigate to the project directory:
   ```bash
   cd /Users/varun/Desktop/LinkedIn-sales-navigator
   ```

2. **Initialize a Git repository** (if not already initialized):
   ```bash
   git init
   ```

3. **Stage all changes**:
   ```bash
   git add .
   ```
   *(Note: Your `.env` and `data/` folders are safely ignored in `.gitignore` so your passwords and local test databases won't be exposed).*

4. **Commit your changes**:
   ```bash
   git commit -m "feat: implement postgres database engine and render blueprint configuration"
   ```

5. **Create a new repository on GitHub**:
   - Go to [github.com](https://github.com/) and click **New Repository**.
   - Set a name (e.g. `mailblast-smtp`).
   - Leave it **Private** (recommended) or Public.
   - Do NOT initialize with a README, gitignore, or license.

6. **Link and push to your GitHub repository**:
   *(Replace `your-username/your-repo` with your actual repository URL)*
   ```bash
   git remote add origin https://github.com/your-username/your-repo.git
   git branch -M main
   git push -u origin main
   ```

---

## Step 2: Deploy to Render.com

Render supports automatic deployments. Because we added a `render.yaml` blueprint file, Render will automatically set up both the Node server and your PostgreSQL database!

1. Go to [render.com](https://render.com/) and sign up or log in.
2. Click **Blueprints** in the top navigation bar.
3. Click **New Blueprint Instance**.
4. Connect your GitHub account and select your repository (`your-username/your-repo`).
5. Render will detect the `render.yaml` configuration and list the services to create:
   - **Service name**: `mailblast` (Web Service)
   - **Database name**: `mailblast-db` (PostgreSQL Database - Free Plan)
6. Under **Environment Variables**, Render will prompt you to input the fields marked `sync: false` in `render.yaml`:
   - `SMTP_HOST`: `smtp.hostinger.com`
   - `SMTP_PORT`: `465`
   - `SMTP_USER`: `hr@nxtstock.in`
   - `SMTP_PASS`: `YourHostingerPassword`
   - `SMTP_FROM`: `HR <hr@nxtstock.in>`
7. Click **Deploy**.
8. Render will provision the free PostgreSQL database and build/run your Node application. Once the status shows **Live**, click on the Web Service link to open your application in the browser!

---

## Step 3: Keep Server Active 24/7 with UptimeRobot

Render's free tier Web Services spin down (go to sleep) after 15 minutes of inactivity. When asleep, your background campaign schedules won't run. 

To keep the server awake and running continuously 24/7, you can set up a free uptime monitor that pings your server's health check endpoint every 5 minutes:

1. Copy your live Render website URL (e.g., `https://mailblast.onrender.com`).
2. Go to [uptimerobot.com](https://uptimerobot.com/) and create a free account.
3. Go to the Dashboard and click **Add New Monitor**.
4. Configure the monitor details:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `MailBlast Keep-Alive`
   - **URL (or IP)**: Add `/api/health` to your website URL (e.g., `https://mailblast.onrender.com/api/health`)
   - **Monitoring Interval**: `Every 5 minutes`
5. Click **Create Monitor**.

UptimeRobot will now make a lightweight request to your application's health endpoint every 5 minutes, preventing the container from sleeping. Your email sequences and IMAP reply scans will run continuously in the background!
