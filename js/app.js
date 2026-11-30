'use strict';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#notice');
const pages = {
  dashboard: { title: 'Overview', icon: 'dashboard' },
  catalog: { title: 'Course catalog', icon: 'library' },
  courses: { title: 'My courses', icon: 'book' },
  schedule: { title: 'Weekly schedule', icon: 'calendar' },
  manage: { title: 'Manage courses', icon: 'settings' },
  students: { title: 'Student records', icon: 'users' },
  profile: { title: 'My profile', icon: 'user' }
};
const rolePages = {
  student: ['dashboard', 'catalog', 'courses', 'schedule', 'profile'],
  admin: ['dashboard', 'manage', 'students']
};

let currentRoute = '';
const preferredSchedule = () => matchMedia('(max-width: 640px)').matches ? 'list' : 'week';
let scheduleMode = preferredSchedule();
let mobileOpen = false;
let dialogTrigger = null;
let messageTimer;

function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function signedInUser(data = loadData()) {
  return data.users.find(user => user.id === getSession() && user.active !== false);
}

function initials(name) {
  const names = name.trim().split(/\s+/);
  return (names[0][0] + (names.length > 1 ? names.at(-1)[0] : '')).toUpperCase();
}

function enrollmentsFor(data, courseId) {
  return data.enrollments.filter(row => row.courseId === courseId);
}

function seatsRemaining(data, course) {
  return Math.max(0, course.capacity - enrollmentsFor(data, course.id).length);
}

function coursesFor(data, user) {
  const ids = new Set(data.enrollments.filter(row => row.userId === user.id).map(row => row.courseId));
  return data.courses.filter(course => ids.has(course.id));
}

function sessionsFor(courses) {
  return courses.flatMap(course => course.meetings.map(([day, start, end]) => ({ course, day, start, end })))
    .sort((a, b) => a.day - b.day || a.start - b.start);
}

function time(minutes) {
  const hour = Math.floor(minutes / 60);
  const part = String(minutes % 60).padStart(2, '0');
  return `${hour % 12 || 12}:${part} ${hour < 12 ? 'AM' : 'PM'}`;
}

function timeRange(start, end) {
  const startText = time(start);
  const endText = time(end);
  return `${startText.slice(-2) === endText.slice(-2) ? startText.slice(0, -3) : startText}–${endText}`;
}

function brand() {
  return `<div class="brand"><img class="brand-mark" src="assets/coursera-mark.svg" width="44" height="44" alt=""><div><strong>coursera</strong><small>CAMPUS PORTAL</small></div></div>`;
}

function badge(text, variant = 'green') {
  return `<span class="badge badge-${variant}">${safe(text)}</span>`;
}

function courseMark(course) {
  return `<span class="course-mark tone-${course.color}">${icon(course.icon)}</span>`;
}

function emptyState(symbol, title, detail, action = '') {
  return `<div class="empty"><span class="empty-icon">${icon(symbol)}</span><h3>${safe(title)}</h3><p>${safe(detail)}</p>${action}</div>`;
}

function pageHeading(title, description, action = '') {
  return `<div class="page-heading"><div><h1>${safe(title)}</h1><p>${safe(description)}</p></div>${action}</div>`;
}

function formError() {
  return '<p class="form-error" data-error role="alert" hidden></p>';
}

function showError(form, message) {
  const output = form.querySelector('[data-error]');
  output.textContent = message;
  output.hidden = !message;
}

function showNotice(message) {
  clearTimeout(messageTimer);
  notice.innerHTML = `<span class="notice-icon">${icon('check')}</span><span>${safe(message)}</span>
    <button class="icon-button" type="button" data-action="dismiss" aria-label="Dismiss message">${icon('close')}</button>`;
  notice.classList.add('visible');
  messageTimer = setTimeout(hideNotice, 5500);
}

function hideNotice() {
  notice.classList.remove('visible');
  notice.replaceChildren();
}

function go(route) {
  history.pushState(null, '', '#' + route);
  render(true);
}

function resetTicket(data, token) {
  const ticket = data.reset;
  return ticket && ticket.token === token && ticket.expiresAt > Date.now()
    && data.users.some(user => user.id === ticket.userId && activeStudent(user)) ? ticket : null;
}

function passwordInput(id, label, autocomplete, hint = '') {
  return `<div class="field"><label for="${id}">${label}</label><div class="password-input">
    <input id="${id}" name="${id}" autocomplete="${autocomplete}" type="password" maxlength="128" required ${hint ? `aria-describedby="${id}-hint"` : ''}>
    <button type="button" class="icon-button" data-action="show-password" aria-controls="${id}" aria-label="Show password">${icon('eye')}</button>
    </div>${hint ? `<small id="${id}-hint">${hint}</small>` : ''}</div>`;
}

function authView(route, data) {
  let content;
  if (route === 'signup') {
    content = `<a class="text-link auth-back" href="#login">${icon('chevron')} Back to sign in</a>
      <h1>Create a student account</h1><p class="auth-description">Use your student ID and email to create a campus portal account.</p>
      <form id="signup-form" novalidate>
        <div class="field"><label for="signup-name">Full name</label><input id="signup-name" name="name" autocomplete="name" maxlength="80" required></div>
        <div class="field"><label for="signup-id">Student ID</label><input id="signup-id" name="campus-id" maxlength="24" placeholder="VU26001" required></div>
        <div class="field"><label for="signup-email">Email address</label><input id="signup-email" name="email" type="email" autocomplete="email" maxlength="120" required></div>
        ${passwordInput('new-password', 'Password', 'new-password', 'Use 8 to 128 characters.')}
        ${passwordInput('confirm-password', 'Confirm password', 'new-password')}
        ${formError()}<button class="button primary wide" type="submit">Create account</button>
      </form>`;
  } else if (route === 'forgot') {
    content = `<a class="text-link auth-back" href="#login">${icon('chevron')} Back to sign in</a>
      <h1>Reset your password</h1><p class="auth-description">Enter the registered email address for your student account.</p>
      <form id="forgot-form" novalidate>
        <div class="field"><label for="reset-email">University email</label><input id="reset-email" name="email" type="email" autocomplete="email" placeholder="name@campus.example" required></div>
        ${formError()}<button class="button primary wide" type="submit">Request reset link</button>
      </form><div id="reset-outbox" class="outbox" hidden></div>`;
  } else if (route.startsWith('reset/')) {
    const token = route.slice(6);
    const validTicket = resetTicket(data, token);
    content = `<a class="text-link auth-back" href="#login">${icon('chevron')} Back to sign in</a>
      <h1>Choose a new password</h1>${validTicket ? `<p class="auth-description">Enter and confirm a new password for your account.</p>
        <form id="reset-form" data-token="${safe(token)}" novalidate>
          ${passwordInput('new-password', 'New password', 'new-password', 'Use 8 to 128 characters.')}
          ${passwordInput('confirm-password', 'Confirm password', 'new-password')}
          ${formError()}<button class="button primary wide" type="submit">Update password</button>
        </form>` : `<p class="auth-description">This reset link has expired or has already been used.</p>
        <a class="button primary wide" href="#forgot">Request a new link</a>`}`;
  } else {
    content = `<div class="auth-kicker">Course registration portal</div>
      <h1>Sign in to Coursera</h1><p class="auth-description">Access your courses, weekly schedule and university profile.</p>
      <form id="login-form" novalidate>
        <div class="field"><label for="identifier">Email or username</label><input id="identifier" name="identifier" autocomplete="username" maxlength="120" placeholder="Enter your email or demo username" required></div>
        ${passwordInput('password', 'Password', 'current-password')}
        <div class="form-link"><a class="text-link" href="#forgot">Forgot password?</a></div>
        ${formError()}<button class="button primary wide" type="submit">Sign in</button>
      </form>
      <p class="auth-signup">New student? <a class="text-link" href="#signup">Create an account</a></p>
      <div class="demo-access">
        <p>Explore a demo account</p>
        <div class="demo-buttons">
          <button class="button secondary" data-action="demo" data-id="s1">${icon('cap')} Student demo</button>
          <button class="button secondary" data-action="demo" data-id="a1">${icon('settings')} Admin demo</button>
        </div>
      </div>`;
  }

  return `<main class="auth">
    <div class="auth-main"><header>${brand()}</header><div class="auth-content">${content}</div>
      <footer>Coursera <span aria-hidden="true">/</span> Office of the Registrar</footer>
    </div>
    <aside class="auth-photo" aria-label="Campus library">
      <img src="assets/campus.webp" alt="A university library framed by trees on a sunlit campus">
      <div class="auth-photo-caption"><span>${TERM} REGISTRATION</span><p>Campus library</p></div>
    </aside>
  </main>`;
}

function sidebarLink(route, activeRoute) {
  const page = pages[route];
  return `<a href="#${route}" class="nav-item" ${route === activeRoute ? 'aria-current="page"' : ''}>${icon(page.icon)}<span>${page.title}</span></a>`;
}

function signedInView(route, user, data) {
  const student = user.role === 'student';
  const nav = rolePages[user.role].filter(page => page !== 'profile');
  const accountBadge = `<span class="avatar">${safe(initials(user.name))}</span>
    <span><strong>${safe(user.name)}</strong><small>${student ? 'Student' : 'Administrator'}</small></span>`;
  return `<a class="skip-link" href="#main-content" data-action="skip">Skip to content</a>
    <div class="shell ${mobileOpen ? 'menu-open' : ''}">
      <button type="button" class="nav-scrim" data-action="close-menu" aria-label="Close navigation" tabindex="-1"></button>
      <aside class="sidebar" id="sidebar">
        <a class="brand-link" href="#dashboard" aria-label="Coursera overview">${brand()}</a>
        <nav aria-label="Main navigation">
          <div class="nav-section">${user.role === 'admin' ? 'REGISTRAR' : 'ACADEMICS'}</div>
          ${nav.map(page => sidebarLink(page, route)).join('')}
          ${student ? `<div class="nav-section account-heading">ACCOUNT</div>${sidebarLink('profile', route)}` : ''}
        </nav>
        <div class="sidebar-bottom">
          <button type="button" class="nav-item signout" data-action="logout">${icon('logout')}<span>Sign out</span></button>
          ${student ? `<a href="#profile" class="sidebar-user">${accountBadge}</a>` : `<div class="sidebar-user">${accountBadge}</div>`}
        </div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <div class="breadcrumbs">
            <button type="button" class="icon-button menu-toggle" data-action="menu" aria-label="Toggle navigation" aria-controls="sidebar" aria-expanded="${mobileOpen}">${icon('menu')}</button>
            <span class="crumb-parent">${user.role === 'admin' ? 'Registrar portal' : 'Student portal'}</span>${icon('chevron', 'crumb-chevron')}<span>${pages[route].title}</span>
          </div>
          <div class="topbar-right"><span class="term">${icon('calendar')} ${TERM}</span>${student
            ? `<a href="#profile" class="avatar header-avatar" aria-label="My profile">${safe(initials(user.name))}</a>`
            : `<span class="avatar header-avatar" aria-hidden="true">${safe(initials(user.name))}</span>`}</div>
        </header>
        <main class="content" id="main-content" tabindex="-1">
          ${persistentStorage ? '' : '<p class="storage-note">Browser storage is unavailable. Open the demo over localhost to save changes.</p>'}
          ${renderPage(route, user, data)}
        </main>
      </div>
    </div>`;
}

function render(focus = false) {
  const data = loadData();
  const user = signedInUser(data);
  const requested = location.hash.slice(1);
  const auth = ['signup', 'forgot'].includes(requested) || requested.startsWith('reset/') ? requested : 'login';
  const allowed = user && rolePages[user.role].includes(requested);
  const route = user ? (allowed ? requested : 'dashboard') : auth;

  if (requested !== route) history.replaceState(null, '', '#' + route);
  const changedPage = currentRoute !== route;
  if (changedPage) {
    mobileOpen = false;
    if (dialog.open) closeDialog(false);
  }
  currentRoute = route;
  document.title = (user ? pages[route].title : ({ login: 'Sign in', signup: 'Create account' })[route] ?? 'Reset password') + ' | Coursera';
  app.innerHTML = user ? signedInView(route, user, data) : authView(route, data);

  if (changedPage && focus) {
    app.querySelector(user ? '.content' : '.auth-content').classList.add('page-enter');
    const heading = app.querySelector('h1');
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function hero(user) {
  const firstName = user.name.trim().split(/\s+/)[0];
  const student = user.role === 'student';
  return `<section class="hero" aria-labelledby="welcome">
    <img class="hero-photo" src="assets/campus.webp" alt="">
    <div class="hero-copy">
      <span class="hero-label">${icon('calendar')} ${TERM} SEMESTER</span>
      <h1 id="welcome">Welcome back, ${safe(firstName)}.</h1>
      <p>${student ? 'Browse courses and see what’s on your schedule this semester.' : 'Review enrollments and manage course capacity for the semester.'}</p>
      <a class="button primary" href="#${student ? 'catalog' : 'manage'}">${icon(student ? 'library' : 'settings')} ${student ? 'Explore courses' : 'Manage courses'}</a>
    </div>
  </section>`;
}

function stat(iconName, variant, label, value, note) {
  return `<div class="stat"><span class="stat-icon tone-${variant}">${icon(iconName)}</span><div>
    <p>${label}</p><strong>${value}</strong><small>${note}</small></div></div>`;
}

function panelHeading(title, detail, link = '') {
  return `<div class="panel-heading"><div><h2>${title}</h2><p>${detail}</p></div>${link}</div>`;
}

function compactCourses(courses) {
  if (!courses.length) return emptyState('book', 'No enrolled courses', 'Courses you are enrolled in will appear here.');
  return `<ul class="compact-list">${courses.map(course => `<li>
    ${courseMark(course)}<div class="compact-name"><strong>${safe(course.title)}</strong><small>${course.code} <span>·</span> ${safe(course.instructor)}</small></div>
    <span class="compact-credit">${course.credits} credits</span>
  </li>`).join('')}</ul>`;
}

function miniSchedule(sessions) {
  if (!sessions.length) return emptyState('calendar', 'No weekly schedule', 'Your scheduled classes will appear here.');
  return `<ul class="mini-schedule">${sessions.slice(0, 4).map(({ course, day, start, end }) => `<li>
    <span class="mini-day tone-${course.color}">${DAYS[day].slice(0, 3)}</span>
    <div><strong>${safe(course.title)}</strong><small>${timeRange(start, end)}</small></div>
  </li>`).join('')}</ul>`;
}

function dashboard(user, data) {
  if (user.role === 'admin') {
    const students = new Set(data.enrollments.map(row => row.userId)).size;
    const full = data.courses.filter(course => enrollmentsFor(data, course.id).length >= course.capacity).length;
    return `${hero(user)}<div class="stats">
      ${stat('library', 'green', 'Courses offered', data.courses.length, TERM)}
      ${stat('users', 'violet', 'Enrolled students', students, 'Across all courses')}
      ${stat('alert', 'amber', 'Full courses', full, 'At seat capacity')}
    </div><section class="panel">
      ${panelHeading('Course overview', 'Enrollment and available seats', '<a class="text-link" href="#manage">Manage courses</a>')}
      ${managementTable(data, data.courses, false)}
    </section>`;
  }

  const courses = coursesFor(data, user);
  const sessions = sessionsFor(courses);
  const credits = courses.reduce((total, course) => total + course.credits, 0);
  return `${hero(user)}<div class="stats">
    ${stat('book', 'green', 'Enrolled courses', courses.length, TERM)}
    ${stat('layers', 'violet', 'Credit hours', credits, 'Enrolled credits')}
    ${stat('calendar', 'amber', 'Weekly classes', sessions.length, 'Scheduled meetings')}
  </div><div class="dashboard-grid">
    <section class="panel">${panelHeading('My courses', 'Your enrolled courses this semester', '<a class="text-link" href="#courses">View all</a>')}${compactCourses(courses)}</section>
    <section class="panel">${panelHeading('Weekly snapshot', 'First classes of the week', '<a class="text-link" href="#schedule">Full schedule</a>')}${miniSchedule(sessions)}</section>
  </div>`;
}

function courseIdentity(course) {
  return `<div class="course-identity">${courseMark(course)}<div><strong>${safe(course.title)}</strong><small>${course.code} <span>·</span> ${safe(course.department)}</small></div></div>`;
}

function courseFilters(courses, hint, showAvailability = false) {
  const departments = [...new Set(courses.map(course => course.department))].sort();
  return `<div class="filters"><div class="search-field">${icon('search')}
      <label class="sr-only" for="course-search">Search courses</label><input id="course-search" type="search" placeholder="${hint}" aria-controls="course-results">
    </div><div class="select-field"><label class="sr-only" for="department-filter">Department</label>
      <select id="department-filter" aria-controls="course-results"><option value="">All departments</option>
        ${departments.map(department => `<option>${safe(department)}</option>`).join('')}
      </select>${icon('chevron')}</div>
    ${showAvailability ? `<label class="availability-filter"><input id="available-courses" type="checkbox" aria-controls="course-results"> Available courses only</label>` : ''}
    </div>`;
}

function searchCourses(courses, query, department) {
  const searchText = query.trim().toLowerCase();
  return courses.filter(course => {
    const matchesQuery = [course.title, course.code, course.code.replace(/\s/g, ''), course.instructor]
      .some(value => value.toLowerCase().includes(searchText));
    return matchesQuery && (!department || course.department === department);
  });
}

function catalogCards(data, user, courses, availableOnly = false) {
  if (!data.courses.length) {
    return emptyState('library', 'No courses available', 'Course offerings will appear here when they are published.');
  }
  if (!courses.length) {
    const title = availableOnly ? 'No available courses' : 'No matching courses';
    const detail = availableOnly ? 'No courses with open seats match these filters.' : 'Try a different course name, code, or instructor, or select another department.';
    return emptyState('search', title, detail,
      '<button class="button secondary" type="button" data-action="clear-filters">Clear filters</button>');
  }

  const enrolledIds = new Set(coursesFor(data, user).map(course => course.id));
  return `<div class="catalog-grid">${courses.map(course => {
    const available = seatsRemaining(data, course);
    return `<article class="catalog-card">
      <div class="course-card-top">${courseMark(course)}<div class="course-card-badges">
        ${enrolledIds.has(course.id) ? badge('Enrolled') : ''}
        ${available > 0 ? badge(available === 1 ? '1 seat open' : `${available} seats open`, 'neutral') : badge('Full', 'amber')}
      </div></div>
      <div class="course-code">${course.code} <span>·</span> ${safe(course.department)}</div>
      <h2>${safe(course.title)}</h2><p>${safe(course.instructor)}</p>
      <div class="course-card-footer"><span>${icon('layers')} ${course.credits} credits</span>
        <button class="text-link" type="button" data-action="details" data-id="${course.id}" aria-label="View details for ${course.code}">View details</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}

function catalog(user, data) {
  return `${pageHeading('Course catalog', 'Search course offerings, meeting times and available seats.')}
    ${courseFilters(data.courses, 'Search by name, code, or instructor', true)}
    <p class="result-count" id="result-count" role="status">${data.courses.length} courses</p>
    <div id="course-results">${catalogCards(data, user, data.courses)}</div>`;
}

function myCourses(user, data) {
  const courses = coursesFor(data, user);
  return `${pageHeading('My courses', `Review your ${TERM} enrollments.`,
      '<a class="button secondary" href="#schedule">' + icon('calendar') + ' Weekly schedule</a>')}
    <section class="panel course-table">
      ${panelHeading('Enrolled courses', `${courses.length} ${courses.length === 1 ? 'course' : 'courses'} · ${courses.reduce((total, course) => total + course.credits, 0)} credit hours`)}
      ${courses.length ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Enrolled courses">
        <table role="table"><thead><tr><th scope="col">Course</th><th scope="col">Instructor</th><th scope="col">Credits</th><th scope="col" class="align-right">Action</th></tr></thead>
        <tbody>${courses.map(course => `<tr>
          <td>${courseIdentity(course)}</td><td>${safe(course.instructor)}</td><td class="my-credits">${course.credits}</td>
          <td class="align-right"><button type="button" class="button secondary small" data-action="drop" data-id="${course.id}" aria-label="Drop course ${course.code}">Drop course</button></td>
        </tr>`).join('')}</tbody></table></div>`
        : emptyState('book', 'No enrolled courses', "You haven’t registered in any course yet.", '<a class="button secondary" href="#catalog">Browse catalog</a>')}
    </section>`;
}

function calendarLanes(sessions) {
  const ends = [];
  const placed = sessions.map(session => {
    const free = ends.findIndex(end => end <= session.start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = session.end;
    return { ...session, lane };
  });
  return placed.map(session => ({ ...session, laneCount: ends.length }));
}

function weeklyGrid(sessions) {
  const startOfDay = Math.min(480, ...sessions.map(session => Math.floor(session.start / 60) * 60));
  const endOfDay = Math.max(1020, ...sessions.map(session => Math.ceil(session.end / 60) * 60));
  const duration = endOfDay - startOfDay;
  const hours = duration / 60;
  const labels = Array.from({ length: hours }, (_, hour) => time(startOfDay + hour * 60).replace(':00 ', ' '));
  return `<div class="calendar-wrap" tabindex="0" role="region" aria-label="Weekly calendar">
    <div class="calendar-grid" style="--day-hours:${hours}">
      <div class="grid-top grid-time">Time</div>${DAYS.map(day => `<div class="grid-top">${day}</div>`).join('')}
      <div class="grid-hours" aria-hidden="true">${labels.map(label => `<span>${label}</span>`).join('')}</div>
      ${DAYS.map((day, index) => `<div class="calendar-day" role="group" aria-label="${day}">
        ${calendarLanes(sessions.filter(session => session.day === index)).map(({ course, start, end, lane, laneCount }) => `<div class="calendar-event tone-${course.color}" style="top:${(start - startOfDay) / duration * 100}%;height:${(end - start) / duration * 100}%;left:calc(${lane / laneCount * 100}% + 4px);right:calc(${(laneCount - lane - 1) / laneCount * 100}% + 4px)">
          <strong>${course.code}</strong><span>${safe(course.title)}</span><small>${timeRange(start, end)}</small>
        </div>`).join('')}
      </div>`).join('')}
    </div></div>`;
}

function weeklyList(sessions) {
  return `<div class="schedule-list">${DAYS.map((day, index) => {
    const daily = sessions.filter(session => session.day === index);
    return `<section><h3>${day}</h3>${daily.length ? `<ul>${daily.map(({ course, start, end }) => `<li>
      ${courseMark(course)}<div><strong>${safe(course.title)}</strong><small>${timeRange(start, end)} <span>·</span> ${safe(course.room)}</small></div>
    </li>`).join('')}</ul>` : '<p>No classes</p>'}</section>`;
  }).join('')}</div>`;
}

function schedule(user, data) {
  const sessions = sessionsFor(coursesFor(data, user));
  return `${pageHeading('Weekly schedule', `Your recurring class meetings for ${TERM}.`)}
    <section class="panel schedule-panel">
      ${panelHeading('Class timetable', `${sessions.length} ${sessions.length === 1 ? 'meeting' : 'meetings'} each week`,
      sessions.length ? `<div class="segmented" role="group" aria-label="Schedule view">
        <button type="button" data-action="schedule-mode" data-id="week" aria-pressed="${scheduleMode === 'week'}">${icon('calendar')} Week</button>
        <button type="button" data-action="schedule-mode" data-id="list" aria-pressed="${scheduleMode === 'list'}">${icon('list')} List</button>
      </div>` : '')}
      ${sessions.length ? (scheduleMode === 'list' ? weeklyList(sessions) : weeklyGrid(sessions))
        : emptyState('calendar', 'No weekly schedule', 'Your timetable will appear here when you have scheduled classes.')}
    </section>`;
}

function managementTable(data, courses, actions = true) {
  if (!courses.length) return emptyState('search', 'No matching courses', 'Try a different course name or code, or select another department.',
    '<button class="button secondary" type="button" data-action="clear-filters">Clear filters</button>');
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="${actions ? 'Manage courses' : 'Course overview'}">
    <table role="table"><thead><tr><th scope="col">Course</th><th scope="col">Enrollment</th><th scope="col">Available seats</th>
      ${actions ? '<th scope="col" class="align-right">Actions</th>' : ''}</tr></thead>
    <tbody>${courses.map(course => {
      const enrolled = enrollmentsFor(data, course.id).length;
      const available = course.capacity - enrolled;
      return `<tr><td>${courseIdentity(course)}</td><td data-label="Enrollment"><strong>${enrolled}</strong><span class="capacity-total"> / ${course.capacity}</span></td>
        <td data-label="Available seats">${available > 0 ? badge(String(available), 'neutral') : badge('Full', 'amber')}</td>
        ${actions ? `<td class="align-right"><div class="row-actions">
          <button type="button" class="button secondary small" data-action="roster" data-id="${course.id}" aria-label="View students for ${course.code}">${icon('users')} Students</button>
          <button type="button" class="button secondary small" data-action="capacity" data-id="${course.id}" aria-label="Set capacity for ${course.code}">${icon('settings')} Capacity</button>
          <button type="button" class="button secondary small" data-action="edit-course" data-id="${course.id}" aria-label="Edit ${course.code}">Edit</button>
          <button type="button" class="button secondary small" data-action="delete-course" data-id="${course.id}" aria-label="Delete ${course.code}">Delete</button>
        </div></td>` : ''}</tr>`;
    }).join('')}</tbody></table></div>`;
}

function manage(data) {
  return `${pageHeading('Manage courses', 'Maintain course offerings, seat limits, and enrollment rosters.',
      '<button class="button primary" type="button" data-action="add-course">Add course</button>')}
    ${courseFilters(data.courses, 'Find a course')}
    <p class="result-count" id="result-count" role="status">${data.courses.length} courses</p>
    <section id="course-results" class="panel management-panel">${managementTable(data, data.courses)}</section>`;
}

function profile(user) {
  return `${pageHeading('My profile', 'Review and update your university account information.')}
    <div class="profile-grid"><section class="panel profile-card">
      <span class="avatar profile-avatar">${safe(initials(user.name))}</span>
      <h2>${safe(user.name)}</h2>${badge(user.role === 'admin' ? 'Administrator' : 'Student')}
      <dl><div><dt>University ID</dt><dd>${safe(user.campusId)}</dd></div>
        ${user.username ? `<div><dt>Username</dt><dd>${safe(user.username)}</dd></div>` : ''}
        ${user.affiliation ? `<div><dt>Program</dt><dd>${safe(user.affiliation)}</dd></div>` : ''}</dl>
    </section><section class="panel profile-form">
      ${panelHeading('Personal information', 'Edit your name and contact details.')}
      <form id="profile-form" novalidate>
        <div class="field"><label for="profile-name">Full name</label><input id="profile-name" name="name" autocomplete="name" maxlength="80" value="${safe(user.name)}" required></div>
        <div class="field"><label for="profile-email">Email address</label><input id="profile-email" name="email" type="email" autocomplete="email" maxlength="120" value="${safe(user.email)}" required></div>
        <div class="field"><label for="profile-phone">Phone <span class="optional">(optional)</span></label><input id="profile-phone" name="phone" type="tel" autocomplete="tel" maxlength="25" value="${safe(user.phone)}"></div>
        ${formError()}<button type="submit" class="button primary">Save changes</button>
      </form>
    </section></div>`;
}

function renderPage(route, user, data) {
  switch (route) {
    case 'catalog': return catalog(user, data);
    case 'courses': return myCourses(user, data);
    case 'schedule': return schedule(user, data);
    case 'manage': return manage(data);
    case 'students': return studentRecords(data);
    case 'profile': return profile(user);
    default: return dashboard(user, data);
  }
}

function filterView() {
  const query = document.querySelector('#course-search').value;
  const department = document.querySelector('#department-filter').value;
  const data = loadData();
  const availableOnly = document.querySelector('#available-courses')?.checked ?? false;
  const courses = availableOnly ? data.courses.filter(course => seatsRemaining(data, course) > 0) : data.courses;
  const results = searchCourses(courses, query, department);
  document.querySelector('#result-count').textContent = `${results.length} ${results.length === 1 ? 'course' : 'courses'}`;
  document.querySelector('#course-results').innerHTML = currentRoute === 'manage'
    ? managementTable(data, results) : catalogCards(data, signedInUser(data), results, availableOnly);
}

function renderFilteredView() {
  const query = document.querySelector('#course-search').value;
  const department = document.querySelector('#department-filter').value;
  render();
  document.querySelector('#course-search').value = query;
  const filter = document.querySelector('#department-filter');
  if ([...filter.options].some(option => option.value === department)) filter.value = department;
  filterView();
}

function openDialog(title, description, body, trigger, symbol = '') {
  dialogTrigger = trigger;
  dialog.innerHTML = `<div class="dialog-head">
    ${symbol ? `<span class="dialog-symbol">${icon(symbol)}</span>` : ''}
    <button type="button" class="icon-button dialog-close" data-action="close-dialog" aria-label="Close dialog">${icon('close')}</button>
    <h2 id="dialog-title">${safe(title)}</h2><p id="dialog-description">${safe(description)}</p>
    </div><div class="dialog-body">${body}</div>`;
  dialog.setAttribute('aria-describedby', 'dialog-description');
  dialog.showModal();
}

function closeDialog(restoreFocus = true) {
  const previousTrigger = dialogTrigger;
  dialogTrigger = null;
  dialog.close();
  if (restoreFocus && previousTrigger?.isConnected) previousTrigger.focus();
}

function cancelButton(focus = true) {
  return '<button class="button secondary" type="button" data-action="close-dialog"' + (focus ? ' autofocus' : '') + '>Cancel</button>';
}

function courseDetails(data, user, course, trigger) {
  const available = seatsRemaining(data, course);
  const enrolled = enrollmentsFor(data, course.id).some(row => row.userId === user.id);
  openDialog(course.title, `${course.code} · ${course.department}`,
    `<p class="course-description">${safe(course.description)}</p>
    <dl class="course-details">
      <div><dt>Instructor</dt><dd>${safe(course.instructor)}</dd></div>
      <div><dt>Credits</dt><dd>${course.credits}</dd></div>
      <div><dt>Room</dt><dd>${safe(course.room)}</dd></div>
      <div><dt>Available seats</dt><dd>${available} of ${course.capacity}${available ? '' : ' · Full'}</dd></div>
      <div><dt>Prerequisites</dt><dd>${course.prerequisites.length ? safe(course.prerequisites.join(', ')) : 'None'}</dd></div>
      <div><dt>Meetings</dt><dd>${course.meetings.map(([day, start, end]) => `${DAYS[day]} · ${timeRange(start, end)}`).join('<br>')}</dd></div>
    </dl>
    <form id="register-form" data-id="${course.id}">
      ${formError()}<div class="dialog-actions">${enrolled ? badge('Already registered') : ''}
        <button type="submit" class="button primary">Register</button>
      </div>
    </form>`, trigger, course.icon);
}

function registerCourse(form, student, data) {
  const course = data.courses.find(item => item.id === form.dataset.id);
  if (!course) throw new PortalError('This course is no longer available.');
  verifyRegistration(data, student, course);
  data.enrollments.push({ userId: student.id, courseId: course.id });
  requireSave(data);
  closeDialog(false);
  filterView();
  const updatedTrigger = app.querySelector(`[data-action="details"][data-id="${course.id}"]`);
  (updatedTrigger ?? app.querySelector('#course-search'))?.focus();
  showNotice(`Registered for ${course.code}. Your weekly schedule was updated.`);
}

function dropDialog(course, trigger) {
  openDialog('Drop this course?', `${course.code} · ${course.title}`,
    `<form id="drop-form" data-id="${course.id}">
      <p class="dialog-instruction">Dropping this course removes it from your enrollments and weekly schedule.</p>
      ${formError()}<div class="dialog-actions">${cancelButton()}<button type="submit" class="button danger">Confirm drop</button></div>
    </form>`, trigger, 'minus');
}

function capacityDialog(data, course, trigger) {
  const total = enrollmentsFor(data, course.id).length;
  openDialog('Set course capacity', `${course.code} · ${course.title}`,
    `<form id="capacity-form" data-id="${course.id}" novalidate>
      <div class="field"><label for="capacity">Seat limit</label><input id="capacity" type="number" name="capacity" value="${course.capacity}" min="${Math.max(1, total)}" max="500" step="1" required autofocus aria-describedby="capacity-hint">
      <small id="capacity-hint">${total} currently enrolled. Enter a whole number from ${Math.max(1, total)} to 500.</small></div>
      ${formError()}<div class="dialog-actions">${cancelButton(false)}<button type="submit" class="button primary">Save capacity</button></div>
    </form>`, trigger, 'settings');
}

function rosterDialog(data, course, trigger) {
  const students = enrollmentsFor(data, course.id)
    .map(({ userId }) => data.users.find(user => user.id === userId && user.role === 'student'))
    .filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const body = students.length ? `<p class="roster-count">${students.length} of ${course.capacity} seats filled</p>
    <ul class="roster-list">${students.map(student => `<li><span class="avatar">${safe(initials(student.name))}</span>
      <div><strong>${safe(student.name)}</strong><small>${safe(student.email)}</small></div>
      <span class="roster-id">${safe(student.campusId)}</span></li>`).join('')}</ul>`
    : emptyState('users', 'No students enrolled yet', `0 of ${course.capacity} seats filled.`);
  openDialog('Enrolled students', `${course.code} · ${course.title}`, body, trigger, 'users');
}

function beginSession(userId) {
  setSession(userId);
  scheduleMode = preferredSchedule();
  hideNotice();
  go('dashboard');
}

async function signUp(form, data) {
  const fields = contactFields(form, data);
  const campusId = studentIdentity(form, data);
  const credential = await protectPassword(checkedPassword(form, 'new-password'));
  if (!form.isConnected) return;
  data.users.push({ id: randomHex(), username: null, credential, ...fields, campusId, role: 'student', affiliation: '', completedCourses: [] });
  requireSave(data);
  go('login');
  document.querySelector('#identifier').value = fields.email;
  showNotice('Student account created. Sign in to get started.');
}

async function login(form, data) {
  const identifier = formText(form, 'identifier').toLowerCase();
  const password = form.elements.password.value;
  if (!identifier || !password) throw new PortalError('Enter your email or username and password.');
  const user = data.users.find(account => account.email.toLowerCase() === identifier || account.username === identifier);
  if (!user?.credential || user.active === false || await passwordHash(password, user.credential.salt) !== user.credential.hash) {
    throw new PortalError('The credentials are incorrect or the account is inactive.');
  }
  if (form.isConnected) beginSession(user.id);
}

function requestReset(form, data) {
  const email = formText(form, 'email').toLowerCase();
  const outbox = document.querySelector('#reset-outbox');
  outbox.hidden = true;
  if (!email || form.elements.email.validity.typeMismatch) throw new PortalError('Enter a valid email address.');
  const user = data.users.find(account => activeStudent(account) && account.email.toLowerCase() === email);
  if (!user) throw new PortalError('No active student account was found for that email address.');

  const token = randomHex();
  data.reset = { token, userId: user.id, expiresAt: Date.now() + 15 * 60 * 1000 };
  requireSave(data);
  showError(form, '');
  outbox.innerHTML = `${icon('mail')}<div><strong>Demo inbox</strong><p>Reset link for ${safe(user.email)}. It expires in 15 minutes.</p>
    <a class="text-link" href="#reset/${token}">Open reset link</a></div>`;
  outbox.hidden = false;
  outbox.querySelector('a').focus();
}

async function updatePassword(form, data) {
  const ticket = resetTicket(data, form.dataset.token);
  if (!ticket) throw new PortalError('This link has expired or has already been used. Request a new link.');
  const credential = await protectPassword(checkedPassword(form, 'new-password'));
  if (!form.isConnected) return;
  if (!resetTicket(data, form.dataset.token)) throw new PortalError('This link has expired. Request a new link.');

  const user = data.users.find(account => account.id === ticket.userId);
  user.credential = credential;
  delete user.password;
  data.reset = null;
  requireSave(data);
  go('login');
  document.querySelector('#identifier').value = user.email;
  showNotice('Password updated. Sign in with your new password.');
}

function updateProfile(form, user, data) {
  Object.assign(user, contactFields(form, data, user.id, true));
  requireSave(data);
  render();
  document.querySelector('#profile-form button[type="submit"]').focus();
  showNotice('Your profile was updated.');
}

function dropCourse(form, user, data) {
  const courseId = form.dataset.id;
  const course = data.courses.find(item => item.id === courseId);
  const index = data.enrollments.findIndex(row => row.userId === user.id && row.courseId === courseId);
  if (!course || index < 0) throw new PortalError('This course is no longer on your enrollment list.');

  // The timetable, seat count, and rosters are derived from the same enrollment records.
  data.enrollments.splice(index, 1);
  requireSave(data);
  closeDialog(false);
  render();
  document.querySelector('#main-content').focus();
  showNotice(`${course.code} was dropped. Your weekly schedule was updated.`);
}

function updateCapacity(form, data) {
  const course = data.courses.find(item => item.id === form.dataset.id);
  if (!course) return showError(form, 'This course is no longer available.');
  const value = form.elements.capacity.valueAsNumber;
  const minimum = Math.max(1, enrollmentsFor(data, course.id).length);
  if (!Number.isInteger(value) || value < minimum || value > 500) {
    return showError(form, `Enter a whole number from ${minimum} to 500. Capacity must cover current enrollments.`);
  }

  course.capacity = value;
  requireSave(data);
  closeDialog(false);
  renderFilteredView();
  document.querySelector(`[data-action="capacity"][data-id="${course.id}"]`)?.focus();
  showNotice(`${course.code} capacity updated to ${value} seats.`);
}

function setMenu(open) {
  mobileOpen = open;
  app.querySelector('.shell').classList.toggle('menu-open', open);
  app.querySelector('.menu-toggle').setAttribute('aria-expanded', String(open));
  if (open) app.querySelector('.sidebar .nav-item').focus();
}

function handleAction(event) {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) {
    if (mobileOpen && event.target.closest('.sidebar a')) setMenu(false);
    return;
  }
  const data = loadData();
  const user = signedInUser(data);
  const course = data.courses.find(item => item.id === trigger.dataset.id);

  switch (trigger.dataset.action) {
    case 'dismiss': hideNotice(); return;
    case 'skip': event.preventDefault(); app.querySelector('#main-content').focus(); return;
    case 'show-password': {
      const input = document.getElementById(trigger.getAttribute('aria-controls'));
      const revealing = input.type === 'password';
      input.type = revealing ? 'text' : 'password';
      trigger.setAttribute('aria-label', revealing ? 'Hide password' : 'Show password');
      trigger.innerHTML = icon(revealing ? 'eyeOff' : 'eye');
      return;
    }
    case 'demo':
      if (!user && ['s1', 'a1'].includes(trigger.dataset.id)) {
        if (data.users.some(account => account.id === trigger.dataset.id && account.active !== false)) {
          beginSession(trigger.dataset.id);
        } else {
          showError(app.querySelector('#login-form'), 'This demo account is inactive.');
        }
      }
      return;
    case 'close-dialog': closeDialog(); return;
    case 'menu': setMenu(!mobileOpen); return;
    case 'close-menu': setMenu(false); app.querySelector('.menu-toggle').focus(); return;
    default: break;
  }
  if (!user) return;

  switch (trigger.dataset.action) {
    case 'logout':
      openDialog('Sign out of Coursera?', 'You will return to the sign-in page.',
        `<form id="logout-form"><div class="dialog-actions">${cancelButton()}<button type="submit" class="button primary">Sign out</button></div></form>`,
        trigger, 'logout');
      break;
    case 'clear-filters': {
      const search = document.querySelector('#course-search');
      search.value = '';
      document.querySelector('#department-filter').value = '';
      const availableOnly = document.querySelector('#available-courses');
      if (availableOnly) availableOnly.checked = false;
      filterView();
      search.focus();
      break;
    }
    case 'schedule-mode':
      scheduleMode = trigger.dataset.id;
      render();
      document.querySelector('[data-action="schedule-mode"][aria-pressed="true"]').focus();
      break;
    case 'details':
      if (user.role !== 'student') break;
      if (course) courseDetails(data, user, course, trigger);
      else openDialog('Course unavailable', 'The selected course could not be found. Refresh the catalog and try again.', '', trigger, 'alert');
      break;
    case 'drop': if (user.role === 'student' && course) dropDialog(course, trigger); break;
    case 'capacity': if (user.role === 'admin' && course) capacityDialog(data, course, trigger); break;
    case 'roster': if (user.role === 'admin' && course) rosterDialog(data, course, trigger); break;
    case 'add-course': if (user.role === 'admin') editCourseDialog(null, trigger); break;
    case 'edit-course': if (user.role === 'admin' && course) editCourseDialog(course, trigger); break;
    case 'delete-course': if (user.role === 'admin' && course) deleteCourseDialog(data, course, trigger); break;
    case 'edit-student':
    case 'deactivate-student': {
      if (user.role !== 'admin') break;
      const student = data.users.find(account => account.id === trigger.dataset.id && account.role === 'student');
      if (!student) break;
      if (trigger.dataset.action === 'edit-student') editStudentDialog(student, trigger);
      else if (activeStudent(student)) deactivateStudentDialog(student, trigger);
      break;
    }
    case 'add-meeting':
      if (user.role === 'admin') {
        const list = dialog.querySelector('#meeting-fields');
        list.insertAdjacentHTML('beforeend', meetingFields());
        updateMeetingButtons();
        list.lastElementChild.querySelector('select').focus();
      }
      break;
    case 'remove-meeting':
      if (user.role === 'admin' && !trigger.disabled) {
        trigger.closest('.meeting-field').remove();
        updateMeetingButtons();
        dialog.querySelector('[data-action="add-meeting"]').focus();
      }
      break;
    default: break;
  }
}

const formActions = {
  'login-form': { role: 'guest', run: (form, data) => login(form, data) },
  'signup-form': { role: 'guest', run: (form, data) => signUp(form, data) },
  'forgot-form': { role: 'guest', run: requestReset },
  'reset-form': { role: 'guest', run: updatePassword },
  'profile-form': { role: 'student', run: (form, data, user) => updateProfile(form, user, data) },
  'register-form': { role: 'student', run: (form, data, user) => registerCourse(form, user, data) },
  'drop-form': { role: 'student', run: (form, data, user) => dropCourse(form, user, data) },
  'capacity-form': { role: 'admin', run: updateCapacity },
  'course-form': { role: 'admin', run: saveCourse },
  'delete-course-form': { role: 'admin', run: deleteCourse },
  'student-record-form': { role: 'admin', run: saveStudentRecord },
  'deactivate-student-form': { role: 'admin', run: deactivateStudent }
};

async function handleSubmit(event) {
  const form = event.target;
  event.preventDefault();
  if (form.id === 'logout-form') {
    setSession('');
    closeDialog(false);
    hideNotice();
    go('login');
    return;
  }

  const action = formActions[form.id];
  if (!action || form.dataset.pending) return;
  const button = event.submitter ?? form.querySelector('button[type="submit"]');
  form.dataset.pending = 'true';
  if (button) button.disabled = true;
  showError(form, '');

  try {
    await withDataLock(() => {
      if (!form.isConnected) return;
      const data = loadData();
      const user = signedInUser(data);
      if ((user?.role ?? 'guest') === action.role) return action.run(form, data, user);
    });
  } catch (error) {
    if (form.isConnected) {
      showError(form, error instanceof PortalError ? error.message : 'Something went wrong. Try again.');
    }
    if (!(error instanceof PortalError)) console.error(error);
  } finally {
    delete form.dataset.pending;
    if (button) button.disabled = false;
  }
}

document.addEventListener('click', handleAction);
document.addEventListener('submit', handleSubmit);
document.addEventListener('input', event => {
  if (event.target.id === 'course-search') filterView();
  else if (event.target.form?.querySelector('[data-error]')) showError(event.target.form, '');
});
document.addEventListener('change', event => {
  if (event.target.id === 'department-filter' || event.target.id === 'available-courses') filterView();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileOpen && !dialog.open) {
    setMenu(false);
    app.querySelector('.menu-toggle').focus();
  }
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDialog();
});
window.addEventListener('hashchange', () => render(true));
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !getSession() || signedInUser()) return;
  setSession('');
  hideNotice();
  go('login');
});
upgradeCredentials().catch(() => {
  const loginForm = app.querySelector('#login-form');
  if (loginForm) showError(loginForm, 'The existing accounts could not be upgraded. Check browser storage and try again.');
});
render();
