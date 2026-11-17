# Technical Tools Report & Evaluation

## 1. Executive Summary
This report evaluates the primary technical tools and frameworks selected for the **Smart Classroom** project in accordance with item 3 of Exercise 2 ("Perform a technical-related tools report - make sure to test in real life with any suggested tool").

---

## 2. Tools Evaluation & Comparison Matrix

| Category | Evaluated Tool | Alternative Considered | Real-Life Testing Result & Verdict |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | **Django 6 + DRF** | FastAPI / Flask / Express | **Selected.** Built-in ORM with relational integrity, migration engine, robust admin panel, and `djangorestframework-simplejwt` provides rock-solid RBAC and token rotation out of the box. |
| **Frontend Framework** | **React 19 + Vite** | Create React App / Next.js / Vue | **Selected.** Vite delivers instantaneous HMR (< 800ms startup), modern ES module bundling, and zero configuration lag compared to legacy `create-react-app`. |
| **UI Component Library** | **MUI (Material UI v6)** | Tailwind CSS / Bootstrap | **Selected.** Pre-built accessible components (`Tabs`, `Dialog`, `Table`, `LinearProgress`) allowed rapid construction of a clean, responsive mobile/desktop dashboard adhering to the KISS principle. |
| **Acoustic Transmission** | **Web Audio API** | Ultrasonic native apps / Bluetooth Beacon / QR codes | **Selected.** Pure browser-native zero-install solution. Runs on any modern smartphone/laptop browser using `AudioContext`, `OscillatorNode`, and `AnalyserNode` without requiring app store installation or Bluetooth pairing. |
| **Authentication** | **SimpleJWT** | Session Cookies / OAuth2 | **Selected.** Stateless JWT Bearer tokens enable seamless API consumption, secure mobile browser access, and clean token refresh cycles. |
| **AI / ML Service** | **Dual-Engine (API + Heuristic NLP)** | Heavy local models (LLaMA 70B) | **Selected.** Combines external LLM API capabilities (when keys are configured) with an intelligent zero-dependency architectural code analyzer for resilient offline class demonstrations. |

---

## 3. Real-Life Testing Experience & Lessons Learned
1. **Web Audio Autoplay Policies:**
   - *Issue:* Modern browsers restrict `AudioContext` from playing sounds until a user gesture (click/tap) occurs.
   - *Solution:* Ensured all audio generation and microphone capture operations are triggered via explicit user button interactions ("Play Sound Broadcast", "Start Listening").
2. **Microphone FFT Sensitivity:**
   - *Issue:* High ambient room noise could introduce harmonic spikes.
   - *Solution:* Implemented dual frequency thresholds (amplitude threshold `energy > 140` and frequency tolerance `TOLERANCE = 45Hz`), plus multi-frame debounce (requiring stable tone detection across 3 consecutive frames before accepting a token character).
3. **Anonymous Comparisons:**
   - *Issue:* Ensuring zero leakage of student identifiers in network responses.
   - *Solution:* Created `AnonymousSubmissionSerializer` which omits the `student` Foreign Key and `student_name` completely, replacing names with sanitized sequential peer IDs.
