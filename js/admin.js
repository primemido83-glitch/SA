'use strict';

function editField(name, label, value = '', attributes = '', type = 'text') {
  return `<div class="field"><label for="edit-${name}">${label}</label>
    <input id="edit-${name}" name="${name}" type="${type}" value="${safe(value)}" ${attributes}></div>`;
}

function editTime(minutes) {
  if (minutes === undefined) return '';
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function meetingFields([day, start, end] = [0]) {
  return `<div class="meeting-field">
    <label><span>Day</span><select name="day">${DAYS.map((label, index) =>
      `<option value="${index}" ${index === day ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <label><span>Starts</span><input name="start" type="time" value="${editTime(start)}" required></label>
    <label><span>Ends</span><input name="end" type="time" value="${editTime(end)}" required></label>
    <button type="button" class="icon-button remove-meeting" data-action="remove-meeting" aria-label="Remove meeting">${icon('close')}</button>
  </div>`;
}

function updateMeetingButtons() {
  const rows = dialog.querySelectorAll('.meeting-field');
  for (const row of rows) row.querySelector('.remove-meeting').disabled = rows.length === 1;
}

function editCourseDialog(course, trigger) {
  const values = course ?? { meetings: [[0]], prerequisites: [] };
  openDialog(course ? 'Edit course' : 'Add course', course ? `${course.code} · ${course.title}` : 'Enter the course information and its weekly meeting times.',
    `<form id="course-form" data-id="${course?.id ?? ''}" novalidate>
      <div class="form-grid">
        ${editField('code', 'Course code', values.code, 'maxlength="16" placeholder="CS 101" required autofocus')}
        ${editField('title', 'Course name', values.title, 'maxlength="120" required')}
        ${editField('department', 'Department', values.department, 'maxlength="70" required')}
        ${editField('instructor', 'Instructor', values.instructor, 'maxlength="80" required')}
        ${editField('credits', 'Credits', values.credits, 'min="1" max="30" step="1" required', 'number')}
        ${editField('capacity', 'Capacity', values.capacity, 'min="1" max="500" step="1" required', 'number')}
      </div>
      ${editField('room', 'Room', values.room, 'maxlength="80" required')}
      <div class="field"><label for="edit-description">Description</label>
        <textarea id="edit-description" name="description" rows="3" maxlength="600" required>${safe(values.description)}</textarea></div>
      ${editField('prerequisites', 'Prerequisite course codes', values.prerequisites.join(', '), 'maxlength="250" placeholder="CS 101, MA 101"')}
      <fieldset class="meeting-group"><legend>Weekly meetings</legend>
        <div id="meeting-fields">${values.meetings.map(meetingFields).join('')}</div>
        <button type="button" class="button secondary small" data-action="add-meeting">Add meeting</button>
      </fieldset>
      ${formError()}<div class="dialog-actions">${cancelButton(false)}<button class="button primary" type="submit">Save course</button></div>
    </form>`, trigger);
  updateMeetingButtons();
}

function readMeetings(form) {
  const minutes = value => {
    if (!/^\d{2}:\d{2}$/.test(value)) return NaN;
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
  };
  const meetings = [];
  for (const row of form.querySelectorAll('.meeting-field')) {
    const day = Number(row.querySelector('[name="day"]').value);
    const start = minutes(row.querySelector('[name="start"]').value);
    const end = minutes(row.querySelector('[name="end"]').value);
    if (!Number.isInteger(day) || day < 0 || day >= DAYS.length || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      throw new PortalError('Enter a start and end time for every meeting. The end time must be later.');
    }
    const slot = [day, start, end];
    if (meetingsOverlap([slot], meetings)) throw new PortalError('Meeting times for this course must not overlap.');
    meetings.push(slot);
  }
  if (!meetings.length) throw new PortalError('Add at least one weekly meeting.');
  return meetings.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function saveCourse(form, data) {
  const existing = data.courses.find(course => course.id === form.dataset.id);
  if (form.dataset.id && !existing) throw new PortalError('This course is no longer available.');

  const code = normalizeCode(formText(form, 'code'));
  if (!code || courseCodes(code).length !== 1 || code.includes(',')) throw new PortalError('Enter one course code, such as CS 101.');
  if (data.courses.some(item => item.id !== existing?.id && item.code === code)) {
    throw new PortalError('A course with that code already exists.');
  }
  const title = formText(form, 'title');
  const department = formText(form, 'department');
  const instructor = formText(form, 'instructor');
  const room = formText(form, 'room');
  const description = formText(form, 'description');
  if (!title || !department || !instructor || !room || !description) {
    throw new PortalError('Enter a name, department, instructor, room, and description.');
  }

  const credits = form.elements.credits.valueAsNumber;
  if (!Number.isInteger(credits) || credits < 1 || credits > 30) throw new PortalError('Enter a whole number from 1 to 30 for credits.');
  const capacity = form.elements.capacity.valueAsNumber;
  const minimum = Math.max(1, existing ? enrollmentsFor(data, existing.id).length : 0);
  if (!Number.isInteger(capacity) || capacity < minimum || capacity > 500) {
    throw new PortalError(`Enter a capacity from ${minimum} to 500. Capacity must cover current enrollments.`);
  }

  const prerequisites = courseCodes(formText(form, 'prerequisites'));
  if (prerequisites.includes(code) || (existing && prerequisites.includes(existing.code))) {
    throw new PortalError('A course cannot be its own prerequisite.');
  }
  const meetings = readMeetings(form);
  const values = { code, title, department, instructor, room, description, credits, capacity, prerequisites, meetings };
  if (existing) {
    const oldCode = existing.code;
    Object.assign(existing, values);
    if (code !== oldCode) {
      for (const course of data.courses) {
        course.prerequisites = [...new Set(course.prerequisites.map(item => item === oldCode ? code : item))];
      }
      for (const student of data.users) {
        student.completedCourses = [...new Set(student.completedCourses.map(item => item === oldCode ? code : item))];
      }
    }
  } else {
    const departmentStyle = data.courses.find(course => course.department.toLowerCase() === department.toLowerCase());
    data.courses.push({ id: randomHex(), icon: departmentStyle?.icon ?? 'book', color: departmentStyle?.color ?? 'green', ...values });
  }
  requireSave(data);
  closeDialog(false);
  render();
  app.querySelector('#main-content').focus();
  showNotice(`${code} was ${existing ? 'updated' : 'added'}.`);
}

function deleteCourseDialog(data, course, trigger) {
  const count = enrollmentsFor(data, course.id).length;
  const statement = count ? `${count} enrolled ${count === 1 ? 'student will' : 'students will'} lose this course from their enrollments and schedules.` : 'This course will be removed from the catalog.';
  openDialog('Delete this course?', `${course.code} · ${course.title}`,
    `<form id="delete-course-form" data-id="${course.id}" data-enrolled="${count}">
      <p class="dialog-instruction">${statement}</p>${formError()}
      <div class="dialog-actions">${cancelButton()}<button type="submit" class="button danger">Delete course</button></div>
    </form>`, trigger, 'alert');
}

function deleteCourse(form, data) {
  const course = data.courses.find(item => item.id === form.dataset.id);
  if (!course) throw new PortalError('This course is no longer available.');
  if (enrollmentsFor(data, course.id).length !== Number(form.dataset.enrolled)) {
    throw new PortalError('The enrollment count changed. Reopen this dialog to review the current count.');
  }
  data.courses = data.courses.filter(item => item.id !== course.id);
  data.enrollments = data.enrollments.filter(item => item.courseId !== course.id);
  requireSave(data);
  closeDialog(false);
  renderFilteredView();
  app.querySelector('#main-content').focus();
  showNotice(`${course.code} was deleted.`);
}

function studentRecords(data) {
  const students = data.users.filter(user => user.role === 'student').sort((a, b) => a.name.localeCompare(b.name));
  return `${pageHeading('Student records', 'View and update student information and account status.')}
    <section class="panel student-records">
      ${panelHeading('Students', `${students.length} ${students.length === 1 ? 'record' : 'records'}`)}
      ${students.length ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Student records">
        <table role="table"><thead><tr><th scope="col">Student</th><th scope="col">Student ID</th><th scope="col">Status</th>
          <th scope="col" class="align-right">Actions</th></tr></thead>
          <tbody>${students.map(student => `<tr>
            <td><div class="course-identity"><span class="avatar">${safe(initials(student.name))}</span><div><strong>${safe(student.name)}</strong><small>${safe(student.email)}</small></div></div></td>
            <td data-label="Student ID">${safe(student.campusId)}</td>
            <td data-label="Status">${activeStudent(student) ? badge('Active') : badge('Inactive', 'neutral')}</td>
            <td class="align-right"><div class="row-actions">
              <button type="button" class="button secondary small" data-action="edit-student" data-id="${student.id}" aria-label="View or edit ${safe(student.name)}">View / edit</button>
              ${activeStudent(student) ? `<button type="button" class="button secondary small" data-action="deactivate-student" data-id="${student.id}" aria-label="Deactivate ${safe(student.name)}">Deactivate</button>` : ''}
            </div></td>
          </tr>`).join('')}</tbody>
        </table></div>` : emptyState('users', 'No student records', 'Student accounts will appear here once created.')}
    </section>`;
}

function editStudentDialog(student, trigger) {
  openDialog('Student record', `${student.campusId} · ${activeStudent(student) ? 'Active' : 'Inactive'}`,
    `<form id="student-record-form" data-id="${student.id}" novalidate>
      ${editField('name', 'Full name', student.name, 'maxlength="80" required autofocus')}
      ${editField('campus-id', 'Student ID', student.campusId, 'maxlength="24" required')}
      ${editField('email', 'Email address', student.email, 'maxlength="120" required', 'email')}
      ${editField('phone', 'Phone (optional)', student.phone, 'maxlength="25"', 'tel')}
      ${editField('affiliation', 'Program (optional)', student.affiliation, 'maxlength="80"')}
      ${editField('completed-courses', 'Completed course codes', student.completedCourses.join(', '), 'maxlength="250" placeholder="CS 101, MA 101"')}
      ${formError()}<div class="dialog-actions">${cancelButton(false)}<button class="button primary" type="submit">Save record</button></div>
    </form>`, trigger);
}

function saveStudentRecord(form, data) {
  const student = data.users.find(user => user.id === form.dataset.id && user.role === 'student');
  if (!student) throw new PortalError('This student record could not be found.');
  const fields = contactFields(form, data, student.id, true);
  const campusId = studentIdentity(form, data, student.id);
  const affiliation = formText(form, 'affiliation');
  const completedCourses = courseCodes(formText(form, 'completed-courses'));
  Object.assign(student, { ...fields, campusId, affiliation, completedCourses });
  requireSave(data);
  closeDialog(false);
  render();
  app.querySelector('#main-content').focus();
  showNotice('Student record updated.');
}

function deactivateStudentDialog(student, trigger) {
  openDialog('Deactivate this student?', `${student.name} · ${student.campusId}`,
    `<form id="deactivate-student-form" data-id="${student.id}">
      <p class="dialog-instruction">The student will lose sign-in access. Existing enrollments stay on the roster.</p>
      ${formError()}<div class="dialog-actions">${cancelButton()}<button type="submit" class="button danger">Deactivate</button></div>
    </form>`, trigger, 'alert');
}

function deactivateStudent(form, data) {
  const student = data.users.find(user => user.id === form.dataset.id && activeStudent(user));
  if (!student) throw new PortalError('This student is no longer active.');
  student.active = false;
  if (data.reset?.userId === student.id) data.reset = null;
  requireSave(data);
  closeDialog(false);
  render();
  app.querySelector('#main-content').focus();
  showNotice('Student account deactivated.');
}
