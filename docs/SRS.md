# Software Requirements Specification (SRS)

## 1. Introduction
### 1.1 Purpose
This document specifies the software requirements for the **Smart Classroom** application, developed for Exercise 2 in Introduction to Software Engineering.

### 1.2 Scope
Smart Classroom is a responsive web application designed for interactive teaching, automated acoustic attendance tracking, live polling, and AI-assisted code assessment.

---

## 2. Overall Description
### 2.1 User Roles
- **Lecturer:** Manages courses, starts attendance sessions, plays acoustic broadcast, marks attendance manually, publishes assignments, launches polls, triggers AI code evaluations, and generates class summaries.
- **Student:** Views enrolled courses, joins new courses, listens for acoustic sound tokens to sign attendance, submits homework code, inspects AI reviews, participates in polls, and asks questions.

### 2.2 System Architecture
Client-Server architecture:
- **RESTful API Backend (Django + DRF):** Provides stateless endpoints secured via JWT.
- **Single Page Application (React + Vite):** Communicates asynchronously with the backend and directly utilizes the browser Web Audio API for audio synthesis and microphone FFT spectrum analysis.

---

## 3. Specific Requirements

### 3.1 Functional Requirements

#### FR-1: Authentication & Authorization
- **FR-1.1:** The system shall authenticate users via JWT (JSON Web Tokens) with 12-hour validity.
- **FR-1.2:** The system shall enforce role-based access:
  - Students can only query courses where their ID exists in `StudentCourse`.
  - Students can only view submissions/grades belonging to their user account.
  - Lecturers can only edit or manage courses they teach.

#### FR-2: Acoustic Attendance
- **FR-2.1:** The lecturer shall be able to start an active attendance session generating a unique 6-character hex acoustic token (15-minute expiration).
- **FR-2.2:** The lecturer's client shall synthesize audio tones using Web Audio API:
  - Preamble: 1400 Hz
  - Tones: 1600 Hz to 3100 Hz (spaced by 100 Hz for hex characters 0-F)
  - Postamble: 3300 Hz
- **FR-2.3:** The student client shall access device microphone input, perform FFT peak frequency detection, decode the token, and automatically trigger attendance check-in.
- **FR-2.4 (Backup):** The system shall provide a manual token entry box for students and a direct student selection dropdown for lecturers.
- **FR-2.5 (Spreadsheet):** The lecturer shall be able to download the complete attendance sheet as a `.csv` file.

#### FR-3: Homework & LLM Assessment
- **FR-3.1:** Lecturers can create assignments with titles, detailed prompts, and due dates.
- **FR-3.2:** Students can submit solutions (code/text).
- **FR-3.3:** Upon submission, the backend automatically triggers an AI review producing:
  - An objective rubric score (0-100)
  - Key strengths
  - Actionable improvement suggestions
  - OOP / architectural analysis
- **FR-3.4 (Anonymous Comparison):** Students and lecturers can view a comparison table where all peer solutions and scores are anonymized (e.g., Student #1, Student #2) without exposing usernames.

#### FR-4: KISS Live Polls
- **FR-4.1:** Lecturers can broadcast quick single-choice questions with multiple options.
- **FR-4.2:** Students can vote once per poll.
- **FR-4.3:** Live percentage distribution bars update dynamically for the classroom.

#### FR-5: ML Lecture Summaries
- **FR-5.1:** Lecturers can paste class video transcripts or meeting notes (Zoom / Google Meet).
- **FR-5.2:** The system generates structured summaries including core concepts, discussion highlights, and suggested review questions.

---

## 4. Non-Functional Requirements
- **Performance:** Acoustic tone transmission completes in < 2 seconds. API endpoints respond in < 150ms.
- **Security:** Passwords hashed with PBKDF2; JWT Bearer authentication on protected endpoints.
- **Compatibility:** Works on all modern web browsers supporting Web Audio API (`AudioContext`, `AnalyserNode`, `getUserMedia`).
- **Simplicity:** KISS UI design compliant with smartphone screens.
