# Smart Classroom

A web app for lecturers and students: attendance by sound, assignments with automatic code review, live polls and lecture summaries.

**Stack:** Django REST (backend) · React + Vite (frontend) · SQLite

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
