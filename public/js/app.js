/* ═══════════════════════════════════════════════
   MailBlast — Outreach Campaign Sequence Dashboard Logic
   ═══════════════════════════════════════════════ */

(() => {
  'use strict';

  // ─── Constants: Default Sequences ─────────────
  const DEFAULT_STEPS = [
    {
      day: 1,
      subject: "More enrollments for {{Course Name}} — quick idea",
      body: `Hi {{First Name}},\n\nI came across {{Course Name}} and noticed you're doing solid work teaching stock market concepts.\n\nMost coaching brands we work with are sitting on an untapped opportunity — their content is great but their paid ads aren't converting at the CPL they deserve.\n\nAt NxtStock, we run full-funnel Meta & Google campaigns exclusively for coaching businesses. We've managed ₹12Cr+ in ad spend and helped 20+ coaches scale enrollments predictably.\n\nWe'd love to run a free growth audit for your brand — no commitment, just a clear picture of where your biggest opportunity is.\n\nWorth a quick chat?\n\n→ nxtstock.onrender.com\n\nWarm regards,\nParvesh Jangra\nNxtStock — Performance Marketing for Coaching Brands\n+91 95309 96291`,
      isHtml: false
    },
    {
      day: 3,
      subject: "Re: More enrollments for {{Course Name}} — quick idea",
      body: `Hi {{First Name}},\n\nJust following up on my last email in case it got buried.\n\nOne thing I see a lot with stock market coaching brands — great organic content, but the moment they run ads, the CPL shoots up because the funnel isn't built for paid traffic.\n\nWe fix exactly that: ads + landing page + lead follow-up, all aligned.\n\nHappy to share what's working for similar coaching businesses right now — just reply with a good time and I'll set it up.\n\nParvesh\nNxtStock | nxtstock.onrender.com`,
      isHtml: false
    },
    {
      day: 7,
      subject: "3 things killing your stock market course ads (free audit inside)",
      body: `Hi {{First Name}},\n\nSharing something useful even if we don't end up working together.\n\nThe 3 biggest reasons stock market course ads bleed money:\n\n1. Wrong audience — targeting "interested in stock market" is too broad. We layer intent signals on top.\n2. Weak landing page — most coaching pages aren't built for cold paid traffic. Visitors don't convert.\n3. No lead nurture — 80% of leads don't buy on day 1. If you're not following up via WhatsApp/email, you're leaving money on the table.\n\nWe solve all three as part of our standard onboarding.\n\nIf you'd like us to review your current setup and tell you exactly what's costing you enrollments — completely free — just reply and we'll get it done this week.\n\nParvesh\nNxtStock | nxtstock.onrender.com`,
      isHtml: false
    },
    {
      day: 12,
      subject: "How a coaching brand went from ₹800 CPL to ₹320 CPL in 6 weeks",
      body: `Hi {{First Name}},\n\nQuick story —\n\nA stock market coaching client came to us spending ₹800 per lead with patchy enrollment numbers. We rebuilt their funnel, tightened their ad targeting, and added a WhatsApp follow-up flow.\n\nWithin 6 weeks: CPL dropped to ₹320 and batch enrollments doubled.\n\nThe strategy isn't complicated — but it needs to be set up right from day one.\n\nWe have 3 strategy call slots open this month for new coaching brands.\n\nIf you'd like one: nxtstock.onrender.com → "Book a Strategy Call" — it's free.\n\nParvesh\nNxtStock | +91 95309 96291`,
      isHtml: false
    },
    {
      day: 18,
      subject: "Closing the loop, {{First Name}}",
      body: `Hi {{First Name}},\n\nI've reached out a few times and haven't heard back — which usually means one of two things: either the timing isn't right, or this isn't a priority right now. Both are completely fine.\n\nI'll stop following up after this, but if you ever want to explore what better ad performance could look like for {{Course Name}}, we're always happy to help.\n\nYou can book a free strategy call anytime at nxtstock.onrender.com.\n\nWishing you great batch numbers ahead.\n\nParvesh\nNxtStock | nxtstock.onrender.com`,
      isHtml: false
    }
  ];

  // ─── Application State ────────────────────────
  let campaigns = [];
  let currentCampaignId = null;
  let activeDetailsPolling = null;

  // New campaign wizard state
  let uploadedData = null; // { headers, emailColumn, totalRows, data }
  let editedSteps = []; // Deep copy of DEFAULT_STEPS
  let activeStepIndex = 0; // Tab composer active step index

  // ─── DOM Helper & Elements ────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // Layout Sections
  const dashboardSection = $('#dashboardSection');
  const campaignDetailsSection = $('#campaignDetailsSection');
  const wizardContainer = $('#wizardContainer');

  // Dashboard & Header Actions
  const showWizardBtn = $('#showWizardBtn');
  const campaignsListBody = $('#campaignsListBody');
  const verifySmtpBtn = $('#verifySmtpBtn');

  // Details Section Elements
  const backToDashboardBtn = $('#backToDashboardBtn');
  const detailsCampaignName = $('#detailsCampaignName');
  const detailsCampaignMeta = $('#detailsCampaignMeta');
  const toggleCampaignStatusBtn = $('#toggleCampaignStatusBtn');
  const checkRepliesBtn = $('#checkRepliesBtn');
  const sendDueBtn = $('#sendDueBtn');
  const deleteCampaignBtn = $('#deleteCampaignBtn');

  const statsTotal = $('#statsTotal');
  const statsSent = $('#statsSent');
  const statsReplied = $('#statsReplied');
  const statsCompleted = $('#statsCompleted');
  const detailsRecipientsBody = $('#detailsRecipientsBody');
  const detailsLogsBody = $('#detailsLogsBody');

  // Wizard Steps & Indicators
  const wizardPanels = $$('#wizardContainer .step-panel');
  const wizardStepsIndicator = $$('#wizardContainer .step');
  const wizardConnectors = $$('#wizardContainer .step-connector');
  const cancelWizardBtn = $('#cancelWizardBtn');

  // Wizard Step 1: Upload
  const dropzone = $('#dropzone');
  const fileInput = $('#fileInput');
  const uploadProgress = $('#uploadProgress');
  const progressFill = $('.progress-fill');
  const progressText = $('.progress-text');
  const fileInfo = $('#fileInfo');
  const fileName = $('#fileName');
  const fileMeta = $('#fileMeta');
  const removeFileBtn = $('#removeFileBtn');
  const emailColumnSelect = $('#emailColumnSelect');
  const previewHead = $('#previewHead');
  const previewBody = $('#previewBody');
  const previewCount = $('#previewCount');
  const goToCompose = $('#goToCompose');

  // Wizard Step 2: Compose Sequence
  const campaignNameInput = $('#campaignNameInput');
  const timeScaleSelect = $('#timeScaleSelect');
  const sequenceTabsContainer = $('#sequenceTabsContainer');
  const variableChips = $('#variableChips');
  const emailSubject = $('#emailSubject');
  const stepDayInput = $('#stepDayInput');
  const emailBody = $('#emailBody');
  const htmlToggle = $('#htmlToggle');
  const previewEmailBtn = $('#previewEmailBtn');
  const emailPreview = $('#emailPreview');
  const backToUpload = $('#backToUpload');
  const goToSend = $('#goToSend');

  // Wizard Step 3: Launch
  const sendSummary = $('#sendSummary');
  const confirmRecipients = $('#confirmRecipients');
  const confirmStepsCount = $('#confirmStepsCount');
  const confirmTimeScale = $('#confirmTimeScale');
  const sequenceSummaryList = $('#sequenceSummaryList');
  const backToCompose = $('#backToCompose');
  const startSendBtn = $('#startSendBtn');

  // ─── Toast Notifications ──────────────────────
  function showToast(message, type = 'info') {
    const container = $('#toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
      success: '✓',
      error: '✗',
      info: 'ℹ',
      warning: '⚠',
    };

    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'toastOut 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }

  // ─── Section Transitions ──────────────────────
  function showSection(section) {
    // Clear details polling if exiting details section
    if (section !== campaignDetailsSection && activeDetailsPolling) {
      clearInterval(activeDetailsPolling);
      activeDetailsPolling = null;
    }

    // Hide all main elements
    dashboardSection.classList.remove('active');
    campaignDetailsSection.classList.remove('active');
    wizardContainer.classList.add('hidden');

    dashboardSection.classList.add('hidden');
    campaignDetailsSection.classList.add('hidden');

    if (section === wizardContainer) {
      wizardContainer.classList.remove('hidden');
    } else {
      section.classList.remove('hidden');
      section.classList.add('active');
    }
  }

  // ─── Campaigns Dashboard ──────────────────────
  async function loadCampaigns() {
    try {
      const res = await fetch('/api/campaigns');
      if (!res.ok) throw new Error('Failed to load campaigns.');
      campaigns = await res.json();
      renderCampaignsList();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderCampaignsList() {
    if (campaigns.length === 0) {
      campaignsListBody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
            No campaigns found. Click "New Campaign" to create your first outreach sequence!
          </td>
        </tr>`;
      return;
    }

    campaignsListBody.innerHTML = campaigns
      .map((c) => {
        const stats = c.stats;
        const total = stats.total;
        const sent = stats.sent;
        const replied = stats.replied;
        const completed = stats.completed;
        const percentReplied = total > 0 ? Math.round((replied / total) * 100) : 0;

        const dateStr = new Date(c.createdAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        const timeScaleLabels = {
          real: 'Real Days',
          test_minutes: 'Test Mins',
          test_seconds: 'Test Secs',
        };

        return `
          <tr class="campaign-row" data-id="${c.id}" style="cursor: pointer;">
            <td><strong>${escapeHtml(c.name)}</strong></td>
            <td><span class="badge-status ${c.status}">${c.status}</span></td>
            <td>${total}</td>
            <td>${sent}</td>
            <td><span class="${replied > 0 ? 'text-success' : ''}" style="font-weight:600;">${replied} (${percentReplied}%)</span></td>
            <td>${completed}</td>
            <td><span style="font-size:0.8rem; color: var(--text-muted);">${timeScaleLabels[c.timeScale] || c.timeScale}</span></td>
            <td><span style="font-size:0.85rem; color: var(--text-muted);">${dateStr}</span></td>
            <td style="text-align: right;" onclick="event.stopPropagation();">
              <button class="btn btn-ghost btn-sm details-btn" data-id="${c.id}">View</button>
            </td>
          </tr>`;
      })
      .join('');

    // Attach click events
    $$('.campaign-row').forEach((row) => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-id');
        openCampaignDetails(id);
      });
    });

    $$('.details-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        openCampaignDetails(id);
      });
    });
  }

  // ─── Campaign Details View ────────────────────
  async function openCampaignDetails(campaignId) {
    currentCampaignId = campaignId;
    showSection(campaignDetailsSection);
    
    // Fetch and render immediately
    await refreshCampaignDetails();

    // Start polling every 3 seconds for active/pending campaigns
    if (activeDetailsPolling) clearInterval(activeDetailsPolling);
    activeDetailsPolling = setInterval(async () => {
      await refreshCampaignDetails(true);
    }, 3000);
  }

  async function refreshCampaignDetails(silent = false) {
    try {
      const res = await fetch(`/api/campaigns/${currentCampaignId}`);
      if (!res.ok) {
        if (res.status === 404) {
          showToast('Campaign not found', 'error');
          showSection(dashboardSection);
          loadCampaigns();
          return;
        }
        throw new Error('Failed to refresh details');
      }
      const c = await res.json();
      renderCampaignDetails(c);
    } catch (err) {
      if (!silent) showToast(err.message, 'error');
    }
  }

  function renderCampaignDetails(c) {
    detailsCampaignName.textContent = c.name;
    
    const timeScaleLabels = {
      real: 'Real Days scale',
      test_minutes: 'Testing scale (1 Day = 1 Minute)',
      test_seconds: 'Testing scale (1 Day = 10 Seconds)',
    };
    
    const dateStr = new Date(c.createdAt).toLocaleDateString(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    detailsCampaignMeta.textContent = `Created on ${dateStr} · ${timeScaleLabels[c.timeScale] || c.timeScale} · ${c.steps.length} sequence steps`;

    // Pause/Resume button state
    if (c.status === 'active') {
      toggleCampaignStatusBtn.textContent = 'Pause Campaign';
      toggleCampaignStatusBtn.className = 'btn btn-ghost btn-sm';
    } else if (c.status === 'paused') {
      toggleCampaignStatusBtn.textContent = 'Resume Campaign';
      toggleCampaignStatusBtn.className = 'btn btn-ghost btn-sm text-success';
    } else {
      toggleCampaignStatusBtn.textContent = 'Completed';
      toggleCampaignStatusBtn.className = 'btn btn-ghost btn-sm';
      toggleCampaignStatusBtn.disabled = true;
    }

    // Calculate details stats
    const total = c.recipients.length;
    let sent = 0;
    let replied = 0;
    let completed = 0;

    c.recipients.forEach((r) => {
      if (r.status === 'sent') sent++;
      if (r.status === 'replied') replied++;
      if (r.status === 'completed') completed++;
    });

    statsTotal.textContent = total;
    statsSent.textContent = sent;
    statsReplied.textContent = replied;
    statsCompleted.textContent = completed;

    // Recipient list table
    detailsRecipientsBody.innerHTML = c.recipients
      .map((r) => {
        const dateStr = r.lastSentAt
          ? new Date(r.lastSentAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
          : '--';
        const stepNum = r.currentStepIndex;
        const stepLabel = stepNum < c.steps.length ? `Step ${stepNum + 1}` : 'Finished';
        
        return `
          <tr>
            <td class="email-col">${escapeHtml(r.email)}</td>
            <td><span style="font-size:0.8rem; color: var(--text-muted);">${stepLabel}</span></td>
            <td><span class="badge-status ${r.status}">${r.status}</span></td>
            <td><span style="font-size:0.8rem; color: var(--text-muted);">${dateStr}</span></td>
          </tr>`;
      })
      .join('');

    // Logs entries
    if (!c.logs || c.logs.length === 0) {
      detailsLogsBody.innerHTML = `<div style="text-align:center; color: var(--text-muted); padding: 20px 0;">No logs yet.</div>`;
    } else {
      detailsLogsBody.innerHTML = c.logs
        .map((log) => {
          const time = new Date(log.timestamp).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          
          let logClass = '';
          if (log.type === 'success') logClass = 'text-success';
          if (log.type === 'error') logClass = 'log-error';

          return `
            <div style="padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.03); display: flex; gap: 8px;">
              <span style="color: var(--text-muted); flex-shrink: 0;">[${time}]</span>
              <span class="${logClass}">${escapeHtml(log.message)}</span>
            </div>`;
        })
        .join('');
    }
  }

  // ─── Details View Controls ────────────────────
  toggleCampaignStatusBtn.addEventListener('click', async () => {
    try {
      const res = await fetch(`/api/campaigns/${currentCampaignId}/toggle`, { method: 'POST' });
      if (!res.ok) throw new Error('Toggle status failed');
      const data = await res.json();
      showToast(`Campaign status updated to ${data.status.toUpperCase()}`, 'success');
      await refreshCampaignDetails();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  checkRepliesBtn.addEventListener('click', async () => {
    checkRepliesBtn.disabled = true;
    showToast('Connecting to Hostinger IMAP to scan inbox...', 'info');
    try {
      const res = await fetch(`/api/campaigns/${currentCampaignId}/check-replies`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'IMAP reply scan failed');
      showToast(`IMAP search completed. Found ${data.repliesFound} new replies!`, 'success');
      await refreshCampaignDetails();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      checkRepliesBtn.disabled = false;
    }
  });

  sendDueBtn.addEventListener('click', async () => {
    sendDueBtn.disabled = true;
    showToast('Scanning schedule for due emails...', 'info');
    try {
      const res = await fetch(`/api/campaigns/${currentCampaignId}/send-due`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Triggering sends failed');
      showToast(`Campaign sent ${data.emailsSent} due emails.`, 'success');
      await refreshCampaignDetails();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      sendDueBtn.disabled = false;
    }
  });

  deleteCampaignBtn.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to delete this campaign? All logs and metrics will be lost.')) return;
    deleteCampaignBtn.disabled = true;
    try {
      const res = await fetch(`/api/campaigns/${currentCampaignId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      showToast('Campaign deleted successfully.', 'success');
      showSection(dashboardSection);
      loadCampaigns();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      deleteCampaignBtn.disabled = false;
    }
  });

  backToDashboardBtn.addEventListener('click', () => {
    showSection(dashboardSection);
    loadCampaigns();
  });

  // ─── Wizard: Navigation and Cancelling ────────
  showWizardBtn.addEventListener('click', () => {
    // Reset wizard variables
    uploadedData = null;
    editedSteps = JSON.parse(JSON.stringify(DEFAULT_STEPS)); // Deep copy defaults
    activeStepIndex = 0;
    
    // Clear inputs
    campaignNameInput.value = '';
    timeScaleSelect.value = 'real';
    fileInput.value = '';
    fileInfo.classList.add('hidden');
    dropzone.classList.remove('hidden');

    showSection(wizardContainer);
    navigateToWizardStep(1);
  });

  cancelWizardBtn.addEventListener('click', () => {
    if (confirm('Cancel campaign creation? All settings will be lost.')) {
      showSection(dashboardSection);
      loadCampaigns();
    }
  });

  function navigateToWizardStep(step) {
    // Show active wizard panel
    wizardPanels.forEach((panel, i) => {
      panel.classList.toggle('active', i === step - 1);
    });

    // Update wizard steps indicator
    wizardStepsIndicator.forEach((indicator, i) => {
      const s = i + 1;
      indicator.classList.remove('active', 'completed');
      if (s === step) indicator.classList.add('active');
      if (s < step) indicator.classList.add('completed');
    });

    // Update connectors
    wizardConnectors.forEach((connector, i) => {
      connector.classList.toggle('active', i < step - 1);
    });
  }

  // ─── Wizard Step 1: Upload Mailing List ────────
  // Drag & drop handlers
  dropzone.addEventListener('click', () => fileInput.click());

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) handleWizardUpload(files[0]);
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) handleWizardUpload(fileInput.files[0]);
  });

  async function handleWizardUpload(file) {
    const validExts = ['.csv', '.xls', '.xlsx'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();

    if (!validExts.includes(ext)) {
      showToast('Please upload a CSV or Excel file.', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('File is too large. Maximum size is 10MB.', 'error');
      return;
    }

    dropzone.classList.add('hidden');
    uploadProgress.classList.remove('hidden');
    progressFill.style.width = '30%';
    progressText.textContent = 'Uploading file...';

    const formData = new FormData();
    formData.append('file', file);

    try {
      progressFill.style.width = '60%';
      progressText.textContent = 'Parsing leads list...';

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Upload failed.');

      progressFill.style.width = '100%';
      progressText.textContent = 'Done!';

      setTimeout(() => {
        uploadProgress.classList.add('hidden');
        displayWizardUpload(file.name, result);
      }, 500);
    } catch (err) {
      showToast(err.message, 'error');
      uploadProgress.classList.add('hidden');
      dropzone.classList.remove('hidden');
      progressFill.style.width = '0%';
    }
  }

  function displayWizardUpload(name, result) {
    uploadedData = result;

    fileName.textContent = name;
    fileMeta.textContent = `${result.totalRows} leads · ${result.headers.length} headers`;

    // Populate email column selector
    emailColumnSelect.innerHTML = '';
    result.headers.forEach((h) => {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = h;
      if (h.toLowerCase() === 'email' || h === result.emailColumn) opt.selected = true;
      emailColumnSelect.appendChild(opt);
    });

    // Populate preview table
    previewCount.textContent = `${result.totalRows} rows`;
    const previewRows = result.data.slice(0, 5);

    previewHead.innerHTML = `<tr>${result.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
    previewBody.innerHTML = previewRows
      .map(
        (row) =>
          `<tr>${result.headers
            .map((h) => {
              const isEmail = h === emailColumnSelect.value;
              return `<td class="${isEmail ? 'email-col' : ''}">${escapeHtml(String(row[h] || ''))}</td>`;
            })
            .join('')}</tr>`
      )
      .join('');

    if (result.totalRows > 5) {
      previewBody.innerHTML += `<tr><td colspan="${result.headers.length}" style="text-align:center; color: var(--text-muted); font-style: italic;">...and ${result.totalRows - 5} more rows</td></tr>`;
    }

    fileInfo.classList.remove('hidden');
    showToast(`Parsed list with ${result.totalRows} contacts!`, 'success');
  }

  removeFileBtn.addEventListener('click', () => {
    uploadedData = null;
    fileInput.value = '';
    fileInfo.classList.add('hidden');
    dropzone.classList.remove('hidden');
  });

  goToCompose.addEventListener('click', () => {
    if (!uploadedData) {
      showToast('Please upload a mailing list first.', 'error');
      return;
    }
    
    // Save email column configuration
    uploadedData.emailColumn = emailColumnSelect.value;

    // Load campaign name suggestion if empty
    if (!campaignNameInput.value.trim()) {
      const baseName = fileName.textContent.split('.')[0];
      campaignNameInput.value = `${baseName} Campaign`;
    }

    // Set variable chips
    variableChips.innerHTML = '';
    uploadedData.headers.forEach((h) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = `{{${h}}}`;
      chip.title = `Insert {{${h}}}`;
      chip.addEventListener('click', () => insertVariableChip(h));
      variableChips.appendChild(chip);
    });

    // Build tabs for composer
    renderSequenceComposerTabs();
    loadActiveTabStep();

    navigateToWizardStep(2);
  });

  // ─── Wizard Step 2: Compose Sequence ──────────
  function renderSequenceComposerTabs() {
    sequenceTabsContainer.innerHTML = editedSteps
      .map((step, idx) => {
        const stepTitles = [
          'Day 1 (Intro)',
          'Day 3 (Followup 1)',
          'Day 7 (Value Add)',
          'Day 12 (Social Proof)',
          'Day 18 (Breakup)'
        ];
        const title = stepTitles[idx] || `Step ${idx + 1} (Day ${step.day})`;
        const activeClass = idx === activeStepIndex ? 'active' : '';
        return `<button class="tab-btn ${activeClass}" data-index="${idx}">${title}</button>`;
      })
      .join('');

    // Attach click events to tabs
    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetIdx = parseInt(btn.getAttribute('data-index'), 10);
        saveCurrentTabStep();
        activeStepIndex = targetIdx;
        
        // Highlight active tab
        $$('.tab-btn').forEach((b, i) => b.classList.toggle('active', i === activeStepIndex));
        
        loadActiveTabStep();
      });
    });
  }

  function saveCurrentTabStep() {
    if (activeStepIndex >= 0 && activeStepIndex < editedSteps.length) {
      editedSteps[activeStepIndex].subject = emailSubject.value;
      editedSteps[activeStepIndex].day = parseInt(stepDayInput.value, 10) || 1;
      editedSteps[activeStepIndex].body = emailBody.value;
      editedSteps[activeStepIndex].isHtml = htmlToggle.checked;
    }
  }

  function loadActiveTabStep() {
    const step = editedSteps[activeStepIndex];
    if (step) {
      emailSubject.value = step.subject || '';
      stepDayInput.value = step.day || 1;
      emailBody.value = step.body || '';
      htmlToggle.checked = step.isHtml === true;
      emailPreview.classList.add('hidden'); // Clear preview state
    }
  }

  function insertVariableChip(header) {
    const activeEl = document.activeElement;
    const target = activeEl === emailSubject ? emailSubject : emailBody;
    const variable = `{{${header}}}`;

    const start = target.selectionStart;
    const end = target.selectionEnd;
    const text = target.value;

    target.value = text.slice(0, start) + variable + text.slice(end);
    target.selectionStart = target.selectionEnd = start + variable.length;
    target.focus();

    showToast(`Inserted {{${header}}}`, 'info');
  }

  previewEmailBtn.addEventListener('click', () => {
    if (!uploadedData || !uploadedData.data.length) {
      showToast('No contact data parsed for preview.', 'error');
      return;
    }

    const firstLead = uploadedData.data[0];
    const subjectRaw = emailSubject.value;
    const bodyRaw = emailBody.value;

    const previewSub = interpolate(subjectRaw, firstLead);
    const previewBdy = interpolate(bodyRaw, firstLead);

    emailPreview.classList.toggle('hidden');

    if (!emailPreview.classList.contains('hidden')) {
      if (htmlToggle.checked) {
        emailPreview.innerHTML = `<h4>Subject: ${escapeHtml(previewSub)}</h4><div>${previewBdy}</div>`;
      } else {
        emailPreview.innerHTML = `<h4>Subject: ${escapeHtml(previewSub)}</h4><pre style="white-space: pre-wrap; font-family: inherit; margin: 0;">${escapeHtml(previewBdy)}</pre>`;
      }
    }
  });

  function interpolate(template, row) {
    if (!template) return '';
    return template.replace(/\{\{(\w+(?:\s+\w+)*)\}\}/g, (match, key) => {
      if (row[key] !== undefined) return row[key];
      const lowerKey = key.toLowerCase();
      for (const [k, v] of Object.entries(row)) {
        if (k.toLowerCase() === lowerKey) return v;
      }
      return match;
    });
  }

  backToUpload.addEventListener('click', () => {
    saveCurrentTabStep();
    navigateToWizardStep(1);
  });

  goToSend.addEventListener('click', () => {
    saveCurrentTabStep();

    // Verify all sequence templates have subjects & bodies
    const errors = [];
    editedSteps.forEach((step, i) => {
      if (!step.subject.trim()) errors.push(`Step ${i + 1} has no subject line.`);
      if (!step.body.trim()) errors.push(`Step ${i + 1} email body template is empty.`);
    });

    if (errors.length > 0) {
      showToast(errors[0], 'warning');
      return;
    }

    if (!campaignNameInput.value.trim()) {
      showToast('Campaign Name is required.', 'warning');
      campaignNameInput.focus();
      return;
    }

    // Step 3 Confirmation Stats
    const totalLeads = uploadedData.totalRows;
    confirmRecipients.textContent = totalLeads;
    confirmStepsCount.textContent = `${editedSteps.length} Steps`;
    
    const timeScaleLabels = {
      real: 'Real Days',
      test_minutes: 'Minutes Mode',
      test_seconds: 'Seconds Mode',
    };
    confirmTimeScale.textContent = timeScaleLabels[timeScaleSelect.value];

    sendSummary.textContent = `Deploy outreach campaign "${campaignNameInput.value}" to ${totalLeads} contacts`;

    // Render sequence summary
    sequenceSummaryList.innerHTML = editedSteps
      .map((step, idx) => {
        let delayLabel = '';
        if (idx === 0) {
          delayLabel = 'Send immediately on launch';
        } else {
          const daysDiff = step.day - editedSteps[idx - 1].day;
          const scale = timeScaleSelect.value;
          if (scale === 'test_seconds') {
            delayLabel = `Wait ${daysDiff * 10} seconds after Step ${idx}`;
          } else if (scale === 'test_minutes') {
            delayLabel = `Wait ${daysDiff} minute(s) after Step ${idx}`;
          } else {
            delayLabel = `Wait ${daysDiff} day(s) after Step ${idx}`;
          }
        }
        return `
          <li style="margin-bottom: 6px;">
            <strong>Step ${idx + 1} (Day ${step.day}):</strong> ${escapeHtml(step.subject)}
            <br><span style="font-size:0.8rem; color: var(--text-muted); font-style:italic;">→ ${delayLabel}</span>
          </li>`;
      })
      .join('');

    navigateToWizardStep(3);
  });

  // ─── Wizard Step 3: Launch Campaign ────────────
  backToCompose.addEventListener('click', () => {
    navigateToWizardStep(2);
  });

  startSendBtn.addEventListener('click', async () => {
    startSendBtn.disabled = true;
    showToast('Deploying campaign and starting sending...', 'info');

    try {
      const response = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignNameInput.value.trim(),
          emailColumn: uploadedData.emailColumn,
          steps: editedSteps,
          recipients: uploadedData.data,
          timeScale: timeScaleSelect.value,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to launch campaign.');

      showToast(`Campaign deployed! Initializing Step 1 outreach.`, 'success');
      
      // Redirect to newly created campaign's details view
      openCampaignDetails(result.campaignId);
    } catch (err) {
      showToast(err.message, 'error');
      startSendBtn.disabled = false;
    }
  });

  // ─── Verify SMTP (Header Action) ──────────────
  verifySmtpBtn.addEventListener('click', async () => {
    verifySmtpBtn.disabled = true;
    showToast('Verifying SMTP server credentials...', 'info');

    try {
      const res = await fetch('/api/send/verify', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        showToast('Hostinger SMTP Connection Success! ✓', 'success');
      } else {
        showToast(data.error || 'SMTP Connection FAILED.', 'error');
      }
    } catch (err) {
      showToast('Could not verify SMTP server.', 'error');
    } finally {
      verifySmtpBtn.disabled = false;
    }
  });

  // ─── Helpers ───────────────────────────────────
  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ─── Initial Page Load ─────────────────────────
  loadCampaigns();
})();
