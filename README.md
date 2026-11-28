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

### Gemini API key (for the AI features)

The AI features (homework review, lecture summaries) need a free Gemini API key. Everything else works without one; the AI buttons then show a clear "not set up" message.

1. Go to [Google AI Studio](https://aistudio.google.com/apikey), sign in with a Google account, and click **Create API key**. Copy the key (it starts with `AIza`).
2. Create the key file from the example (run from the project folder):
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
3. Open `backend\.env` and paste the key after the `=`:
   ```
   GEMINI_API_KEY=AIza...your key...
   ```
4. Start (or restart) the backend.

`backend/.env` is in `.gitignore`, so the key stays on your computer and is never committed. Note: on Gemini's free tier, Google may use uploaded content to improve its products.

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

Automated backend tests (53 tests, a temporary test database, Gemini mocked, no server needed):
```powershell
.\venv\Scripts\Activate.ps1
cd backend
python manage.py test api
```

End-to-end script against the running servers (uses the dev database and the real Gemini API):
```powershell
python backend/test_api.py
```

Design documents are in [`docs/`](docs/).
