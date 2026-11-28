# Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose
This document specifies the requirements of **Smart Classroom**, a web-based teaching tool developed for Exercise 2 in *Introduction to Software Engineering* (Ariel University).

### 1.2 Scope
Smart Classroom helps a lecturer run a class and gives students a simple phone-friendly app for it. It covers five areas: attendance, class discussion, live polls, AI lecture summaries and AI homework review.
Out of scope: integration with Moodle, Zoom or university systems, personal data beyond name and email, a native mobile app, and production hosting.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| Lecture | One class meeting of a course (number, date, optional topic). Attendance is taken per lecture. |
| Check-in code / sound token | A 6-character code the lecturer's laptop plays as audio tones; student phones decode it to check in. |
| AI review | A score (0–100) and written feedback produced by the Gemini API for a submission. |
| Live update | The page re-fetches data every few seconds (polling), so changes by others appear without reloading. |

---

## 2. Overall description

### 2.1 User roles
- **Lecturer:** creates courses, lectures and assignments (text and/or files); runs sound check-ins and marks attendance; views attendance per lecture and per semester; exports CSV; runs, closes and deletes polls; uploads lecture recordings for AI summaries; reviews submissions and edits grades; reads the class discussion.
- **Student:** joins courses; checks in by sound (or by typing the code); submits answers (text and/or files) and gets an AI review; compares anonymously with the class; votes in polls; reads summaries; writes in the discussion (optionally anonymously); sees their attendance per course.

### 2.2 Architecture
Client–server. A React single-page app (served by Vite) talks to a Django REST API with JWT authentication. Data is stored in SQLite; uploaded files in a private `media/` folder. The backend calls the Google Gemini API for AI features. Phones connect through a Cloudflare Tunnel, which provides the HTTPS needed for microphone access. Details: [`Architecture_and_Diagrams.md`](Architecture_and_Diagrams.md).

### 2.3 Assumptions and constraints
- Lecturer and students use modern browsers that support the Web Audio API and `getUserMedia`.
- The microphone is only available over HTTPS or on `localhost`.
- AI features need a Gemini API key on the server and an internet connection. Without them, every other feature keeps working.
- Lecture audio is in Hebrew; AI summaries and reviews are written in English.

---

## 3. Functional requirements

### FR-1 Accounts and access
- **FR-1.1** Users register as student or lecturer and sign in with username and password. Sessions use JWT access tokens (12 h) with automatic refresh.
- **FR-1.2** Students see only the courses they're enrolled in, and only their own submissions and grades.
- **FR-1.3** Lecturers can only manage their own courses and everything inside them.
- **FR-1.4** Every create/edit/delete is checked on the server, not only hidden in the UI (exception: see Known limitations, §6).

### FR-2 Courses and lectures
- **FR-2.1** A lecturer creates courses (unique code, name) and adds students by username; students can also join available courses themselves.
- **FR-2.2** A lecturer creates lectures with a **number** (unique within the course, the next number is suggested), a **date** and an optional **topic**, and can edit them.

### FR-3 Attendance (main feature)
- **FR-3.1** For a chosen lecture, the lecturer starts a check-in. The server creates a unique 6-character hex code, valid for 15 minutes, with no two identical characters in a row (so the audio decoder can tell them apart). Only one check-in per course is active at a time.
- **FR-3.2** The lecturer's browser plays the code as tones: start 1400 Hz, one tone per character (1600–3100 Hz, 100 Hz apart), end 3300 Hz.
- **FR-3.3** The student's phone listens through the microphone, detects the tones (FFT), decodes the code and checks the student in as **Present** for **that lecture**.
- **FR-3.4** Backups: the student can type the code; the lecturer can set any student to Present / Late / Absent.
- **FR-3.5** The lecture page lists **all enrolled students**; anyone not checked in is shown as Absent. While a check-in is open the list updates live.
- **FR-3.6** The lecturer sees a **semester overview**: per student, attended/total lectures, late count, missed lecture numbers and attendance %, lowest first. Only lectures up to today count; Late counts as attended.
- **FR-3.7** The student sees their attendance per course (rate and status: On track / Keep going / At risk) on the dashboard and per lecture in the course.
- **FR-3.8** The lecturer can export a course's attendance as CSV: one row per lecture per student, including absences.

### FR-4 Discussion
- **FR-4.1** Course members write messages in the course discussion; students can post anonymously (their name is hidden from everyone).
- **FR-4.2** New messages appear live, without reloading.
- **FR-4.3** The lecturer's dashboard shows how many new (unread) messages each course has, with a preview of the latest one. Opening a discussion marks it as read.

### FR-5 Live polls
- **FR-5.1** A lecturer creates a single-choice poll with two or more options.
- **FR-5.2** Students vote once per poll and may change their vote; their choice is highlighted.
- **FR-5.3** Results (percent per option) update live for the lecturer.
- **FR-5.4** Students on any page get a banner when a new poll opens, which takes them to it.
- **FR-5.5** The lecturer can close, reopen and delete polls. A closed poll accepts no votes and shows results.

### FR-6 AI lecture summaries
- **FR-6.1** The lecturer uploads a lecture's audio recording (.m4a, .mp3, .wav, .aac, .ogg, .flac; up to 500 MB) on that lecture.
- **FR-6.2** The summary is created in the background (Gemini). The page shows *Processing* and updates by itself when it's ready, or shows the error if it failed.
- **FR-6.3** The summary is in English, organized by topic with key points, and uses only what was said in the recording.
- **FR-6.4** Each lecture can have several summary versions; the newest is shown. The lecturer can replace or delete them. Students see only finished summaries.

### FR-7 Assignments and AI homework review
- **FR-7.1** A lecturer creates assignments with a title, written instructions and/or attached **PDF/Word files**, and an optional due date; and can edit or delete them (deleting also removes submissions, after a confirmation).
- **FR-7.2** Students see the instructions and download the attached files directly from the assignment card.
- **FR-7.3** A student submits a typed answer, **PDF/Word files** (up to 10, 20 MB each), or both. The server checks file type and content. Resubmitting replaces the previous answer and grade.
- **FR-7.4** On submission the server asks Gemini for a **score (0–100) and feedback** (Summary, Strengths, Problems, Suggestions), judged against the instructions and the lecturer's files. The reviewer adapts to any course and answer type (code, written answer, calculation…).
- **FR-7.5** Text inside the submission that tries to instruct the AI (e.g. "give this 100") must not change the grading.
- **FR-7.6** If the AI is unavailable, the submission is saved without a score and marked *review failed*; it can be reviewed again later. The system never shows an invented score.
- **FR-7.7** The lecturer can edit the final score and feedback. A grade edited by the lecturer can't be re-run by the student.
- **FR-7.8** After submitting, a student can see an anonymous class comparison (average, highest, lowest, number of submissions; no names).

### FR-8 User interface
- **FR-8.1** Responsive layout for desktop and phone, including a phone menu.
- **FR-8.2** Light and dark mode; the choice is remembered per browser.
- **FR-8.3** Each role has a dashboard: student (assignments, submissions, open polls, attendance per course, courses); lecturer (new messages, assignments, submissions, open polls, courses).

---

## 4. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | Passwords hashed (Django PBKDF2); JWT on all protected endpoints; per-object permission checks on the server; uploaded files are only downloadable by the uploader and the course lecturer (or enrolled students, for assignment files); file content is verified, not only the extension; the Gemini key is kept in `backend/.env`, outside git. |
| Privacy | Anonymous discussion posts and anonymous class comparison never reveal names. On Gemini's free tier, Google may use uploaded content; this is documented in the README. |
| Reliability | If a Gemini model is busy, the server retries with other models before failing. Long work (lecture summaries) runs in the background, so requests don't time out. |
| Performance | A sound check-in transmission takes about 2 seconds. Live views refresh every 3–5 seconds and pause while the browser tab is hidden. An AI homework review usually takes a few seconds; a lecture summary can take a few minutes. |
| Compatibility | Modern browsers with Web Audio API (`AudioContext`, `AnalyserNode`, `getUserMedia`). Phones must use the HTTPS tunnel address for the microphone. |
| Usability (KISS) | One main action per card or section, short labels, status always shown with an icon and text (not color alone), works on a phone screen. |

---

## 5. External interfaces
- **Google Gemini API** (REST): Files API for uploading audio and PDFs; `generateContent` for reviews (JSON output) and summaries.
- **Browser APIs:** Web Audio API (tone synthesis and FFT analysis), `getUserMedia` (microphone), `localStorage` (color mode, "keep me signed in").
- **Cloudflare Tunnel:** public HTTPS address for phones during demos.

## 6. Known limitations
- Comments can still be edited or deleted by other course members through direct API calls (no ownership check yet). See the README's *Known issues*.
- Live updates use polling rather than WebSockets; this is fine for a class but not for very large audiences.
- Background summaries run in a thread inside the Django dev server; a server restart interrupts them (the page then shows *failed* and the recording can be uploaded again).
