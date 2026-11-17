# Testing Strategy & Test Plan

## 1. Testing Philosophy
The testing strategy validates functional correctness, role-based boundary enforcement (security), acoustic signal decoding reliability, and cross-platform browser support.

---

## 2. Testing Levels

### 2.1 Backend Unit & Integration Testing
- **Framework:** Python `unittest` / Django Test Runner & API integration suite (`backend/test_api.py`).
- **Target Components:**
  - `User` & `JWT Authentication`: Verifies credential authentication, token refresh, and invalid login rejection.
  - `Course` & `StudentCourse`: Verifies student enrollment constraints and lecturer course ownership.
  - `AttendanceSession` & `Attendance`: Verifies session expiration (15 minutes), single attendance per date constraint, and sound/manual modes.
  - `Assignment` & `Submission`: Verifies automated LLM evaluation pipeline, rubric scoring ranges (65-98), and score calculation.
  - `Access Control Policies`: Verifies that students cannot view other courses or other students' grades, and cannot create assignments.

### 2.2 Security & Access Control Test Matrix

| Test Case ID | Actor | Action Attempted | Expected Outcome |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Student | Query course where student is NOT enrolled | Course is hidden (excluded from queryset) |
| **SEC-02** | Student | Submit assignment for a course they are not in | `403 Forbidden` |
| **SEC-03** | Student | Create or modify an assignment or poll | `403 Forbidden` |
| **SEC-04** | Student | Request peer submission details | Anonymized view only (`AnonymousSubmissionSerializer`) |
| **SEC-05** | Lecturer | Modify course taught by another lecturer | `403 Forbidden` / `404 Not Found` |
| **SEC-06** | Student | Sign attendance with expired or invalid token | `400 Bad Request` ("Invalid or expired session") |

### 2.3 Acoustic Signal Verification
- **Test Methodology:**
  - **Loopback Acoustic Testing:** Synthesizer plays tones into speaker, microphone on the same or adjacent device listens via Web Audio API.
  - **Tone Accuracy:** Verifies frequencies remain within +/- 45 Hz tolerance bins across standard 44.1 kHz and 48 kHz sample rates.
  - **Noise Rejection:** Tests that ambient background speech does not falsely trigger start tone (1400 Hz) due to peak thresholding (`energy > 140`).
  - **Fallback Validation:** Verifies that manual token input and lecturer roster select operate instantaneously when microphone permissions are denied.

### 2.4 Automated Test Run Results
To execute the automated API and integration test suite:
```bash
python backend/test_api.py
```
**Latest Output:**
```
✅ Lecturer login OK!
✅ Attendance session created with sound token: B23C65
✅ Student login OK!
✅ Sign attendance result: {'message': 'Attendance signed successfully', ...}
✅ Submission OK! Score: 89.0
✅ AI Review generated
✅ Anonymous compare OK!
✅ Lecture Summary generation OK!
✅ Attendance CSV export OK!
ALL INTEGRATION TESTS PASSED!
```
