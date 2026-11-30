# Coursera Course Registration

A browser-only demonstration of the Student Course Registration System. Students create an account, browse the catalog, register for courses, and manage their timetable. Administrators maintain courses, seat limits, rosters, and student records.

## Run locally

1. Extract the ZIP and open `coursera-registrar/index.html` in a modern browser.
2. Choose **Student demo** or **Admin demo** for one-click access, or sign in with the credentials below.
3. If your browser restricts local-file storage or Web Crypto, open a terminal inside `coursera-registrar`, run `python3 -m http.server 8080 --bind 127.0.0.1`, and visit `http://127.0.0.1:8080`. The command serves static files.

| Role | Username | Email | Initial password |
| --- | --- | --- | --- |
| Student with enrollments | `maya` | `maya.chen@campus.example` | `Campus26!` |
| Administrator | `admin` | `avery.brooks@campus.example` | `Campus26!` |
| Student without enrollments | `jordan` | `jordan.lee@campus.example` | `Campus26!` |

New students sign in with their email address. The seeded accounts also accept the demo username. Sign-up, profile changes, password resets, enrollments, and admin changes persist in LocalStorage. SessionStorage holds the signed-in account for the tab. Use a fresh browser profile or clear the demo’s site data to replay the initial examples. Demo buttons let you preview active seeded accounts directly.

## Screens and permissions

| Screen | Actors and actions |
| --- | --- |
| Sign in, create account, and reset password | Guests sign in. Sign-up creates a student account. Recovery accepts the registered email of an active student. |
| Overview | Students see their enrollments, credits, and meetings. Administrators see courses, enrollment totals, and seat availability. |
| Course catalog | Students search courses by name, code, or instructor, filter by department and open seats, and register from course details. |
| My courses and Weekly schedule | Students review their own enrollments, confirm a drop, and see their meetings in a week grid or list. |
| My profile | Students update their own name and contact details. |
| Manage courses | Administrators add, edit, or delete courses, set capacity, and view course rosters. |
| Student records | Administrators view and edit student records, record completed course codes, and deactivate accounts. |

## Functional requirements checklist

Use the initial data for the named examples. Where a step creates or changes a course, start with a fresh browser profile to repeat the exercise.

| ID | Requirement and actor | How to demonstrate it |
| --- | --- | --- |
| FR1 | Create an account · student | Choose **Create an account** on sign-in and enter a name, student ID, email, and password. Try an existing email or ID to see validation. A successful submission returns to sign-in. |
| FR2 | Log in · student, admin | Try an incorrect password, then sign in using one of the demo email addresses. The home page and navigation depend on the role. |
| FR3 | Log out · student, admin | Choose **Sign out**, cancel once, then confirm to end the session and return to sign-in. |
| FR4 | Reset password · student | On sign-in, choose **Forgot password?** and enter Maya's registered email. Open the simulated inbox link and save a new password. Try the old password or reuse the link to see rejection. |
| FR5 | View available courses · student | Open **Course catalog** and turn on **Available courses only**. The list shows code, name, instructor, and seats left. The initial **CS 240** offering is full and disappears with the filter on. |
| FR6 | Search for a course · student | Search for `Data Structures`, `CS201`, or `Leila Morgan`. Enter an unmatched keyword to see the empty state. |
| FR7 | View course details · student | Open **View details** on a course. Check the description, instructor, credits, room, capacity, seats left, meeting times, prerequisites, and **Register** button. |
| FR8 | Register for a course · student | As Maya, open **EC 101** and select **Register**. The course appears in My courses and the weekly timetable. Its open seats decrease by one. |
| FR9 | Drop a course · student | In **My courses**, select **Drop course**. Cancel to keep it. Reopen the confirmation and confirm to remove the course and return the seat. If a browser write fails, the original enrollment stays and the dialog shows the error. |
| FR10 | View registered courses · student | Open **My courses**. Use Jordan or a newly created account to see the empty state. |
| FR11 | View weekly schedule · student | Open **Weekly schedule** and switch between **Week** and **List**. Jordan has an empty timetable. |
| FR12 | Edit profile · student | In **My profile**, try an invalid name, email, or phone. Save valid changes and reload to verify persistence. |
| FR13 | Add a course · admin | Open **Manage courses**, choose **Add course**, and fill in the fields and weekly meetings. Try a duplicate code before saving a new one. |
| FR14 | Update a course · admin | Use **Edit** on the new course. Change the instructor, time, or prerequisites and verify the result as a student. |
| FR15 | Delete a course · admin | Use **Delete** on a course. A populated course shows how many enrollments will be removed. Cancel to keep it, then confirm if you want to demonstrate removal from the catalog and student schedules. |
| FR16 | Change course capacity · admin | Open **Capacity** for **CS 201**. Try `2` when three students are enrolled, then save `40`. The table shows 37 open seats. |
| FR17 | View and manage student records · admin | Open **Student records**, then **View / edit** a student. Change their contact details or completed course codes and save. Deactivate a disposable demo account to see its inactive status and sign-in rejection. |
| FR18 | View students enrolled in each course · admin | Use **Students** for **IS 310** to see the roster and capacity. Open **DS 320** for the initial empty roster. |
| FR19 | Verify an open seat · system | As Maya, leave **Available courses only** unchecked and try registering for **CS 240**. The course is full. |
| FR20 | Prevent schedule conflicts · system | As Maya, try **MA 310**. The message names **IS 310** as the overlapping course. Meetings that touch only at an end time are allowed. |
| FR21 | Check prerequisites · system | As Maya, try **DS 320**. The message lists **DS 101** as missing. Completed courses come from the student record. |
| FR22 | Prevent duplicate registration · system | As Maya, try to register for **CS 201** again. The duplicate is rejected and seats stay unchanged. |

## Non-functional requirements and implementation decisions

| ID | Implementation and verification |
| --- | --- |
| NFR1 | The requirements call this password encryption. The demo protects stored credentials with one-way PBKDF2-SHA-256 hashing, 600,000 iterations, and a per-account random salt. The browser upgrades existing plaintext demo records when it can save the upgraded data. Client-side routes, credentials, and permissions are demonstration logic. |
| NFR2 | HTML, CSS, JavaScript, font, and campus image load locally with no external dependencies. Cold page loads were checked against the three-second target in desktop and mobile Chromium test fixtures. Results depend on the device and serving conditions. |
| NFR3 | Responsive layouts support desktop and mobile. The sidebar becomes a drawer, course and student actions wrap, and the weekly schedule starts in list view on narrow screens. Chromium checks cover navigation, registration, and the timetable at mobile width. |

- The latest requirements list contains 22 functional requirements and supersedes the demo's earlier role assumptions. Password recovery and profile editing are student actions. Both roles can sign in and out. The confirmation step for sign-out comes from the earlier activity diagram.
- The browser displays the password reset link in a demo inbox. A ticket expires after 15 minutes and can be used once.
- The drop eligibility check requires a current enrollment. The written drop use case specifies confirmation, cancellation, and save failure. The initial demo's invented lock was removed.
- The demo uses weekday meetings and allows any valid start and end times on those days. Course credits can be 1–30 and seat limits 1–500. A seat limit cannot go below the registered count. Prior-term prerequisite codes can be entered even when the courses do not run this term.
- Course deletion clears its active enrollments after confirmation. Deactivation ends the student's access and keeps existing enrollments on rosters. A completed-course code represents academic history.
- The pasted specification has a use-case heading and descriptions. The original class diagram and standalone official project brief were unavailable.

## Source layout

```text
coursera-registrar/
├── index.html
├── README.md
├── css/styles.css
├── js/
│   ├── data.js
│   ├── domain.js
│   ├── admin.js
│   └── app.js
└── assets/
    ├── campus.webp
    ├── coursera-mark.svg
    ├── plus-jakarta.woff2
    └── OFL-Plus-Jakarta-Sans.txt
```

The logo is an original mark for the classroom project. The campus photograph was generated for this demo. The bundled font's license is included.

## JavaScript walkthrough

| Function | What it does |
| --- | --- |
| `loadData()`, `saveData()`, `requireSave()` | Read browser data, work on a detached copy, and commit one state change. If a write fails, the previous enrollment, course, or student data is kept. |
| `withDataLock()` | Serializes browser updates with Web Locks where supported. Each guarded action re-reads current storage before validation. |
| `protectPassword()`, `passwordHash()`, `upgradeCredentials()` | Derive salted password hashes with Web Crypto, verify credentials, and migrate older demo data. |
| `render()`, `handleSubmit()` | Resolve the hash route, enforce the demo role for views and form actions, and render feedback. |
| `searchCourses()`, `filterView()` | Filter the live catalog by keyword, department, and open seats. |
| `verifyRegistration()`, `registerCourse()`, `dropCourse()` | Check duplicate, capacity, overlap, and prerequisite rules, then update the enrollment list. |
| `coursesFor()`, `sessionsFor()`, `enrollmentsFor()` | Build the list, timetable, roster, and available-seat count from the same enrollments. |
| `saveCourse()`, `deleteCourse()`, `updateCapacity()` | Validate registrar course changes and update the catalog and linked enrollments. |
| `saveStudentRecord()`, `deactivateStudent()` | Update student details, record completed courses, and revoke a demo student's access. |
| `requestReset()`, `resetTicket()`, `updatePassword()` | Create and validate the browser's student reset ticket, then save the new protected credential. |
