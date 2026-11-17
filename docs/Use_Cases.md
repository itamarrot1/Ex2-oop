# Use Cases & Client Stories

## 1. Actor Personas
- **Dr. Sarah Cohen (Lecturer):** Teaches "Introduction to Software Engineering". Wants fast, friction-free attendance taking without calling 60 names, instant polling during lectures, and AI assistance to provide fast feedback on student homework.
- **Itamar Levi (Student):** Enrolled in the course. Wants to sign in effortlessly by holding his phone in class, submit code assignments from his laptop or mobile, and see how his score compares with the class average without feeling exposed.

---

## 2. Client Stories (Agile User Stories)

### Story 1: Contactless Sound Attendance
> **As a** Lecturer,  
> **I want to** start an acoustic broadcast from my laptop speakers,  
> **So that** all students in the lecture hall get their attendance registered automatically without passing paper or calling roll.

- **Acceptance Criteria:**
  - Lecturer clicks "Generate Acoustic Token", then "Play Sound Broadcast".
  - Student device microphone hears the frequency tones, decodes the code, and records status as "Present" with `signed_via: sound`.
  - Confirmation chime sounds on the student device.

### Story 2: Offline Attendance Spreadsheet
> **As a** Lecturer,  
> **I want to** export the attendance sheet to a CSV file,  
> **So that** I can keep records, share them with the department secretary, or import into university systems.

- **Acceptance Criteria:**
  - One-click download button produces `attendance_<COURSE_CODE>.csv` containing student names, dates, statuses, and verification methods.

### Story 3: Submitting Homework with Instant AI Feedback
> **As a** Student,  
> **I want to** paste my code solution into the assignment portal and receive instant constructive critique,  
> **So that** I know where my code satisfies OOP principles and where I need to refactor before class discussion.

- **Acceptance Criteria:**
  - Submission triggers immediate AI analysis.
  - Returns rubric score, strengths, and improvement suggestions within seconds.

### Story 4: Anonymous Peer Comparison
> **As a** Student,  
> **I want to** see the grade distribution and peer solutions for an assignment anonymously,  
> **So that** I can benchmark my understanding against the class without privacy concerns.

- **Acceptance Criteria:**
  - Student names are completely excluded (represented as "Student #1", "Student #2", etc.).
  - Class statistics (Average, High, Low) are visible only after submitting.

### Story 5: On-the-spot Comprehension Poll
> **As a** Lecturer,  
> **I want to** launch a quick multiple-choice poll regarding a design pattern we just discussed,  
> **So that** I can gauge whether the students understood the material before moving to the next topic.

- **Acceptance Criteria:**
  - Poll appears instantly in the student view.
  - Each student can vote once, and percentage bars display real-time results.

### Story 6: AI Class Summary from Video Transcript
> **As a** Lecturer,  
> **I want to** generate a lecture summary from the Zoom/Meet transcript,  
> **So that** students who missed class or want to review can study key takeaways.

- **Acceptance Criteria:**
  - Pasting transcript generates an organized summary with key concepts and self-test review questions.
