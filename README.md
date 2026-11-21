# 🎓 Smart Classroom — Web-based Teaching Tool

**Ex2: Vibe Coding & Deep Designing — Web-based Teaching Tool**  
*Introduction to Software Engineering (OOP, OOD) — Ariel University*

---

## ⚡ How to Run the Project

The app runs as two servers that work together:

| Server | Port | Role |
|---|---|---|
| **Django** (backend) | `8000` | API + database |
| **Vite** (frontend) | `3000` | Serves the React app over **HTTPS** and forwards every `/api` request to Django |

You only ever open port **3000** in the browser. Vite passes API calls to Django inside your computer, so the phone never talks to port 8000 directly.

> **Why HTTPS?** Browsers only allow microphone access on HTTPS pages (or on `localhost`).
> The sound check-in needs the phone's microphone, so the dev server uses a local self-signed certificate.

Open **two terminals** from the project root folder.

### 🔹 Terminal 1: Backend (Django)
```powershell
.\venv\Scripts\Activate.ps1
cd backend
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

### 🔹 Terminal 2: Frontend (Vite)
```powershell
cd frontend
npm run dev
```
Port, HTTPS and the `/api` proxy are configured in [`frontend/vite.config.js`](frontend/vite.config.js), so no extra flags are needed.

### 🔹 Open the app
Go to **`https://localhost:3000`** (note: **https**).

The first time, the browser warns about the certificate, because it was created locally rather than by a known authority. The connection is still encrypted. Click **Advanced → Proceed to localhost**.

---

## 📱 Using the App on a Phone (Lecturer on PC + Student on Phone)

There are two ways to reach the app from a phone. **The tunnel is recommended**, especially for demos in class.

### ✅ Option A: Cloudflare Tunnel (recommended)

A tunnel gives your local server a temporary public HTTPS address. It works from **any network** (home Wi-Fi, university Wi-Fi, mobile data), needs **no firewall changes**, and shows **no certificate warning**.

**One-time install:**
```powershell
winget install --id Cloudflare.cloudflared
```
*(Open a new terminal afterwards so the `cloudflared` command is found.)*

**Each time:** with both servers running, open a **third terminal**:
```powershell
cloudflared tunnel --url https://localhost:3000 --no-tls-verify
```
The output prints an address inside a box, for example:
```
https://some-random-words.trycloudflare.com
```
Open that address on the phone. If it doesn't load straight away, wait ~30 seconds and retry, because new addresses take a moment to become reachable.

Notes:
- **The address changes every time** you start the tunnel.
- **`--no-tls-verify`** only affects the hop between `cloudflared` and Vite on your own computer (Vite uses the local self-signed certificate). The phone's connection uses Cloudflare's real certificate.
- **Stop the tunnel with `Ctrl+C`** when you're done. The address is public and the demo accounts use simple passwords, so don't leave it running unattended.
- Vite only accepts these addresses because of `allowedHosts: ['.trycloudflare.com']` in `vite.config.js`.

### Option B: Same Wi-Fi network (no tunnel)

1. Connect the computer and phone to the **same Wi-Fi network**.
2. Find the computer's address in the Vite terminal, on the `Network:` line marked **WiFi** (ignore the `vEthernet` lines), e.g. `https://192.168.1.5:3000`.
3. Open it on the phone and accept the certificate warning (Chrome: *Advanced → Proceed*; Safari: *Show Details → visit this website*).

If the page hangs on the phone, **Windows Firewall is blocking it**. One-time fix:
- Set the Wi-Fi network profile to **Private**: *Settings → Network & Internet → Wi-Fi → (your network) → Network profile type → Private*.
- Allow port 3000 on private networks (PowerShell **as administrator**):
  ```powershell
  New-NetFirewallRule -DisplayName "Smart Classroom dev (Vite 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
  ```
  To remove it later: `Remove-NetFirewallRule -DisplayName "Smart Classroom dev (Vite 3000)"`

⚠️ Public/university Wi-Fi often blocks devices from reaching each other (*client isolation*). In that case use the tunnel, or connect the computer to the phone's hotspot.

### Sound check-in from the phone

1. **Computer (Lecturer):** sign in as `lecturer1` → open **Introduction to Software Engineering** → **Attendance** tab → **Start check-in**.
2. **Phone (Student):** sign in as `student1` → open the same course → **Attendance** tab → tap **Listen** and allow the microphone.
3. **Computer:** click **Play sound**, with the phone close to the speaker and the volume up.
4. The phone decodes the code, plays a short chime and marks the student **Present**.
5. **Backup:** tap **Enter the code instead** and type the 6-character code shown on the lecturer's screen.

---

## 🔑 Login Accounts (Pre-seeded & Ready)

Use these accounts to log in at [https://localhost:3000](https://localhost:3000) (the sign-in page also has **Lecturer** / **Student** demo buttons that fill them in):

| Role | Username | Password | What You Can Do |
| :--- | :--- | :--- | :--- |
| 👨‍🏫 **Lecturer** | `lecturer1` | `password123` | Start sound attendance broadcast, download CSV spreadsheet, create assignments, launch live polls, generate AI lecture summaries |
| 🧑‍🎓 **Student 1** | `student1` | `password123` | Listen for sound to sign attendance, submit code, get instant AI review, view anonymous peer comparisons |
| 🧑‍🎓 **Student 2** | `student2` | `password123` | Classmate for peer comparison and poll testing |
| 🧑‍🎓 **Student 3** | `student3` | `password123` | Classmate for peer comparison and poll testing |

---

## 🎯 3-Minute Quick Demo Walkthrough

Once the app is open in your browser:

### Step 1: Sound Attendance
1. Log in as **Lecturer** (`lecturer1` / `password123`).
2. Open the **Introduction to Software Engineering** course → **Attendance** tab.
3. Click **Start check-in**, then **Play sound**. You will hear a short sequence of tones from your speakers.
4. Open an incognito window (or a phone, see above) and log in as **Student** (`student1` / `password123`).
5. Open the same course → **Attendance** → click **Listen**.
6. The student's device detects the tones, decodes the code and marks the student **Present** with a chime.
7. *Backup:* the student can tap **Enter the code instead**, or the lecturer can click **Mark manually**.
8. Click **Export attendance** on the lecturer side to download a `.csv` spreadsheet.

### Step 2: Homework Submission with Instant Review
1. As a **Student**, open the course → **Assignments** tab.
2. Pick an assignment (e.g. *Ex1: Design Patterns*) and click **Submit**.
3. Paste code and click **Submit**. The review generates a score (e.g. `89/100`), strengths and suggestions, visible under **Submissions**.
4. Click **Compare with class** to see how your score compares to the class, without any names.

### Step 3: In-Class Poll
1. As a **Lecturer**, open the course → **Polls** → **New poll**.
2. Type a question (e.g. *"Which pattern decouples algorithms from clients?"*) with options (*Strategy, Observer, Singleton*).
3. As a **Student**, tap an option to vote. Results are shown as percentage bars (refresh to see new votes).

### Step 4: Lecture Summary
1. As a **Lecturer**, open the course → **Summaries** → **New summary**.
2. Paste meeting notes or a transcript from Zoom/Google Meet.
3. Click **Create summary** to get a structured study guide with review questions.

---

## 🌟 Features Overview

- **🔊 Acoustic Sound Attendance:** In-class automated attendance via Web Audio API frequency tones.
- **🛡️ Manual Attendance Fallback:** Instant roster status marking and token backup.
- **📊 Offline Spreadsheet Export:** Download attendance as a `.csv` file.
- **📝 Homework & AI Review:** Automatic rubric scoring and feedback on code submissions.
- **🔒 Anonymous Peer Comparison:** Compare performance with classmates while preserving complete anonymity.
- **⚡ KISS Live Polls:** Quick in-class single-choice polls with live percentage bars.
- **🤖 AI Lecture Summaries:** Summarizes video transcripts/notes into organized study sheets.
- **💬 Real-Time Feedback:** Real-time student questions and comments with an anonymous toggle.
- **🔐 Role-Based Access Control:** Strict JWT protection; students only see their enrolled courses and private submissions.

---

## 🏗️ Relational Database Schema (SQLite)

1. **User:** `id`, `username`, `password_hash`, `email`, `first_name`, `last_name`, `role` (`'student'` or `'lecturer'`)
2. **Course:** `id`, `name`, `code`, `lecturer_id` (FK ➔ User), `created_at`
3. **Student_Courses (Many-to-Many):** `id`, `student_id` (FK ➔ User), `course_id` (FK ➔ Course), `enrolled_at`
4. **AttendanceSession:** `id`, `course_id` (FK ➔ Course), `sound_token`, `is_active`, `expires_at`
5. **Attendance:** `id`, `course_id` (FK ➔ Course), `student_id` (FK ➔ User), `date`, `status` (`'present' | 'late' | 'absent'`), `signed_via` (`'sound' | 'manual'`), `created_at`
6. **Assignment:** `id`, `course_id` (FK ➔ Course), `title`, `prompt_text`, `due_date`, `created_at`
7. **Submission:** `id`, `assignment_id` (FK ➔ Assignment), `student_id` (FK ➔ User), `code_content`, `llm_feedback`, `score`, `submitted_at`
8. **Poll:** `id`, `course_id` (FK ➔ Course), `question`, `options` (JSON list), `is_active`, `created_at`
9. **PollResponse:** `id`, `poll_id` (FK ➔ Poll), `student_id` (FK ➔ User), `selected_option`, `created_at`
10. **Lecture_Summary:** `id`, `course_id` (FK ➔ Course), `date`, `ai_summary`, `created_at`
11. **Comment:** `id`, `course_id` (FK ➔ Course), `student_id` (FK ➔ User), `text`, `is_anonymous`, `created_at`

---

## 📑 Full Engineering Documentation

Detailed specification and design documents are available in the [`docs/`](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/) directory:

- [📄 Statement of Work (SoW)](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/SoW.md)
- [📋 Software Requirements Specification (SRS)](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/SRS.md)
- [👤 Main Use Cases & Client Stories](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/Use_Cases.md)
- [📐 Architecture, Class & Sequence Diagrams (Mermaid)](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/Architecture_and_Diagrams.md)
- [🧪 Testing Strategy & Test Plan](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/Testing_Strategy.md)
- [⚙️ Technical Tools Report & Evaluation](file:///c:/Users/AMIR/Documents/איתמר/Ex2_oop/docs/Tools_Report.md)

---

## 🧪 Running the Automated Test Suite

To verify that all backend endpoints, authentication, sound tokens, and AI evaluations are working properly:
```powershell
cd "c:\Users\AMIR\Documents\איתמר\Ex2_oop"
.\venv\Scripts\Activate.ps1
python backend/test_api.py
```

---

## ❓ Troubleshooting & Tips

- **Microphone permission blocked?** Make sure the address starts with `https://`, then click the lock/microphone icon in the address bar and choose *Allow*. On a device without a microphone, use **Enter the code instead**.
- **Phone shows "Didn't catch the code clearly"?** Background noise or low volume. Move closer, raise the volume and click **Play sound** again, or type the code.
- **Phone page keeps loading and never opens?** Windows Firewall is blocking it. Use the tunnel (Option A) or see the firewall fix in Option B.
- **Port already in use?** Find what's using it with `Get-NetTCPConnection -LocalPort 3000 -State Listen` (the `OwningProcess` column is the process ID), then stop it with `Ctrl+C` in its terminal or `Stop-Process -Id <PID>`.
- **Database reset:** To reseed the database from scratch:
  ```powershell
  cd backend
  python seed_data.py
  ```
