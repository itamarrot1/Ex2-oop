# System Architecture, Class Diagrams & Sequence Diagrams

## 1. High-Level Architecture Overview

The system is organized into decoupled layers:
- **Presentation Layer (React SPA):** Client routing, Material UI dashboard, Web Audio Transmitter/Receiver engine (`soundAuth.js`).
- **Service & Security Layer (Django REST Framework):** JWT token verification, permission policies (`IsLecturer`, `IsStudent`), serialization.
- **Business Logic Layer:** LLM evaluation engine (`llm_service.py`), acoustic token generation, attendance session manager.
- **Persistence Layer (SQLite):** Normalized relational schema enforcing referential integrity.

---

## 2. Low-Level Class Diagram

```mermaid
classDiagram
    class User {
        +int id
        +string username
        +string email
        +string password_hash
        +string role
        +check_password(raw_password) bool
    }

    class Course {
        +int id
        +string name
        +string code
        +int lecturer_id
        +datetime created_at
    }

    class StudentCourse {
        +int id
        +int student_id
        +int course_id
        +datetime enrolled_at
    }

    class AttendanceSession {
        +int id
        +int course_id
        +string sound_token
        +bool is_active
        +datetime expires_at
    }

    class Attendance {
        +int id
        +int course_id
        +int student_id
        +date date
        +string status
        +string signed_via
        +datetime created_at
    }

    class Assignment {
        +int id
        +int course_id
        +string title
        +string prompt_text
        +datetime due_date
    }

    class Submission {
        +int id
        +int assignment_id
        +int student_id
        +string code_content
        +string llm_feedback
        +float score
        +datetime submitted_at
    }

    class Poll {
        +int id
        +int course_id
        +string question
        +list options
        +bool is_active
    }

    class PollResponse {
        +int id
        +int poll_id
        +int student_id
        +int selected_option
    }

    class LectureSummary {
        +int id
        +int course_id
        +date date
        +string ai_summary
    }

    class Comment {
        +int id
        +int course_id
        +int student_id
        +string text
        +bool is_anonymous
    }

    User "1" --> "0..*" Course : teaches (Lecturer)
    User "1" --> "0..*" StudentCourse : enrolls (Student)
    Course "1" --> "0..*" StudentCourse : has
    Course "1" --> "0..*" AttendanceSession : hosts
    Course "1" --> "0..*" Attendance : records
    User "1" --> "0..*" Attendance : attends
    Course "1" --> "0..*" Assignment : contains
    Assignment "1" --> "0..*" Submission : receives
    User "1" --> "0..*" Submission : submits
    Course "1" --> "0..*" Poll : conducts
    Poll "1" --> "0..*" PollResponse : collects
    User "1" --> "0..*" PollResponse : votes
    Course "1" --> "0..*" LectureSummary : summarizes
    Course "1" --> "0..*" Comment : receives
    User "1" --> "0..*" Comment : writes
```

---

## 3. Sequence Diagram 1: Acoustic Sound Attendance Flow

```mermaid
sequenceDiagram
    autonumber
    actor Lecturer as 👨‍🏫 Lecturer
    participant L_Client as 💻 Lecturer Device (React)
    participant Server as ⚙️ Django API Server
    participant DB as 🗄️ Database
    participant S_Client as 📱 Student Device (React)
    actor Student as 🧑‍🎓 Student

    Lecturer ->> L_Client: Click "Generate Acoustic Token"
    L_Client ->> Server: POST /api/attendance/start-session/ (course_id)
    Server ->> DB: Create AttendanceSession (sound_token='ACF5C8', expires=now+15m)
    Server -->> L_Client: Returns session details & token 'ACF5C8'
    L_Client -->> Lecturer: Displays active token & visualizer

    Student ->> S_Client: Click "Start Listening for Sound"
    S_Client ->> S_Client: Acquire mic stream & start Web Audio FFT Analyser

    Lecturer ->> L_Client: Click "Play Sound Broadcast"
    L_Client ->> L_Client: Web Audio synthesizes tones (1400Hz ➔ 1600-3100Hz ➔ 3300Hz)
    L_Client -->> S_Client: 🔊 Acoustic Sound Waves transmitted via air

    S_Client ->> S_Client: FFT detects peak frequencies, decodes 'ACF5C8'
    S_Client ->> S_Client: Play confirmation chime 🎵
    S_Client ->> Server: POST /api/attendance/sign-sound/ { token: 'ACF5C8' }
    Server ->> DB: Check session validity & student course enrollment
    Server ->> DB: Create/Update Attendance record (status='present', signed_via='sound')
    Server -->> S_Client: 201 Created: "Attendance signed successfully"
    S_Client -->> Student: Display "Signed in successfully!"
```

---

## 4. Sequence Diagram 2: Homework Submission with AI Deep Review & Anonymous Comparison

```mermaid
sequenceDiagram
    autonumber
    actor Student as 🧑‍🎓 Student
    participant React as 💻 React Client
    participant Django as ⚙️ Django API
    participant AI as 🤖 LLM Service Engine
    participant DB as 🗄️ Database

    Student ->> React: Paste code & click "Submit & Get AI Review"
    React ->> Django: POST /api/submissions/ { assignment_id, code_content }
    Django ->> Django: Validate student enrollment in course
    Django ->> AI: evaluate_code_submission(assignment_title, prompt, code)
    AI ->> AI: Analyze syntax, OOP principles, docstrings, error handling
    AI -->> Django: Returns score (e.g. 89/100) and structured Markdown review
    Django ->> DB: Save Submission (score=89.0, llm_feedback=...)
    Django -->> React: Return saved submission with feedback
    React -->> Student: Display Score, Strengths, Suggestions & Analysis

    Student ->> React: Click "Anonymous Class Comparison"
    React ->> Django: GET /api/submissions/compare/<assignment_id>/
    Django ->> DB: Query all submissions for assignment
    Django ->> Django: Sanitize data (strip names, assign Student #1, #2...)
    Django ->> Django: Calculate stats (average, highest, lowest)
    Django -->> React: Return statistics and anonymized submissions list
    React -->> Student: Display class comparison table without names
```
