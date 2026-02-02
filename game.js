// ============================================
// oncall.sh — Game Engine
// ============================================

(() => {
  'use strict';

  // ── State ──────────────────────────────────
  const state = {
    scenario: null,
    phase: 'title',
    elapsedMinutes: 0,
    actionsTaken: [],
    communicationsSent: [],
    communicationPrompts: 0,
    cluesFound: 0,
    totalClues: 0,
    startTime: null,
    rootCauseCorrect: false,
    commScore: 0,
    mttrMinutes: 0,
  };

  // ── ASCII Art ──────────────────────────────
  const ASCII_LOGO = `
 ██████╗ ███╗   ██╗ ██████╗ █████╗ ██╗     ██╗        ███████╗██╗  ██╗
██╔═══██╗████╗  ██║██╔════╝██╔══██╗██║     ██║        ██╔════╝██║  ██║
██║   ██║██╔██╗ ██║██║     ███████║██║     ██║        ███████╗███████║
██║   ██║██║╚██╗██║██║     ██╔══██║██║     ██║        ╚════██║██╔══██║
╚██████╔╝██║ ╚████║╚██████╗██║  ██║███████╗███████╗   ███████║██║  ██║
 ╚═════╝ ╚═╝  ╚═══╝ ╚═════╝╚═╝  ╚═╝╚══════╝╚══════╝   ╚══════╝╚═╝  ╚═╝`.trim();

  const QUIET_ART = `
        _______________
       |  ___________  |
       | |           | |
       | |   3:00    | |
       | |   AM      | |
       | |___________| |
       |_______________|
       / ============ \\
      / ______________ \\
     /________________\\ \\
     \\________________/`.trim();

  const SCORECARD_ART_GOOD = `
╔══════════════════════════════════════════╗
║         INCIDENT POST-MORTEM            ║
║      ━━━━━━━━━━━━━━━━━━━━━━━━           ║
║       (the only kind we learn from)     ║
╚══════════════════════════════════════════╝`.trim();

  // ── Helpers ────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function showScreen(id) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    const screen = $(`#${id}-screen`);
    if (screen) screen.classList.add('active');
  }

  function typewriter(el, text, speed = 30) {
    return new Promise(resolve => {
      el.textContent = '';
      let i = 0;
      const timer = setInterval(() => {
        if (i < text.length) {
          el.textContent += text[i];
          if (Math.random() < 0.3) AudioEngine.keyClick();
          i++;
        } else {
          clearInterval(timer);
          resolve();
        }
      }, speed);
    });
  }

  function formatTime(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const baseH = 3;
    const baseM = 14;
    let totalM = baseM + minutes;
    let displayH = baseH + Math.floor(totalM / 60);
    let displayM = totalM % 60;
    return `${String(displayH).padStart(2, '0')}:${String(displayM).padStart(2, '0')} AM`;
  }

  // ── Title Screen ───────────────────────────
  function initTitle() {
    state.phase = 'title';
    showScreen('title');

    // Set ASCII logo
    $('#ascii-logo').textContent = ASCII_LOGO;

    // Build scenario buttons
    const list = $('#scenario-list');
    list.innerHTML = '';
    SCENARIOS.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-scenario';
      btn.innerHTML = `<span class="key-hint">[${i + 1}]</span> ${s.icon} ${s.title} — <span class="dim">${s.description}</span>`;
      btn.addEventListener('click', () => {
        AudioEngine.init();
        AudioEngine.actionSelect();
        startScenario(s);
      });
      list.appendChild(btn);
    });

    // Random button
    $('#btn-random').addEventListener('click', () => {
      AudioEngine.init();
      AudioEngine.actionSelect();
      const s = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
      startScenario(s);
    });
  }

  // ── Quiet Night ────────────────────────────
  function startScenario(scenario) {
    // Reset state
    state.scenario = scenario;
    state.elapsedMinutes = 0;
    state.actionsTaken = [];
    state.communicationsSent = [];
    state.communicationPrompts = 0;
    state.cluesFound = 0;
    state.totalClues = scenario.totalClues;
    state.rootCauseCorrect = false;
    state.commScore = 0;
    state.startTime = Date.now();

    showScreen('quiet');
    $('#quiet-art').textContent = QUIET_ART;
    $('#quiet-clock').textContent = '03:00';

    const quietTexts = [
      "All systems nominal. Grafana dashboards: green.",
      "Your phone is charging. Slack is quiet. The cat is asleep.",
      "SLO burn rate: 0.001%. Error budget: 99.97% remaining.",
      "You drift back to sleep...",
      "",
      "...",
      ""
    ];

    const textEl = $('#quiet-text');
    let i = 0;

    async function showNext() {
      if (i < quietTexts.length) {
        await typewriter(textEl, quietTexts[i], 25);
        i++;
        setTimeout(showNext, 1200);
      } else {
        // Clock advance
        setTimeout(() => {
          $('#quiet-clock').textContent = '03:14';
          textEl.textContent = '';
          setTimeout(() => {
            triggerAlert();
          }, 800);
        }, 500);
      }
    }

    showNext();
  }

  // ── Alert ──────────────────────────────────
  function triggerAlert() {
    showScreen('alert');
    document.body.classList.add('screen-shake');
    setTimeout(() => document.body.classList.remove('screen-shake'), 300);

    AudioEngine.pagerAlert();

    const alert = state.scenario.alert;
    $('#alert-severity').textContent = alert.severity;
    $('#alert-title').textContent = alert.title;
    $('#alert-detail').innerHTML = alert.detail;
    $('#alert-time').textContent = alert.time;

    // Remove old listener
    const ackBtn = $('#btn-acknowledge');
    const newBtn = ackBtn.cloneNode(true);
    ackBtn.parentNode.replaceChild(newBtn, ackBtn);
    newBtn.addEventListener('click', () => {
      AudioEngine.actionSelect();
      startInvestigation();
    });
  }

  // ── Investigation ──────────────────────────
  function startInvestigation() {
    state.phase = 'investigation';
    showScreen('investigation');

    // Build action buttons
    const container = $('#action-buttons');
    container.innerHTML = '';
    const actions = state.scenario.actions;

    Object.keys(actions).forEach(key => {
      const action = actions[key];
      const btn = document.createElement('button');
      btn.className = 'action-btn';
      btn.dataset.action = key;
      btn.innerHTML = `<span>${action.label}</span><span class="action-cost">${action.cost} min</span>`;
      btn.addEventListener('click', () => executeAction(key, btn));
      container.appendChild(btn);
    });

    // Initialize tabs
    $$('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        $$('.tab-btn').forEach(b => b.classList.remove('active'));
        $$('.tab-content').forEach(c => c.classList.remove('active'));
        e.target.classList.add('active');
        $(`#tab-${e.target.dataset.tab}`).classList.add('active');
      });
    });

    // Initial output
    const output = $('#terminal-output');
    output.innerHTML = `<div class="output-entry">
      <div class="output-entry-header">━━━ INCIDENT ACKNOWLEDGED ━━━</div>
      <div class="output-entry-body">
<span class="log-timestamp">${state.scenario.alert.time}</span> Incident acknowledged. You're on the clock.
<span class="dim">Available actions on the left. Each action takes simulated time.</span>
<span class="dim">Find clues, send status updates, identify the root cause.</span>
<span class="dim">Your MTTR, communication, and accuracy will be scored.</span>

<span class="dim">Pro tip: Check the Metrics tab for a running summary.</span>
      </div>
    </div>`;

    // Metrics tab initial
    $('#metrics-display').innerHTML = `<span class="dim">Metrics will appear here as you investigate...</span>`;

    // Timeline tab initial
    addTimelineEntry('Incident acknowledged');

    // Setup communication button
    const commBtn = $('#btn-send-update');
    const newCommBtn = commBtn.cloneNode(true);
    commBtn.parentNode.replaceChild(newCommBtn, commBtn);
    newCommBtn.addEventListener('click', () => openCommunication());

    // Setup root cause button
    const rcBtn = $('#btn-identify-cause');
    const newRcBtn = rcBtn.cloneNode(true);
    rcBtn.parentNode.replaceChild(newRcBtn, rcBtn);
    newRcBtn.addEventListener('click', () => openRootCause());

    updateStatus();
  }

  function executeAction(key, btn) {
    const action = state.scenario.actions[key];
    if (!action || state.actionsTaken.includes(key)) return;

    AudioEngine.actionSelect();
    state.actionsTaken.push(key);
    state.elapsedMinutes += action.cost;

    if (action.isClue) {
      state.cluesFound++;
    }

    // Disable button
    btn.disabled = true;
    btn.classList.add('used');

    // Add output
    const output = $('#terminal-output');
    const entry = document.createElement('div');
    entry.className = 'output-entry';
    entry.innerHTML = `
      <div class="output-entry-header">${action.output.header}</div>
      <div class="output-entry-body">${action.output.body}</div>
    `;
    output.appendChild(entry);

    // Scroll to bottom
    const outputBody = $('.output-body');
    outputBody.scrollTop = outputBody.scrollHeight;

    // Switch to output tab
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    $$('.tab-content').forEach(c => c.classList.remove('active'));
    $$('.tab-btn')[0].classList.add('active');
    $('#tab-output').classList.add('active');

    // Update metrics tab
    updateMetricsTab(action);

    // Add to timeline
    addTimelineEntry(`${action.label.replace(/^[^\s]+ /, '')} (${action.cost} min)`);

    // Audio
    setTimeout(() => AudioEngine.dataReveal(), 200);

    // Enable root cause after enough clues
    if (state.cluesFound >= 2) {
      $('#btn-identify-cause').disabled = false;
    }

    // Prompt communication at intervals
    if (state.actionsTaken.length === 3 && state.communicationsSent.length === 0) {
      setTimeout(() => {
        addOutputNote('💡 You haven\'t sent a status update yet. Your stakeholders are getting anxious.');
      }, 500);
    }
    if (state.actionsTaken.length === 6 && state.communicationsSent.length < 2) {
      setTimeout(() => {
        addOutputNote('💡 Consider sending another status update. The VP of Engineering just joined #incident-response.');
      }, 500);
    }

    updateStatus();
  }

  function addOutputNote(text) {
    const output = $('#terminal-output');
    const note = document.createElement('div');
    note.className = 'output-entry';
    note.innerHTML = `<div class="output-entry-body"><span class="metric-warn">${text}</span></div>`;
    output.appendChild(note);
    const outputBody = $('.output-body');
    outputBody.scrollTop = outputBody.scrollHeight;
  }

  function updateMetricsTab(action) {
    const metrics = $('#metrics-display');
    const entry = document.createElement('div');
    entry.style.marginBottom = '8px';
    entry.style.paddingBottom = '8px';
    entry.style.borderBottom = '1px solid #111';
    entry.innerHTML = `<span class="log-timestamp">[+${state.elapsedMinutes}min]</span> ${action.metricsUpdate}`;
    metrics.appendChild(entry);
  }

  function addTimelineEntry(text) {
    const timeline = $('#timeline-display');
    const entry = document.createElement('div');
    entry.className = 'timeline-entry';
    entry.innerHTML = `<span class="timeline-time">+${state.elapsedMinutes}min</span> <span class="timeline-action">${text}</span>`;
    timeline.appendChild(entry);
  }

  function updateStatus() {
    const clueText = `${state.cluesFound} / ${state.totalClues}`;
    $('#elapsed-time').textContent = `${state.elapsedMinutes} min`;
    $('#actions-taken').textContent = state.actionsTaken.length;
    $('#clues-found').textContent = clueText;
    $('#comms-sent').textContent = state.communicationsSent.length;

    // Color code elapsed time
    const elapsed = $('#elapsed-time');
    if (state.elapsedMinutes > 45) elapsed.style.color = 'var(--red)';
    else if (state.elapsedMinutes > 25) elapsed.style.color = 'var(--amber)';
    else elapsed.style.color = 'var(--green)';
  }

  // ── Communication ──────────────────────────
  function openCommunication() {
    state.phase = 'communication';
    showScreen('communication');
    AudioEngine.beep();

    const scenario = state.scenario;
    state.communicationPrompts++;

    // Set alert text
    $('#comm-alert-text').textContent = `🚨 ${scenario.alert.severity}: ${scenario.alert.title}`;
    $('#comm-timestamp').textContent = formatTime(0);

    // Show previous messages
    const messages = $('#slack-messages');
    // Keep the bot message, add previous updates
    const firstMsg = messages.querySelector('.slack-msg');
    messages.innerHTML = '';
    messages.appendChild(firstMsg);

    state.communicationsSent.forEach(comm => {
      const msg = document.createElement('div');
      msg.className = 'slack-msg';
      msg.innerHTML = `
        <span class="slack-author slack-you">👤 You (On-Call)</span>
        <span class="slack-timestamp">${comm.time}</span>
        <div class="slack-text">${comm.text}</div>
      `;
      messages.appendChild(msg);
    });

    // Set tips
    const tipIndex = Math.min(state.communicationPrompts - 1, scenario.commTips.length - 1);
    $('#comm-tips').textContent = scenario.commTips[tipIndex] || '';

    // Counter
    $('#comm-counter').textContent = `${state.communicationsSent.length} / 3 updates sent`;

    // Clear input
    $('#status-update-input').value = '';
    setTimeout(() => $('#status-update-input').focus(), 100);

    // Setup buttons
    const sendBtn = $('#btn-send-status');
    const newSend = sendBtn.cloneNode(true);
    sendBtn.parentNode.replaceChild(newSend, sendBtn);
    newSend.addEventListener('click', () => sendStatusUpdate());

    const skipBtn = $('#btn-skip-status');
    const newSkip = skipBtn.cloneNode(true);
    skipBtn.parentNode.replaceChild(newSkip, skipBtn);
    newSkip.addEventListener('click', () => {
      state.elapsedMinutes += 1;
      state.phase = 'investigation';
      showScreen('investigation');
      updateStatus();
    });
  }

  function sendStatusUpdate() {
    const input = $('#status-update-input');
    const text = input.value.trim();

    if (!text) {
      input.style.borderColor = 'var(--red)';
      setTimeout(() => input.style.borderColor = 'var(--border)', 1000);
      return;
    }

    AudioEngine.commSend();

    // Score the communication
    const score = scoreCommunication(text);
    state.commScore += score;

    state.communicationsSent.push({
      text: text,
      time: formatTime(state.elapsedMinutes),
      score: score
    });

    state.elapsedMinutes += 2; // Status updates take time too

    addTimelineEntry(`Status update sent (#${state.communicationsSent.length})`);

    // Return to investigation
    state.phase = 'investigation';
    showScreen('investigation');
    updateStatus();

    // Show confirmation in output
    addOutputNote(`✅ Status update #${state.communicationsSent.length} sent to #incident-response`);
  }

  function scoreCommunication(text) {
    let score = 0;
    const lower = text.toLowerCase();

    // Length check (meaningful update)
    if (text.length > 30) score += 10;
    if (text.length > 80) score += 10;

    // Mentions impact
    if (/impact|affect|customer|user|checkout|revenue|down/i.test(lower)) score += 15;

    // Mentions what they're doing
    if (/investigat|check|look|review|analyz|debug|examin/i.test(lower)) score += 10;

    // Mentions ETA or timeline
    if (/eta|estimat|expect|minut|hour|timeline|soon|working on/i.test(lower)) score += 15;

    // Mentions specific technical details
    if (/dns|memory|cpu|error|metric|log|trace|latency|timeout|5xx|429|oom/i.test(lower)) score += 10;

    // Mentions current theory or findings
    if (/found|discover|appear|seem|root cause|suspect|theory|likely/i.test(lower)) score += 10;

    // Mentions what's been ruled out
    if (/ruled out|not the|doesn't appear|eliminated|isn't/i.test(lower)) score += 10;

    // Mentions escalation or help
    if (/escalat|paged|team|help|support/i.test(lower)) score += 5;

    return Math.min(score, 80); // Cap per-message score
  }

  // ── Root Cause ─────────────────────────────
  function openRootCause() {
    state.phase = 'rootcause';
    showScreen('rootcause');
    AudioEngine.beep();

    const container = $('#rootcause-options');
    container.innerHTML = '';

    // Shuffle root causes
    const causes = [...state.scenario.rootCauses].sort(() => Math.random() - 0.5);

    causes.forEach(cause => {
      const btn = document.createElement('button');
      btn.className = 'rootcause-btn';
      btn.textContent = cause.text;
      btn.addEventListener('click', () => selectRootCause(cause, btn));
      container.appendChild(btn);
    });
  }

  function selectRootCause(cause, btn) {
    // Disable all buttons
    $$('.rootcause-btn').forEach(b => {
      b.disabled = true;
      b.style.pointerEvents = 'none';
    });

    state.elapsedMinutes += 2;
    state.mttrMinutes = state.elapsedMinutes;

    if (cause.correct) {
      state.rootCauseCorrect = true;
      btn.classList.add('correct');
      AudioEngine.success();
    } else {
      state.rootCauseCorrect = false;
      btn.classList.add('incorrect');
      AudioEngine.failure();
      // Highlight correct answer
      setTimeout(() => {
        $$('.rootcause-btn').forEach(b => {
          const correctCause = state.scenario.rootCauses.find(c => c.correct);
          if (b.textContent === correctCause.text) {
            b.classList.add('correct');
          }
        });
      }, 1000);
    }

    setTimeout(() => showScorecard(), 2000);
  }

  // ── Scorecard ──────────────────────────────
  function showScorecard() {
    state.phase = 'scorecard';
    showScreen('scorecard');

    $('#scorecard-header').textContent = SCORECARD_ART_GOOD;

    // Calculate scores
    const mttrScore = calculateMttrScore();
    const commScore = calculateCommScore();
    const rcScore = state.rootCauseCorrect ? 100 : 15;
    const overallScore = Math.round(mttrScore * 0.3 + commScore * 0.3 + rcScore * 0.4);

    const body = $('#scorecard-body');
    body.innerHTML = '';

    // Scenario info
    const scenarioInfo = document.createElement('div');
    scenarioInfo.className = 'score-section';
    scenarioInfo.innerHTML = `
      <div class="score-section-title">📋 INCIDENT: ${state.scenario.title}</div>
      <div class="score-row">
        <span>Total Time:</span>
        <span>${state.mttrMinutes} minutes (simulated)</span>
      </div>
      <div class="score-row">
        <span>Actions Taken:</span>
        <span>${state.actionsTaken.length}</span>
      </div>
      <div class="score-row">
        <span>Clues Found:</span>
        <span>${state.cluesFound} / ${state.totalClues}</span>
      </div>
      <div class="score-row">
        <span>Status Updates:</span>
        <span>${state.communicationsSent.length}</span>
      </div>
    `;
    body.appendChild(scenarioInfo);

    // MTTR Score
    body.appendChild(createScoreSection(
      '⏱️ MTTR (Mean Time To Resolve)',
      mttrScore,
      getMttrComment()
    ));

    // Communication Score
    body.appendChild(createScoreSection(
      '📢 COMMUNICATION',
      commScore,
      getCommComment()
    ));

    // Root Cause Score
    body.appendChild(createScoreSection(
      '🎯 ROOT CAUSE ACCURACY',
      rcScore,
      state.rootCauseCorrect ?
        'Correct identification. Your debugging skills are enviable.' :
        'Incorrect. The postmortem will be... educational.'
    ));

    // Resolution text
    const resolution = document.createElement('div');
    resolution.className = 'score-section';
    resolution.innerHTML = `
      <div class="score-section-title">📝 WHAT ACTUALLY HAPPENED</div>
      <div style="font-size: 12px; line-height: 1.7; padding: 5px 0;">${state.scenario.resolution}</div>
    `;
    body.appendChild(resolution);

    // Overall grade
    const grade = getGrade(overallScore);
    const overall = document.createElement('div');
    overall.className = 'overall-grade';
    overall.style.borderColor = grade.color;
    overall.innerHTML = `
      <div class="overall-grade-letter" style="color: ${grade.color}">${grade.letter}</div>
      <div class="overall-grade-label">Overall SRE Grade: ${overallScore}/100</div>
      <div class="score-comment">"${grade.comment}"</div>
    `;
    body.appendChild(overall);

    // Easter egg at bottom
    const easter = document.createElement('div');
    easter.style.cssText = 'text-align:center;font-size:11px;color:#333;margin-top:15px;';
    easter.innerHTML = getEasterEgg();
    body.appendChild(easter);

    // Buttons
    const playAgainBtn = $('#btn-play-again');
    const newPlayAgain = playAgainBtn.cloneNode(true);
    playAgainBtn.parentNode.replaceChild(newPlayAgain, playAgainBtn);
    newPlayAgain.addEventListener('click', () => {
      AudioEngine.actionSelect();
      const nextScenario = SCENARIOS[(SCENARIOS.indexOf(state.scenario) + 1) % SCENARIOS.length];
      startScenario(nextScenario);
    });

    const backBtn = $('#btn-back-title');
    const newBack = backBtn.cloneNode(true);
    backBtn.parentNode.replaceChild(newBack, backBtn);
    newBack.addEventListener('click', () => {
      AudioEngine.actionSelect();
      initTitle();
    });
  }

  function createScoreSection(title, score, comment) {
    const grade = getGrade(score);
    const section = document.createElement('div');
    section.className = 'score-section';
    section.innerHTML = `
      <div class="score-section-title">${title}</div>
      <div class="score-row">
        <span>Score:</span>
        <div class="score-bar">
          <div class="score-bar-fill grade-${grade.letter.toLowerCase()}" style="width: ${score}%"></div>
        </div>
        <span style="color: ${grade.color}">${score}/100 (${grade.letter})</span>
      </div>
      <div class="score-comment">${comment}</div>
    `;
    return section;
  }

  function calculateMttrScore() {
    const minutes = state.mttrMinutes;
    if (minutes <= 15) return 100;
    if (minutes <= 20) return 90;
    if (minutes <= 25) return 80;
    if (minutes <= 30) return 70;
    if (minutes <= 35) return 60;
    if (minutes <= 40) return 50;
    if (minutes <= 50) return 35;
    if (minutes <= 60) return 20;
    return 10;
  }

  function calculateCommScore() {
    const count = state.communicationsSent.length;
    let score = 0;

    // Base score for number of communications
    if (count >= 3) score += 30;
    else if (count >= 2) score += 20;
    else if (count >= 1) score += 10;
    else score += 0;

    // Quality score (from scoring individual messages)
    const avgQuality = count > 0 ? state.commScore / count : 0;
    score += Math.round(avgQuality * 0.7);

    // Timeliness bonus (communicated early)
    if (count > 0 && state.communicationsSent[0].time) {
      score += 10;
    }

    return Math.min(score, 100);
  }

  function getGrade(score) {
    if (score >= 95) return { letter: 'S', color: 'var(--cyan)', comment: getSComment() };
    if (score >= 85) return { letter: 'A', color: 'var(--green)', comment: getAComment() };
    if (score >= 70) return { letter: 'B', color: 'var(--amber)', comment: getBComment() };
    if (score >= 50) return { letter: 'C', color: 'var(--red)', comment: getCComment() };
    return { letter: 'F', color: '#ff0000', comment: getFComment() };
  }

  function getSComment() {
    const comments = [
      "Outstanding. You're the SRE they write blog posts about.",
      "Perfect incident response. Google would be proud. Well, pre-layoffs Google.",
      "You diagnosed that faster than our APM tool. Which is concerning.",
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  function getAComment() {
    const comments = [
      "Excellent work. Your team trusts you on call. They're right to.",
      "Strong performance. The postmortem will be a formality.",
      "Well done. You've earned a lie-in. (Just kidding, there's another page.)",
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  function getBComment() {
    const comments = [
      "Solid effort. Room for improvement, but the service is back.",
      "Not bad. You'd survive most on-call rotations. Most.",
      "Decent. Your manager would give you a 'meets expectations'.",
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  function getCComment() {
    const comments = [
      "The incident was resolved. Eventually. The VP noticed the gap.",
      "You got there in the end. The scenic route, but you got there.",
      "The postmortem will have 'action items'. Several of them.",
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  function getFComment() {
    const comments = [
      "The SLA has left the chat. So has your error budget.",
      "We'll discuss this in the blameless postmortem. (It won't be blameless.)",
      "On the bright side, this will make an excellent war story. Eventually.",
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  function getMttrComment() {
    const m = state.mttrMinutes;
    if (m <= 15) return "Lightning fast. You went straight for the jugular.";
    if (m <= 25) return "Efficient investigation. Minimal wasted effort.";
    if (m <= 35) return "Reasonable pace. A few red herrings slowed you down.";
    if (m <= 50) return "Thorough, but the customers felt that one.";
    return "That's... a lot of minutes. The SLO is in the bin.";
  }

  function getCommComment() {
    const count = state.communicationsSent.length;
    if (count === 0) return "No status updates sent. Your stakeholders formed a support group.";
    if (count === 1) return "One update is better than none. Barely. The Slack channel was nervous.";
    if (count === 2) return "Two updates — the minimum for maintaining credibility.";
    return "Excellent communication cadence. Everyone knew what was happening.";
  }

  function getEasterEgg() {
    const eggs = [
      "🔍 Powered by observability. Because you can't fix what you can't see.<br>Unless it's DNS. You can't see DNS. Nobody can.",
      "📊 Remember: SLIs measure user happiness. SLOs set expectations.<br>And error budgets are for spending, not hoarding.",
      "🎯 Tip: The three pillars of observability are metrics, logs, and traces.<br>The fourth pillar is caffeine.",
      "⚡ Fun fact: The mean time between failures is always shorter than you think.<br>The mean time to innocence is always longer.",
      '🔥 "It worked on my laptop" — Every developer, moments before an incident.',
      "📟 The real treasure was the production incidents we resolved along the way.",
      "🐛 Built with love, caffeine, and the lingering trauma of past on-call shifts.",
    ];
    return eggs[Math.floor(Math.random() * eggs.length)];
  }

  // ── Keyboard shortcuts ─────────────────────
  document.addEventListener('keydown', (e) => {
    if (state.phase === 'title') {
      if (e.key === 'Enter') {
        AudioEngine.init();
        const s = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
        startScenario(s);
      }
      const num = parseInt(e.key);
      if (num >= 1 && num <= SCENARIOS.length) {
        AudioEngine.init();
        startScenario(SCENARIOS[num - 1]);
      }
    }
    if (state.phase === 'scorecard' && (e.key === 'r' || e.key === 'R')) {
      AudioEngine.actionSelect();
      const nextScenario = SCENARIOS[(SCENARIOS.indexOf(state.scenario) + 1) % SCENARIOS.length];
      startScenario(nextScenario);
    }
  });

  // ── Audio toggle ───────────────────────────
  $('#audio-toggle').addEventListener('click', () => {
    AudioEngine.init();
    const muted = AudioEngine.toggleMute();
    $('#audio-toggle').textContent = muted ? '🔇' : '🔊';
    $('#audio-toggle').classList.toggle('muted', muted);
  });

  // ── Init ───────────────────────────────────
  initTitle();

})();
