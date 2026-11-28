# Statement of Work (SoW)

**Project:** Smart Classroom — Web-based Teaching Tool (Ex2)
**Course:** Introduction to Software Engineering (OOP, OOD), Ariel University

---

## 1. Background

Online teaching tools today don't really help *in* class. Attendance takes lecture time, the lecturer can't tell in the moment whether the class understood, homework feedback arrives days later, and lecture recordings are rarely watched. The exercise asks for a design of better, simpler, LLM-ready tools, demonstrated as a working web app in a real class.

## 2. Objectives

1. Take attendance in seconds, with nothing to install, and give the lecturer a clear picture per lecture and per semester.
2. Let the lecturer check understanding on the spot, and let students ask questions without interrupting.
3. Use AI to give fast, fair homework feedback and to turn lecture recordings into study summaries.
4. Keep it simple (KISS): students only need a phone browser.

## 3. Scope

### 3.1 In scope
| # | Feature (exercise item) | What is delivered |
|---|---|---|
| 1 | **Attendance** (main feature) | Lectures per course; check-in by sound (laptop plays tones, phones decode them) with a typed-code fallback; manual marking; live roster; semester overview per student; attendance per course for students; CSV export |
| 2 | **Comments and suggestions** | Course discussion, live, optionally anonymous; unread messages on the lecturer dashboard |
| 3 | **KISS polls** | Single-choice polls with live results; banner for new polls; close, reopen, delete |
| 4 | **ML lecture summary** | Upload a lecture's audio recording; AI summary in English, created in the background, attached to the lecture |
| 5 | **LLM homework review** | Assignments with text and/or PDF/Word instructions; submissions with text and/or files; AI score and feedback for any course type; lecturer can edit the final grade; anonymous class comparison of scores |
| — | Platform | Accounts and roles (student/lecturer), responsive UI with phone menu, light/dark mode, HTTPS access for phones via a tunnel |

### 3.2 Out of scope
- Integration with Moodle, Zoom or university systems (per the exercise guidelines).
- Personal information beyond name and email.
- A native mobile app (the web app runs on phones).
- Production hosting, scaling and monitoring.

## 4. Deliverables

Mapped to the exercise's To-Do list:

| To-Do | Deliverable | Location |
|---|---|---|
| 1 | Repository; problem and scope | GitHub repo, [`README.md`](../README.md) |
| 2 | Submission via the course form | (by the team) |
| 3 | Technical tools report, tested in real life | [`Tools_Report.md`](Tools_Report.md) |
| 4 | Statement of Work | this document |
| 5 | Software Requirements Specification | [`SRS.md`](SRS.md) |
| 6 | Main use cases / client stories | [`Use_Cases.md`](Use_Cases.md) |
| 7 | Main software components | [`Architecture_and_Diagrams.md`](Architecture_and_Diagrams.md) §2 |
| 8 | Low-level class and sequence diagrams | [`Architecture_and_Diagrams.md`](Architecture_and_Diagrams.md) §3–8 |
| 9 | Testing strategy (per component) and automated tests | [`Testing_Strategy.md`](Testing_Strategy.md), `backend/api/tests.py` |
| 10 | Working demo web application | `backend/`, `frontend/` (run instructions in the README) |
| 11 | Demo in class | Live, lecturer on a laptop and students on phones |
| 12 | Conclusion and results | [`Results.md`](Results.md) |

## 5. Milestones

| # | Milestone | Content |
|---|---|---|
| M1 | Foundation | Data model, Django REST API, JWT authentication, React app skeleton |
| M2 | Attendance | Sound transmitter/receiver, lectures, live roster, phone access over HTTPS (tunnel), semester overview |
| M3 | Class interaction | Live polls, discussion, live updates, dashboards |
| M4 | AI features | Gemini integration: homework review (text and files), lecture summaries from audio, model fallback |
| M5 | UX and hardening | Redesign (clean UI, colors, dark mode, mobile), permission fixes, file validation, privacy fixes |
| M6 | Documentation and demo | README, all design documents, test plan, class demo rehearsal |

## 6. Technical stack

- **Backend:** Python 3.12, Django 6, Django REST Framework, SimpleJWT, SQLite
- **Frontend:** React 19, Vite, Material UI, Web Audio API
- **AI:** Google Gemini API (homework review, lecture summaries)
- **Access for phones:** Cloudflare Tunnel (HTTPS)
- **Tooling:** Git + GitHub, oxlint, Mermaid, Django test runner

## 7. Acceptance criteria

1. The app runs locally with two servers (frontend on port 3000, backend on port 8000) using the README instructions.
2. In a real class, a lecturer starts a check-in and plays the sound; student phones (via the tunnel address) record attendance for that lecture, and the lecturer's list updates live.
3. If the microphone isn't available, typing the code or manual marking records attendance, and the CSV export includes every lecture and student.
4. A poll started by the lecturer reaches students' phones and its results update live; a closed poll accepts no votes.
5. A submitted answer (text or PDF/Word) receives a score and feedback, or a clear "review pending" state if the AI is unavailable, never an invented score.
6. An uploaded lecture recording produces a summary that students can read.
7. Students only see their own courses, submissions and grades; the class comparison shows scores only, without names or answers.
8. The automated test suite (`python manage.py test api`) passes.

## 8. Assumptions and risks

| Risk | Impact | Mitigation |
|---|---|---|
| Classroom noise or a weak speaker | Sound check-in fails for some phones | Typed code and manual marking; replay the sound |
| University Wi-Fi blocks device-to-device traffic | Phones can't reach the laptop | Cloudflare Tunnel works over any network, including mobile data |
| Gemini busy, retired model or quota limit | AI features fail during the demo | Fallback across several models; submissions saved and reviewable later; rehearse with a short recording |
| Microphone permission requires HTTPS | No sound check-in on phones | Phones use the tunnel's HTTPS address |
| Free-tier AI may use uploaded content | Privacy of recordings and answers | Documented in the README; demo uses non-sensitive content |
