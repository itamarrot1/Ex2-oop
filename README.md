# 🎓 Smart Classroom — Web-based Teaching Tool

**Ex2: Vibe Coding & Deep Designing — Web-based Teaching Tool**  
*Introduction to Software Engineering (OOP, OOD) — Ariel University*

---

## ⚡ How to Run the Project (Super Easy!)

You can start the entire project in **1 click** or with two simple terminal commands:

### 🟢 Method 1: The Easiest Way (1-Click on Windows)
Just **double-click** the file:
```
run_all.bat
```
*(Located in the project root folder)*

**What this does automatically:**
1. Starts the **Django Backend** on `http://localhost:8000` (applies database migrations automatically).
2. Starts the **React Frontend** on `http://localhost:3000`.
3. Opens your browser automatically to `http://localhost:3000`.

---

### 💻 Method 2: Manual Terminal Commands (Step-by-Step)

If you prefer running from PowerShell or Command Prompt, open **two separate terminal windows**:

#### 🔹 Terminal 1: Start the Backend (Django)
```powershell
# 1. Go into the project directory
cd "c:\Users\AMIR\Documents\איתמר\Ex2_oop"

# 2. Activate the Python virtual environment
.\venv\Scripts\Activate.ps1

# 3. Go to the backend folder and start Django
cd backend
python manage.py migrate
python manage.py runserver 8000
```
*(Backend runs at: `http://localhost:8000/api/`)*

#### 🔹 Terminal 2: Start the Frontend (React + Vite)
```powershell
# 1. Go into the frontend folder
cd "c:\Users\AMIR\Documents\איתמר\Ex2_oop\frontend"

# 2. Start the React server
npm run dev -- --port 3000 --host
```
*(Frontend runs at: `http://localhost:3000`)*

---

## 📱 How to Run on Your Phone (Teacher on PC + Student on Phone)

You can run the teacher dashboard on your computer and open the student app on your smartphone over your local Wi-Fi:

1. **Connect both devices:** Make sure your computer and phone are connected to the **same Wi-Fi network**.
2. **Start the application on your computer:**
   - Double click `run_all.bat`.
3. **On your Computer (Teacher):**
   - Open browser at `http://localhost:3000`.
   - Log in as **Lecturer**: `lecturer1` / `password123`.
   - Go to **I2SE** ➔ **📋 Sound Attendance** ➔ Click **"Generate Acoustic Token"** and **"Play Sound Broadcast"**.
4. **On your Smartphone (Student):**
   - Open Safari or Chrome on your phone.
   - Navigate to your computer's local Wi-Fi address:
     ```
     http://192.168.10.7:3000
     ```
     *(Note: If your computer's IP changes, check it by typing `ipconfig` in Command Prompt).*
   - Log in as **Student**: `student1` / `password123`.
   - Go to **I2SE** ➔ **📋 Sound Attendance**:
     - **Via Sound:** Click **"Start Listening for Sound"** and bring the phone near the PC speaker while it broadcasts tones!
     - **Via Token Backup:** Or type the 6-character token from the teacher's screen and tap **"Submit Token"**.
   - You can also answer live polls, submit code assignments, and ask questions right from your phone!

---

## 🔑 Login Accounts (Pre-seeded & Ready)

Use these accounts to log in at [http://localhost:3000](http://localhost:3000):

| Role | Username | Password | What You Can Do |
| :--- | :--- | :--- | :--- |
| 👨‍🏫 **Lecturer** | `lecturer1` | `password123` | Start sound attendance broadcast, download CSV spreadsheet, create assignments, launch live polls, generate AI lecture summaries |
| 🧑‍🎓 **Student 1** | `student1` | `password123` | Listen for sound to sign attendance, submit code, get instant AI review, view anonymous peer comparisons |
| 🧑‍🎓 **Student 2** | `student2` | `password123` | Classmate for peer comparison and poll testing |
| 🧑‍🎓 **Student 3** | `student3` | `password123` | Classmate for peer comparison and poll testing |

---

## 🎯 3-Minute Quick Demo Walkthrough

Once the app is open in your browser:

### Step 1: Acoustic Sound Attendance
1. Log in as **Lecturer** (`lecturer1` / `password123`).
2. Click on the **I2SE** course ➔ Go to the **📋 Sound Attendance** tab.
3. Click **"1. Generate Acoustic Token"**, then click **"2. 🔊 Play Sound Broadcast"**. You will hear the frequency tones playing from your speakers!
4. Open an incognito window or another browser tab and log in as **Student** (`student1` / `password123`).
5. Open **I2SE** ➔ Go to **Sound Attendance** ➔ Click **"Start Listening for Sound"**.
6. The student's device detects the tones, displays the audio visualizer, decodes the token, and marks the student **Present** with a celebratory chime!
7. *Backup:* You can also type the 6-character token manually or let the lecturer mark the student manually from the dropdown.
8. Click **"Export Attendance Sheet (.csv)"** on the lecturer side to download the spreadsheet!

### Step 2: Homework Submission with Instant AI Deep Review
1. As a **Student**, click the **📝 Assignments & AI Review** tab.
2. Select an assignment (e.g. *Ex1: Design Patterns*).
3. Paste code into the submission box and click **"Submit & Get AI Review"**.
4. The AI reviewer immediately analyzes the code, generating an objective score (e.g. `89/100`), key strengths, improvements, and OOP architectural critique.
5. Click **"Anonymous Class Comparison"** to see how your score compares to the class average without seeing any student names.

### Step 3: Live In-Class Poll
1. As a **Lecturer**, go to **📊 Live Polls** ➔ Click **"+ New Quick Poll"**.
2. Type a question (e.g. *"Which pattern decouples algorithms from clients?"*) with options (*Strategy, Observer, Singleton*).
3. As a **Student**, click the answer button to vote. The real-time percentage distribution bar updates instantly!

### Step 4: AI Lecture Summary
1. As a **Lecturer**, go to **🤖 AI Lecture Summaries**.
2. Paste meeting notes or transcript from Zoom/Google Meet.
3. Click **"Generate AI Summary"** to get a clean structured study guide with review questions.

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

- **Microphone permission blocked?** Click the camera/microphone icon in the browser address bar and select *"Allow"* for `http://localhost:3000`. If testing on a device without a microphone, use the manual token backup box!
- **Port already in use?** If port 8000 or 3000 is occupied, close any existing background terminal windows and re-run `run_all.bat`.
- **Database reset:** To reseed the database from scratch:
  ```powershell
  cd backend
  python seed_data.py
  ```
