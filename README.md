# oncall.sh — Interactive On-Call Incident Simulator

> *"Because someone has to be on call"*

An interactive, browser-based incident simulator that drops you into realistic on-call scenarios at 3am. Investigate production outages using observability tools, communicate with stakeholders, and identify root causes — all wrapped in a retro CRT terminal aesthetic.

Built to teach (and stress-test) incident response skills in a safe environment. No actual production systems were harmed.

🔗 **[Try the live demo →](https://oncall.sh.davidhope.co)**

---

## What Is This?

You're the on-call engineer. It's 3:14 AM. Your pager goes off.

oncall.sh simulates the full incident lifecycle:
1. **The quiet before the storm** — peaceful monitoring dashboards, then BOOM
2. **The alert** — PagerDuty fires with a critical notification
3. **Investigation** — check metrics, logs, traces, infra — each action costs simulated time
4. **Communication** — write status updates to #incident-response (yes, you get scored on these)
5. **Root cause analysis** — pick the actual root cause from a lineup of plausible options
6. **Scorecard** — get graded on MTTR, communication quality, and diagnostic accuracy

## Scenarios

| # | Scenario | What Goes Wrong |
|---|----------|----------------|
| 🌐 | **It's Always DNS** | Payment service errors spiking. Customers can't check out. Spoiler: it's DNS. It's always DNS. |
| 🧠 | **The Memory Leak** | Order service slowly eating all available memory. OOM kills incoming. Someone shipped an unbounded cache. |
| 💥 | **Cascade Failure** | Multiple services down. A retry storm is amplifying a traffic spike into a full meltdown. |

Each scenario includes realistic Grafana dashboards, Kibana logs, Jaeger traces, infrastructure metrics, red herrings, and sarcastic commentary.

## Features

- **Realistic observability data** — metrics, logs, distributed traces, and infrastructure views that look like the real thing
- **Time-cost decisions** — every action takes simulated minutes; efficiency matters for your MTTR score
- **Communication scoring** — your status updates to #incident-response are analyzed for impact, specificity, and usefulness
- **Red herrings** — not every clue is helpful; just like real incidents
- **CRT aesthetic** — scanlines, screen glow, phosphor green, the works
- **Synthesized audio** — pager alerts, key clicks, and retro sound effects via Web Audio API (no external files)
- **Keyboard shortcuts** — number keys to pick scenarios, Enter for random, R to replay
- **Responsive** — works on mobile (but honestly, debugging incidents on a phone is its own kind of horror)
- **Zero dependencies** — vanilla JS, no frameworks, no build step, no node_modules

## Tech Stack

- **HTML/CSS/JS** — vanilla everything, no frameworks
- **Web Audio API** — all sounds synthesized in-browser
- **CSS** — CRT effects via `repeating-linear-gradient` scanlines, radial gradient vignette, keyframe flicker
- **Fonts** — JetBrains Mono + VT323 (retro terminal font)
- **Served by** — Python's `http.server` behind nginx (because sometimes the simplest thing works)

## Run Locally

```bash
# Clone it
git clone https://github.com/davidgeorgehope/oncall-sim.git
cd oncall-sim

# Serve it (pick your poison)
python3 -m http.server 8080
# or
npx serve .
# or just open index.html in your browser
```

Then open [http://localhost:8080](http://localhost:8080).

That's it. No `npm install`. No build step. No webpack config longer than the actual application code.

## Project Structure

```
oncall-sim/
├── index.html        # Main page — all the screen layouts
├── style.css         # CRT terminal aesthetic (it's a vibe)
├── game.js           # Game engine — state machine, scoring, UI logic
├── scenarios.js      # Scenario definitions — actions, clues, outputs, root causes
├── audio.js          # Web Audio API synthesizer — pager alerts, clicks, jingles
├── start.sh          # Start the local server (production)
├── stop.sh           # Stop the local server
└── nginx-oncall.conf # Nginx reverse proxy config
```

## Scoring

Your performance is graded across three dimensions:

| Category | Weight | What It Measures |
|----------|--------|-----------------|
| ⏱️ **MTTR** | 30% | How quickly you resolved the incident (simulated minutes) |
| 📢 **Communication** | 30% | Quality and frequency of status updates — mentions of impact, ETA, findings |
| 🎯 **Root Cause** | 40% | Did you pick the right root cause? |

Grades range from **S** (outstanding) to **F** (the SLA has left the chat).

## Why?

Incident response is a skill you can only really learn by doing. But you can't exactly break production on purpose for training. (Well, you *can*, but HR frowns upon it.)

oncall.sh gives you the reps without the 3am wake-up calls, the angry Slack channels, or the awkward postmortem where everyone discovers you restarted the wrong service.

## Contributing

Got a scenario idea? The scenario format in `scenarios.js` is pretty self-documenting. Each scenario needs:
- An alert with severity, title, and detail
- A set of investigative actions with outputs, clues, and time costs
- Root cause options (one correct, rest plausible distractors)
- A resolution explanation
- Communication tips

PRs welcome. Especially if you've lived through an incident that would make a good scenario.

## License

MIT — do whatever you want with it. If you use it to train your on-call team, that's awesome. If you use it to procrastinate during an actual incident, that's less awesome but understandable.

---

*⚠ No SREs were harmed in the making of this simulator. Well, maybe emotionally.*

*🐛 Built with love, caffeine, and the lingering trauma of past on-call shifts.*
