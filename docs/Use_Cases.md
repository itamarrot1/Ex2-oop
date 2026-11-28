# Use Cases & Client Stories

## 1. Actors

- **Dr. Sarah Cohen (Lecturer):** teaches *Introduction to Software Engineering*. Wants attendance without calling 60 names, a quick way to check understanding in class, and help giving fast, fair feedback on homework.
- **Itamar Levi (Student):** enrolled in the course, mostly uses his phone. Wants to check in effortlessly, submit homework from anywhere, get feedback quickly, and see how he's doing without being exposed to classmates.
- **Gemini (external system):** Google's AI service, used for homework reviews and lecture summaries.

```mermaid
flowchart LR
    L(["👩‍🏫 Lecturer"])
    S(["🧑‍🎓 Student"])
    G(["🤖 Gemini"])

    subgraph Smart Classroom
        UC1["UC-1 Create a lecture"]
        UC2["UC-2 Run sound check-in"]
        UC3["UC-3 Check in by sound"]
        UC4["UC-4 Review attendance & export"]
        UC5["UC-5 Run a live poll"]
        UC6["UC-6 Vote in a poll"]
        UC7["UC-7 Discuss in class"]
        UC8["UC-8 Get a lecture summary"]
        UC9["UC-9 Publish an assignment"]
        UC10["UC-10 Submit & get AI review"]
        UC11["UC-11 Edit a grade"]
        UC12["UC-12 Compare with class"]
    end

    L --- UC1 & UC2 & UC4 & UC5 & UC8 & UC9 & UC11
    L --- UC7
    S --- UC3 & UC6 & UC7 & UC10 & UC12
    UC8 --- G
    UC10 --- G
```

## 2. Use case summary

| ID | Use case | Actor | Feature |
|---|---|---|---|
| UC-1 | Create a lecture | Lecturer | Attendance |
| UC-2 | Run a sound check-in | Lecturer | Attendance |
| UC-3 | Check in by sound | Student | Attendance |
| UC-4 | Review attendance and export it | Lecturer | Attendance |
| UC-5 | Run a live poll | Lecturer | Polls |
| UC-6 | Vote in a poll | Student | Polls |
| UC-7 | Discuss in class | Student, Lecturer | Discussion |
| UC-8 | Get a lecture summary from a recording | Lecturer (+ Gemini) | Summaries |
| UC-9 | Publish an assignment | Lecturer | Homework |
| UC-10 | Submit homework and get an AI review | Student (+ Gemini) | Homework |
| UC-11 | Edit a student's grade | Lecturer | Homework |
| UC-12 | Compare with the class anonymously | Student | Homework |

---

## 3. Detailed use cases

### UC-1 + UC-2: Create a lecture and run a sound check-in
> **As a** lecturer, **I want to** open today's lecture and play a short sound, **so that** everyone in the room is checked in without a roll call.

- **Precondition:** signed in as the course lecturer.
- **Main flow:**
  1. Course → *Attendance* → **New lecture**. Number (next one suggested), date (today) and optional topic → **Create lecture**.
  2. The lecture page opens → **Start check-in**. A 6-character code appears, valid for 15 minutes.
  3. **Play sound**. The laptop plays about 2 seconds of tones.
  4. Students appear as *Present* in the list within a few seconds, without reloading.
- **Alternative flows:**
  - A student can't use the microphone → they type the code (UC-3), or the lecturer sets their status in the list.
  - Someone missed the sound → **Play sound** again, or **New code**.
- **Postcondition:** every enrolled student has a status for this lecture; anyone not checked in is *Absent*.

### UC-3: Check in by sound
> **As a** student, **I want to** check in by holding my phone up, **so that** it takes seconds and needs no typing.

- **Precondition:** enrolled; the lecturer has an active check-in; the phone uses the HTTPS address.
- **Main flow:**
  1. Course → *Attendance* → **Listen**, and allow the microphone.
  2. The lecturer plays the sound. The phone decodes the code, plays a chime and shows *Checked in to lecture N*.
- **Alternative flows:**
  - Code misheard (noise) → message "Didn't catch the code clearly" and the code box opens → type the code.
  - Code expired or wrong → "That code isn't valid".
  - Already checked in → "Already checked in to lecture N".

### UC-4: Review attendance and export it
> **As a** lecturer, **I want to** see who is missing classes over the semester, **so that** I can follow up early.

- **Main flow:** Course → *Attendance* → **Students overview**: per student, the rate, attended/total, late, and missed lecture numbers, lowest first. **Export attendance** downloads a CSV (one row per lecture per student, including absences).
- **Student side:** the dashboard shows the student's rate per course with a status (On track / Keep going / At risk).

### UC-5 + UC-6: Run a live poll and vote
> **As a** lecturer, **I want to** ask a quick question about what we just learned, **so that** I know if the class understood before moving on.

- **Main flow:**
  1. Lecturer: course → *Polls* → **New poll** → question and options → **Start poll**.
  2. Students on any page get a banner *New poll in I2SE* → **Open**.
  3. Students tap an option; their choice turns green ("Your vote was recorded"). They may change it.
  4. The lecturer's results update live.
  5. Lecturer → **Close poll**. Students now see the results.
- **Alternative flow:** the lecturer deletes a poll (with confirmation); its votes are deleted too.

### UC-7: Discuss in class
> **As a** student, **I want to** ask a question during class, anonymously if I prefer, **so that** I don't have to interrupt.

- **Main flow:** course → *Discussion* → write a message (optional **Post anonymously**) → **Post**. Others see it within seconds.
- **Lecturer side:** the dashboard shows *New messages* per course with a preview; opening the discussion marks it as read.

### UC-8: Get a lecture summary from a recording
> **As a** lecturer, **I want to** upload the lecture recording and get a written summary, **so that** students who missed it, or want to review, can study the key points.

- **Main flow:**
  1. Lecture page (or course → *Summaries*) → **Upload recording** (e.g. Zoom's "Audio only" .m4a).
  2. The page shows *Processing…*; the lecturer can leave.
  3. Gemini listens (Hebrew) and writes an English summary by topic. It appears on its own and students can read it.
- **Alternative flows:**
  - AI unavailable → *The summary couldn't be created* with the reason → **Try again**.
  - New recording → **Replace recording** keeps the old version under *earlier versions*.

### UC-9: Publish an assignment
> **As a** lecturer, **I want to** publish an assignment with written instructions or an attached file, **so that** students have everything in one place.

- **Main flow:** **New assignment** → course, title, instructions and/or **Attach files** (PDF/Word), due date → **Publish**. Students see the card with the files and the due date.
- **Alternative flows:** ⋮ → **Edit** (change instructions, due date, add or remove files) or **Delete** (confirmation shows how many submissions will be deleted).

### UC-10: Submit homework and get an AI review
> **As a** student, **I want to** submit my answer and get feedback right away, **so that** I can improve before the deadline.

- **Main flow:**
  1. Assignment card → **Submit** → type the answer and/or **Attach files** → **Submit**.
  2. A few seconds later: *Submitted. Score: 87/100*. The card shows *Submitted · 87/100*.
  3. *Submissions* shows the full feedback: Summary, Strengths, Problems, Suggestions.
- **Alternative flows:**
  - AI busy or unavailable → the submission is saved, marked *review pending*; **Review again** later. No made-up score.
  - Wrong file type or a fake PDF → rejected with a clear message.
  - **Resubmit** → replaces the answer, files and grade.

### UC-11: Edit a student's grade
> **As a** lecturer, **I want to** correct the AI's score or feedback, **so that** the final grade is mine.

- **Main flow:** *Submissions* (or the assignment → **View submissions**) → open the student → **Edit grade** → score and feedback → **Save**. Marked *Edited by you*; the student sees *Graded by your lecturer*.
- **Rule:** the student can no longer re-run the AI on this grade. Resubmitting creates a new answer that is reviewed again.

### UC-12: Compare with the class anonymously
> **As a** student, **I want to** see how my score compares with the class, **so that** I know where I stand without anyone's name being shown.

- **Precondition:** the student has submitted this assignment.
- **Main flow:** **Compare with class** → average, highest, lowest and number of submissions, and a list of scores labeled *Student 1, Student 2…*.
