# Architecture, Components, Class & Sequence Diagrams

## 1. Architecture overview

```mermaid
flowchart LR
    subgraph Devices
        PC["💻 Lecturer laptop<br/>(browser)"]
        Phone["📱 Student phone<br/>(browser)"]
    end
    Tunnel["☁️ Cloudflare Tunnel<br/>(HTTPS for phones)"]
    subgraph Computer["Lecturer's computer / server"]
        Vite["Vite dev server :3000<br/>React app + /api proxy"]
        Django["Django REST API :8000"]
        DB[("SQLite")]
        Media[("media/<br/>uploaded files")]
    end
    Gemini["🤖 Google Gemini API"]

    PC -->|http://localhost:3000| Vite
    Phone -->|https://…trycloudflare.com| Tunnel --> Vite
    Vite -->|/api/*| Django
    Django --> DB
    Django --> Media
    Django -->|HTTPS REST| Gemini
```

The app is a **single-page React app** talking to a **REST API** over JSON:

| Layer | Technology | Responsibility |
|---|---|---|
| Presentation | React 19 + MUI, served by Vite | Pages and components, live updates (polling), sound transmit/receive in the browser |
| API & security | Django REST Framework + JWT | Endpoints, authentication, per-object permission checks, validation |
| Business logic | Django views + service modules | Attendance sessions & tokens, grading flow, background summaries, statistics |
| Persistence | SQLite + local `media/` folder | Relational data; uploaded PDF/Word files (not publicly served) |
| AI | Google Gemini API | Homework review (score + feedback), lecture summaries from audio |

**Why a proxy and a tunnel:** the browser only allows microphone access on HTTPS (or `localhost`). Phones reach the app through a Cloudflare Tunnel (real HTTPS). Vite forwards `/api` to Django, so the tunnel only exposes port 3000 and Django is never reached directly.

---

## 2. Main software components

### Frontend (`frontend/src`)

| Component | File(s) | Responsibility |
|---|---|---|
| API client | `services/api.js` | All HTTP calls; adds the JWT token; refreshes it on 401; multipart uploads; protected file downloads |
| Sound engine | `services/soundAuth.js` | **Transmitter:** encodes a 6-char code as audio tones (Web Audio API). **Receiver:** listens via the microphone, FFT frequency detection, decodes the code |
| Auth context | `context/AuthContext.jsx` | Current user, login/logout, token storage |
| Color mode | `context/ColorModeContext.jsx`, `theme.js` | Light/dark design system; all colors come from the theme |
| Live updates | `hooks/usePolling.js` | Re-fetches data every few seconds (pauses when the tab is hidden) |
| Lecture attendance | `components/LecturerAttendance.jsx` | Lecture list, create/edit lecture, sound check-in, live roster, semester overview |
| Lecture summary | `components/LectureSummaryPanel.jsx` | Upload a recording, show processing status, show/replace/delete the summary |
| Assignments | `components/AssignmentCard.jsx`, `components/AssignmentDialogs.jsx` | Assignment cards; create/edit (with files); submit (text and/or files); lecturer grading (`GradeEditor`); class comparison |
| Polls | `components/PollCard.jsx`, `components/NewPollNotifier.jsx` | Voting and results; banner for students when a new poll opens |
| Dashboards | `pages/DashboardPage.jsx`, `components/AttendanceByCourse.jsx`, `components/NewMessages.jsx` | Per-role overview: stats, attendance per course (student), new discussion messages (lecturer) |
| Pages | `pages/*.jsx` | Login, courses, course page (tabs), assignments, submissions, attendance, polls |

### Backend (`backend/api`)

| Component | File | Responsibility |
|---|---|---|
| Domain model | `models.py` | Entities and relations (section 3) |
| Serializers | `serializers.py` | JSON ↔ model; computed fields (`my_status`, `my_vote`, `my_submission`, file lists) |
| ViewSets & endpoints | `views.py` | REST endpoints, role and ownership checks, upload validation, attendance tokens, statistics |
| AI service | `gemini_service.py` | Gemini REST client: file upload, model fallback/retry, `review_submission`, `summarize_lecture_audio`, Word text extraction |
| Routing | `urls.py` | URL → endpoint mapping (DRF router + custom routes) |
| Settings | `smart_classroom/settings.py` | JWT, CORS, media folder, loads `backend/.env` (Gemini key) |

---

## 3. Class diagram: domain model

```mermaid
classDiagram
    direction LR

    class User {
        +int id
        +string username
        +string email
        +string first_name
        +string last_name
        +string role  "student | lecturer"
    }

    class Course {
        +int id
        +string name
        +string code  "unique"
        +datetime created_at
    }

    class StudentCourse {
        +datetime enrolled_at
    }

    class Lecture {
        +int number  "unique per course"
        +date date
        +string topic  "optional"
    }

    class AttendanceSession {
        +string sound_token  "6 hex chars, no repeats"
        +bool is_active
        +datetime expires_at  "now + 15 min"
    }

    class Attendance {
        +date date
        +string status  "present | late | absent"
        +string signed_via  "sound | manual"
    }

    class LectureSummary {
        +string ai_summary  "Markdown"
        +string status  "processing | ready | failed"
        +string error
        +string source_name
    }

    class Assignment {
        +string title
        +string prompt_text  "optional if files attached"
        +datetime due_date
    }

    class AssignmentFile {
        +file file  "PDF / DOCX"
        +string original_name
        +int size
    }

    class Submission {
        +string code_content  "typed answer, may be empty"
        +float score  "0-100"
        +string llm_feedback  "Markdown"
        +string review_status  "pending | ready | failed"
        +string review_error
        +bool edited_by_lecturer
        +datetime submitted_at
    }

    class SubmissionFile {
        +file file  "PDF / DOCX"
        +string original_name
        +int size
    }

    class Poll {
        +string question
        +list options
        +bool is_active
    }

    class PollResponse {
        +int selected_option
    }

    class Comment {
        +string text
        +bool is_anonymous
        +datetime created_at
    }

    class DiscussionSeen {
        +datetime seen_at
    }

    User "1" --> "0..*" Course : teaches
    User "1" --> "0..*" StudentCourse : enrolls
    Course "1" --> "0..*" StudentCourse
    Course "1" --> "0..*" Lecture : has
    Lecture "1" --> "0..*" AttendanceSession : check-ins
    Lecture "1" --> "0..*" Attendance : records
    User "1" --> "0..*" Attendance : attends
    Lecture "1" --> "0..*" LectureSummary : summarized by
    Course "1" --> "0..*" Assignment : contains
    Assignment "1" --> "0..*" AssignmentFile : instructions
    Assignment "1" --> "0..*" Submission : receives
    User "1" --> "0..*" Submission : submits
    Submission "1" --> "0..*" SubmissionFile : attachments
    Course "1" --> "0..*" Poll : runs
    Poll "1" --> "0..*" PollResponse : collects
    User "1" --> "0..*" PollResponse : votes
    Course "1" --> "0..*" Comment : discussion
    User "1" --> "0..*" Comment : writes
    User "1" --> "0..*" DiscussionSeen : read marker
    Course "1" --> "0..*" DiscussionSeen
```

**Key constraints**
- `Attendance`: one record per (lecture, student). A student not checked in counts as *absent*.
- `Submission`: one per (assignment, student); resubmitting replaces the answer, its files and its grade.
- `PollResponse`: one per (poll, student); voting again changes the vote.
- Deleting a lecture, assignment or submission also deletes its files from disk.

---

## 4. Class diagram: backend logic

```mermaid
classDiagram
    direction LR

    class LectureViewSet {
        +list/create/update()
        +roster(lecture_id)  "students + status + active code"
        +upload_recording(lecture_id, audio)  "202, background"
    }
    class CourseViewSet {
        +students / enroll / unenroll()
        +attendance_summary(course_id)  "per-student semester rates"
        +discussion_seen(course_id)
    }
    class AttendanceEndpoints {
        +start_attendance_session(lecture_id)
        +sign_attendance_sound(token)
        +manual_attendance(lecture_id, student_id, status)
        +export_attendance_csv(course_id)
    }
    class AssignmentViewSet {
        +create/update(files)
        +destroy()  "lecturer only"
        +file(id)  "download / delete"
    }
    class SubmissionViewSet {
        +create(text, files)
        +trigger_review()
        +grade(score, feedback)  "lecturer only"
        +download_file(id)
    }
    class PollViewSet {
        +create()
        +update()  "close / reopen"
        +destroy()
    }
    class CommentViewSet {
        +create()  "course members only"
        +update()  "author only"
        +destroy()  "author or course lecturer"
    }
    class GeminiService {
        +review_submission(title, instructions, answer, files, instruction_files)
        +summarize_lecture_audio(path, name, topic)
        +extract_docx_text(path)
        -_generate(parts)  "model fallback + retry"
        -_upload_file(path) / _delete_file()
    }

    SubmissionViewSet ..> GeminiService : grades with
    LectureViewSet ..> GeminiService : summarizes with
```

---

## 5. Sequence diagram: sound attendance for a lecture

```mermaid
sequenceDiagram
    autonumber
    actor L as Lecturer
    participant LC as Lecturer browser
    participant API as Django API
    participant DB as Database
    participant SC as Student phone
    actor S as Student

    L ->> LC: Open course → Attendance → "New lecture"
    LC ->> API: POST /api/lectures/ {course, number, date, topic}
    API ->> DB: create Lecture
    L ->> LC: "Start check-in"
    LC ->> API: POST /api/attendance/start-session/ {lecture_id}
    API ->> DB: deactivate old sessions, create AttendanceSession(token, +15 min)
    API -->> LC: token e.g. "2F6D3A"

    S ->> SC: Attendance tab → "Listen"
    SC ->> SC: open microphone, start FFT analyser
    L ->> LC: "Play sound"
    LC -->> SC: 🔊 tones: start 1400 Hz → one tone per character → end 3300 Hz
    SC ->> SC: decode tones → "2F6D3A"
    SC ->> API: POST /api/attendance/sign-sound/ {token}
    API ->> DB: valid & active session? student enrolled?
    API ->> DB: create Attendance(lecture, present, sound)
    API -->> SC: 201 "Checked in to lecture 3"

    loop every 3 s while the check-in is open
        LC ->> API: GET /api/lectures/{id}/roster/
        API -->> LC: all students with status
    end
    Note over LC: The student appears as Present without a reload
```

---

## 6. Sequence diagram: homework submission with AI review

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant FE as React
    participant API as Django API
    participant DB as Database
    participant G as Gemini API
    actor L as Lecturer

    S ->> FE: write answer and/or attach PDF/Word → Submit
    FE ->> API: POST /api/submissions/ (multipart: assignment, text, files)
    API ->> API: validate enrollment, file type/size/content
    API ->> DB: save Submission (pending) + SubmissionFiles
    API ->> G: upload PDFs (Files API), send Word files as extracted text
    API ->> G: generateContent(prompt + instructions + assignment files + answer)
    alt model busy (503/429)
        API ->> G: retry with the next model (fallback list)
    end
    alt review succeeded
        G -->> API: JSON with score (e.g. 87) and Markdown feedback
        API ->> DB: Submission(ready, score, feedback)
    else AI unavailable
        API ->> DB: Submission(failed, error) — no made-up score
    end
    API -->> FE: submission + review status
    FE -->> S: "Score: 87/100" (or "Review again" later)

    L ->> FE: Submissions → open student → "Edit grade"
    FE ->> API: POST /api/submissions/{id}/grade/ {score, feedback}
    API ->> DB: save, edited_by_lecturer = true
    Note over S,L: The student can no longer re-run the AI on a lecturer's grade
```

---

## 7. Sequence diagram: lecture summary from a recording

```mermaid
sequenceDiagram
    autonumber
    actor L as Lecturer
    participant FE as React
    participant API as Django API
    participant T as Background thread
    participant G as Gemini API
    participant DB as Database

    L ->> FE: Lecture → "Upload recording" (.m4a/.mp3)
    FE ->> API: POST /api/lectures/{id}/summary/ (audio file)
    API ->> DB: LectureSummary(status = processing)
    API ->> T: start thread(file)
    API -->> FE: 202 Accepted
    T ->> G: upload audio (resumable)
    T ->> G: wait until file is ACTIVE
    T ->> G: generateContent("summarize this Hebrew lecture in English")
    G -->> T: Markdown summary
    T ->> DB: LectureSummary(ready, ai_summary)
    T ->> G: delete uploaded file

    loop every 5 s while processing
        FE ->> API: GET /api/lectures/{id}/
        API -->> FE: summary status
    end
    FE -->> L: summary shown (students see it too)
```

---

## 8. Sequence diagram: live poll

```mermaid
sequenceDiagram
    autonumber
    actor L as Lecturer
    participant API as Django API
    participant SP as Student browser
    actor S as Student

    L ->> API: POST /api/polls/ {course, question, options}
    loop every 4 s (any page)
        SP ->> API: GET /api/polls/
    end
    SP -->> S: banner "New poll in I2SE" → Open
    S ->> API: POST /api/polls/{id}/respond/ {option}
    API -->> SP: recorded (choice shown in green)
    loop every 3 s (polls tab)
        L ->> API: GET /api/polls/?course_id=…
    end
    Note over L: results update live
    L ->> API: PATCH /api/polls/{id}/ {is_active: false}
    Note over SP: poll closed → students see results
```
