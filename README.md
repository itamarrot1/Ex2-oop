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

Design documents are in [`docs/`](docs/).
