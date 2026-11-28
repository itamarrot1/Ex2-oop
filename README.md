# Smart Classroom

A web app for lecturers and students: attendance by sound, AI homework review, live polls, class discussion and AI lecture summaries.

**Stack:** Django REST (backend) · React + Vite (frontend) · SQLite · Gemini API (AI)

## The problem

Today's online teaching tools don't really help in class. Taking attendance wastes lecture time, lecturers can't tell in the moment whether the class understood, students wait days for homework feedback, and lecture recordings are rarely watched. We need simpler, LLM-ready tools that work on a student's phone.

## Scope

**In scope:**
1. **Attendance:** the lecturer plays a short sound and students' phones check them in automatically (typed code as backup). Attendance is organized by lecture, with a semester overview and a spreadsheet (CSV) export.
2. **Discussion:** students ask questions and comment in real time or later, optionally anonymously.
3. **Live polls:** quick in-class polls with live results.
4. **Lecture summaries:** the lecturer uploads a lecture recording and gets an AI summary for students.
5. **Homework review:** students submit text or files (PDF/Word) and get an AI score and feedback, plus an anonymous comparison to the class. The lecturer can edit the final grade.

**Out of scope:** integration with Moodle, Zoom or university systems; personal information beyond name and email; a native mobile app (the web app works on phones); production hosting.

---

## Requirements

- Python 3.12+
- Node.js 22+
- *(optional, for phones)* [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/): `winget install --id Cloudflare.cloudflared`

## First-time setup

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd backend
python manage.py migrate
python seed_data.py
cd ..\frontend
npm install
```

**AI features (lecture summaries, homework review):** copy `backend/.env.example` to `backend/.env` and set `GEMINI_API_KEY` (free key from [Google AI Studio](https://aistudio.google.com)). Restart the backend after changing it. Note: on Gemini's free tier, Google may use uploaded content to improve its products.

## Run

**Terminal 1: backend**
```powershell
.\venv\Scripts\Activate.ps1
cd backend
python manage.py runserver 8000
```

**Terminal 2: frontend**
```powershell
cd frontend
npm run dev
```

Open **http://localhost:3000**.

## Open on a phone

With both servers running, in **Terminal 3**:
```powershell
cloudflared tunnel --url http://localhost:3000
```
Open the `https://….trycloudflare.com` address it prints on the phone. It works on any network. Stop with `Ctrl+C`. The address changes on every run.

Use the tunnel address on phones: the sound check-in needs the microphone, which browsers only allow over HTTPS.

## Demo accounts

| Role | Username | Password |
|---|---|---|
| Lecturer | `lecturer1` | `password123` |
| Student | `student1`, `student2`, `student3` | `password123` |

## Tests

```powershell
.\venv\Scripts\Activate.ps1
python backend/test_api.py
```

## Known issues

- **Missing permission checks on edit/delete (IDOR).** Comments can be edited or deleted by any signed-in user who can see them, by calling the API directly. For example, a student can delete another student's comment with `DELETE /api/comments/<id>/`. The UI has no such buttons, but the server doesn't block the request.
  **Fix:** check ownership in `perform_update` / `perform_destroy`, like `PollViewSet._require_owner` in [`backend/api/views.py`](backend/api/views.py). (Polls, assignments and summaries are already protected.)

Design documents are in [`docs/`](docs/).
