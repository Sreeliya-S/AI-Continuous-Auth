# BioAuth: Viva Answer Sheet

Short, simple and easy to remember.

**The whole project in one line:** It checks *how* you type and move the mouse, all the time, not just at login.

## 1. Title

**BioAuth: An AI-Driven Continuous Authentication System Using Behavioural Biometrics**

## 2. Abstract

A normal login checks the user only once. If someone else uses the computer after that, nobody notices. BioAuth keeps checking the whole time. It learns how you type (speed, how long you hold keys) and how you use the mouse (speed, click time, scrolling). This is your **behaviour profile**. An AI model (Isolation Forest) learns this profile. Every 5 seconds it compares your current behaviour with your profile. If behaviour looks unusual 3 times in a row, it locks you out and asks your security questions. It works inside the website, in all browser tabs (browser extension) and on the whole desktop (desktop app). It only records timing, never the keys you type. All 45 tests pass.

## 3. Objectives

**Remember: Learn → Watch → Warn → Verify → Everywhere**

- **Learn:** learn each user's typing and mouse behaviour.
- **Watch:** check the user every few seconds after login.
- **Warn:** warn the user when behaviour looks unusual.
- **Verify:** after 3 warnings, ask security questions.
- **Everywhere:** work in the website, in all browser tabs and on the desktop.

## 4. Methodology

### 4.1 Flow diagram

**Remember: Register → Enrol → Calibrate → Watch → Verify**

Draw this in the exam:

```
        [ Register + security questions ]
                       │
                       ▼
        [ Enrol: 5 short tasks ]
                       │
                       ▼
        [ AI learns profile (Isolation Forest) ]
                       │
                       ▼
        [ Calibrate: 3 minutes of normal use ]
                       │
                       ▼
   ┌──▶ [ Watch every 5 seconds ]
   │                   │
   │         Normal?  ─┴─  Unusual?
   │           │                │
   │   [ Learn a little ]   [ Warning 1, 2, 3 ]
   └───────────┘                │
                                ▼
                     [ Security questions ]
                       │              │
                    Correct         Wrong
                       │              │
               [ Continue ]    [ Logged out ]
```

### 4.2 The 5 signals

**Remember: Speed, Hold, Mouse, Click, Scroll**

| Signal | What it measures | Example |
|---|---|---|
| 1. Typing speed | Words per minute | 45 WPM |
| 2. Key hold time | How long a key is pressed | 95 ms |
| 3. Mouse speed | How fast the mouse moves | 800 px/s |
| 4. Click timing | How long a click is held | 98 ms |
| 5. Scroll speed | How fast you scroll | 440 px/s |

### 4.3 Algorithm 1: Learn the profile (Enrolment)

**Remember: Capture → Clean → Normal → Train → Calibrate**

| Step | What it does |
|---|---|
| 1. Capture | User does 5 tasks: typing, free typing, form filling, clicking targets, scrolling |
| 2. Clean | Remove pauses and odd values |
| 3. Normal | Find the user's normal value (median) and normal spread |
| 4. Train | Isolation Forest learns the profile |
| 5. Calibrate | 3 minutes of real use to fine-tune the profile, with no warnings |

**Enrolment tasks, remember: Type, Free, Form, Click, Scroll**

### 4.4 Algorithm 2: Live check

**Remember: Watch → Compare → Warn → Verify → Learn**

| Step | What it does |
|---|---|
| 1. Watch | Every 5 seconds, look at the last 15 seconds of activity |
| 2. Compare | How many times faster or slower than normal? (typing: more than 40% off) |
| 3. Warn | Unusual: show a warning (1 of 3, 2 of 3) |
| 4. Verify | 3 warnings in a row: ask security questions |
| 5. Learn | Normal: update the profile a little (at most 25%) |

**Example:** your key hold is 95 ms. Someone else holds keys for 230 ms, which is **2.4× longer**. Warning, warning, warning, then security questions.

**Risk levels (AI score):** Low (80%+), Medium (60%+), High (40%+), Critical (below 40%).

### 4.5 Three ways to run

**Remember: Web, Tabs, Desktop**

- **Web:** watches inside the BioAuth website.
- **Tabs:** the browser extension watches all browser tabs.
- **Desktop:** the Electron app watches the whole computer.

### 4.6 Software and tools

**Remember: back, brain, store, lock, front, desktop, browser**

| Part | Tool |
|---|---|
| Back end | Python 3.11 + FastAPI |
| Brain (AI) | scikit-learn (Isolation Forest), NumPy, pandas |
| Store | PostgreSQL + SQLAlchemy |
| Lock (security) | JWT login tokens + bcrypt passwords |
| Front end | React + TypeScript + Vite + Tailwind CSS |
| Desktop | Electron |
| Browser | Chrome extension (Manifest V3) |
| Others | Vercel (website), Render (server), pytest (tests) |

**API: 28 endpoints in 5 groups**, remember: Auth, Behaviour, Security, Dashboard, Admin.

## 5. Results

**Remember: 45 / 45, 0 false, 3 → verify**

- **45 / 45** tests pass.
- **Same user:** 0 false warnings.
- **Different person:** 3 warnings → security questions opened.
- **Other browser tabs:** typing in another tab gave 3 warning cards → verification.
- Live on the internet: website on Vercel, server on Render.

**Remember the timings: 5 seconds, 15 seconds, 3 warnings, 3 minutes**
(check every 5 s, look at the last 15 s, 3 warnings to lock, 3-minute calibration)

**Say "unusual behaviour", not "hacker caught".**
**Say "we record timing, not what you type".**

## 6. Conclusion

BioAuth keeps checking the user after login by learning how they type and move the mouse, with no extra hardware, just a keyboard and mouse.

**Limitations, remember: Few, Change, Browser, Sleep**

- **Few:** tested on only a few users, not a large group.
- **Change:** if you are tired, injured or using a new keyboard, your behaviour changes and you may get false warnings.
- **Browser:** the website alone cannot see other apps, so you need the extension or the desktop app.
- **Sleep:** the free server sleeps, so the first request after a break is slow.

**Future scope (fix the limitations, then mobile):**

- Test with many more users and measure accuracy.
- Learn faster when behaviour slowly changes.
- More signals, like mouse path shape.
- Phone version (touch and swipe behaviour).
- Paid hosting so the server is always on.

## Quick revision (read 2 minutes before the exam)

| Topic | Remember |
|---|---|
| One line | Checks how you type and use the mouse, all the time |
| Objectives | Learn → Watch → Warn → Verify → Everywhere |
| 5 signals | Speed, Hold, Mouse, Click, Scroll |
| Enrolment tasks | Type, Free, Form, Click, Scroll |
| Algorithm 1 | Capture → Clean → Normal → Train → Calibrate |
| Algorithm 2 | Watch → Compare → Warn → Verify → Learn |
| AI model | Isolation Forest |
| Run modes | Web, Tabs, Desktop |
| Timings | 5 s, 15 s, 3 warnings, 3 minutes |
| Results | 45/45 tests, 0 false (same user), 3 → verify (other person) |
| Limits | Few, Change, Browser, Sleep |

## Common viva questions

- **Why Isolation Forest?** It only needs examples of the real user, not of attackers. It finds things that look different from normal.
- **Why median, not average?** One odd reading can't change the median, so one strange mouse movement doesn't cause a false warning.
- **Was accuracy measured?** It was tested with checks and test runs, not measured on a dataset. Measuring accuracy on many users is future work.
