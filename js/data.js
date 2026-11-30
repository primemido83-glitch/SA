'use strict';

// The mock requirements share these records across the student and administrator views.
const TERM = 'Fall 2026';
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

// Prior-term course codes may be prerequisites even when absent from this term's catalog.
const COURSE_INFO = {
  cs201: { description: 'Implement lists, trees, graphs, and hash tables. Compare algorithms by runtime and memory cost.', prerequisites: ['CS 101'] },
  is310: { description: 'Analyze requirements and model how information systems support an organization.', prerequisites: [] },
  ma220: { description: 'Develop proofs and study logic, sets, combinatorics, and relations.', prerequisites: [] },
  ds205: { description: 'Design, prototype, and evaluate interfaces around user needs and accessibility.', prerequisites: [] },
  cs240: { description: 'Build relational data models and write SQL queries for campus reporting scenarios.', prerequisites: [] },
  ma310: { description: 'Use sampling, regression, and inference to draw conclusions from data.', prerequisites: ['MA 101'] },
  ds320: { description: 'Prototype an interactive product and refine it through research and usability testing.', prerequisites: ['DS 101'] },
  ec101: { description: 'Examine markets, consumer decisions, and economic policy through practical examples.', prerequisites: [] }
};
const STUDENT_HISTORY = { s1: ['CS 101', 'MA 101'], s3: ['CS 101'], s5: ['CS 101'], s6: ['MA 101'] };

const SEED = {
  users: [
    { id: 's1', username: 'maya', credential: { salt: '395a1d728547cd7bb22d6ea9b1c85fa7', hash: '0505e258b36e9058c037f70a1ffd8d16c2cb8a23f217df7b3d9eeeaf896b1e07' }, name: 'Maya Chen', email: 'maya.chen@campus.example', phone: '555-014-2201', role: 'student', campusId: 'VU26041', affiliation: 'Computer Science' },
    { id: 'a1', username: 'admin', credential: { salt: 'd1ed1a81155dcef765e9beb2cade70f8', hash: '4977f812bf6cc2c06bf92d4198aa1d920f53931c072b700f84449b5e42e6a377' }, name: 'Avery Brooks', email: 'avery.brooks@campus.example', phone: '555-014-2200', role: 'admin', campusId: 'VU10017', affiliation: 'Office of the Registrar' },
    { id: 's2', username: 'jordan', credential: { salt: '74ff7177d20f1581ea3ce98b66f19eee', hash: '564ba53a749b17ef537297730e46e09e9c9e565cc4c6be58bfc4c92fcabf80da' }, name: 'Jordan Lee', email: 'jordan.lee@campus.example', phone: '', role: 'student', campusId: 'VU26057', affiliation: 'Mathematics' },
    { id: 's3', username: 'noor', credential: { salt: '5565871707d7ac59815e8f581cb745ba', hash: 'a942c1b2ae60dcaba108f7a1d9469d20c821a507c833051852f55d02722c94e9' }, name: 'Noor Patel', email: 'noor.patel@campus.example', phone: '', role: 'student', campusId: 'VU26062', affiliation: 'Computer Science' },
    { id: 's4', username: 'elena', credential: { salt: '21ba87dc83c0d80b53f2000d657ec4ff', hash: '7e1e04b721c9a07c6e61486f77223e882a6d891229f2c048111fb61fce3d3805' }, name: 'Elena García', email: 'elena.garcia@campus.example', phone: '', role: 'student', campusId: 'VU26079', affiliation: 'Design' },
    { id: 's5', username: 'amir', credential: { salt: 'd38e70c1b4dc36612e648ca27b885a3c', hash: 'b40df18df42e9b7e305d3a1ed3880b3d0737a3ef117b8e9d0bd1f8e3aeb3b95f' }, name: 'Amir Rahman', email: 'amir.rahman@campus.example', phone: '', role: 'student', campusId: 'VU26082', affiliation: 'Computer Science' },
    { id: 's6', username: 'sofia', credential: { salt: '5b282a727fc6e6f19cd3169a046ad4dc', hash: '3e4dcf62c9789a3c11160ed81cae1ba533865ab591c86a57402a1c533dbac42a' }, name: 'Sofia Rossi', email: 'sofia.rossi@campus.example', phone: '', role: 'student', campusId: 'VU26095', affiliation: 'Mathematics' }
  ],
  courses: [
    { id: 'cs201', code: 'CS 201', title: 'Data Structures', department: 'Computer Science', instructor: 'Dr. Leila Morgan', room: 'Turing Hall 204', credits: 3, capacity: 30, color: 'green', icon: 'layers', meetings: [[0, 540, 615], [2, 540, 615]] },
    { id: 'is310', code: 'IS 310', title: 'Information Systems Analysis & Design', department: 'Computer Science', instructor: 'Prof. Miles Bennett', room: 'Turing Hall 112', credits: 3, capacity: 24, color: 'violet', icon: 'network', meetings: [[1, 630, 705], [3, 630, 705]] },
    { id: 'ma220', code: 'MA 220', title: 'Discrete Mathematics', department: 'Mathematics', instructor: 'Dr. Nia Wallace', room: 'Euler Hall 306', credits: 3, capacity: 28, color: 'amber', icon: 'sigma', meetings: [[0, 780, 855], [2, 780, 855]] },
    { id: 'ds205', code: 'DS 205', title: 'Human-Computer Interaction', department: 'Design', instructor: 'Prof. Mara Ellis', room: 'Foundry Studio B', credits: 3, capacity: 20, color: 'blue', icon: 'panels', meetings: [[1, 840, 915], [4, 600, 675]] },
    { id: 'cs240', code: 'CS 240', title: 'Database Systems', department: 'Computer Science', instructor: 'Dr. Rami Nassar', room: 'Turing Hall 218', credits: 3, capacity: 4, color: 'green', icon: 'database', meetings: [[0, 660, 735], [2, 660, 735]] },
    { id: 'ma310', code: 'MA 310', title: 'Applied Statistics', department: 'Mathematics', instructor: 'Dr. Priya Shah', room: 'Euler Hall 110', credits: 3, capacity: 26, color: 'amber', icon: 'chart', meetings: [[1, 645, 720], [3, 645, 720]] },
    { id: 'ds320', code: 'DS 320', title: 'Interaction Design Studio', department: 'Design', instructor: 'Prof. Jules Park', room: 'Foundry Studio A', credits: 4, capacity: 16, color: 'blue', icon: 'panels', meetings: [[4, 780, 900]] },
    { id: 'ec101', code: 'EC 101', title: 'Principles of Economics', department: 'Social Sciences', instructor: 'Dr. Rowan Kim', room: 'Cedar Hall 102', credits: 3, capacity: 32, color: 'violet', icon: 'chart', meetings: [[1, 735, 810], [3, 735, 810]] }
  ],
  enrollments: [
    { userId: 's1', courseId: 'cs201' },
    { userId: 's1', courseId: 'is310' },
    { userId: 's1', courseId: 'ma220' },
    { userId: 's1', courseId: 'ds205' },
    { userId: 's3', courseId: 'cs201' },
    { userId: 's3', courseId: 'is310' },
    { userId: 's3', courseId: 'cs240' },
    { userId: 's4', courseId: 'ds205' },
    { userId: 's4', courseId: 'cs240' },
    { userId: 's5', courseId: 'cs201' },
    { userId: 's5', courseId: 'cs240' },
    { userId: 's5', courseId: 'ec101' },
    { userId: 's6', courseId: 'ma220' },
    { userId: 's6', courseId: 'ma310' },
    { userId: 's6', courseId: 'cs240' }
  ],
  reset: null
};

const STORAGE_KEY = 'verdant-registrar-v1';
const SESSION_KEY = 'verdant-registrar-session-v1';
let memoryData = structuredClone(SEED);
let memorySession = '';
let persistentStorage = true;
let sessionStorageAvailable = true;

function prepareData(data) {
  for (const course of data.courses) {
    course.description ??= COURSE_INFO[course.id]?.description ?? '';
    course.prerequisites ??= [...(COURSE_INFO[course.id]?.prerequisites ?? [])];
  }
  for (const user of data.users) {
    user.completedCourses ??= [...(STUDENT_HISTORY[user.id] ?? [])];
  }
  return data;
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : SEED;
    if (Array.isArray(parsed.users) && Array.isArray(parsed.courses) && Array.isArray(parsed.enrollments)) {
      memoryData = parsed;
    }
  } catch {
    persistentStorage = false;
  }
  // Edits use a detached copy so a failed write leaves the displayed and stored data intact.
  return prepareData(structuredClone(memoryData));
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    memoryData = data;
    persistentStorage = true;
    return true;
  } catch {
    persistentStorage = false;
    return false;
  }
}

function getSession() {
  if (!sessionStorageAvailable) return memorySession;
  try {
    return sessionStorage.getItem(SESSION_KEY) ?? '';
  } catch {
    sessionStorageAvailable = false;
    return memorySession;
  }
}

function setSession(userId) {
  memorySession = userId;
  if (!sessionStorageAvailable) return;
  try {
    if (userId) sessionStorage.setItem(SESSION_KEY, userId);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    sessionStorageAvailable = false;
    // The in-memory session keeps the portal usable if browser storage is blocked.
  }
}

const ICONS = {
  cap: '<path d="m2 10 10-5 10 5-10 5-10-5Zm4 2v5c4 3 8 3 12 0v-5m4-2v6"/>',
  dashboard: '<rect x="3" y="3" width="7" height="8" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14M8 7h8m-8 4h6"/>',
  library: '<path d="M4 20V4m5 16V4m4 16V4m3 1 4 14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  network: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4m-6 4v-4h12v4"/>',
  sigma: '<path d="M18 5H6l7 7-7 7h12"/>',
  panels: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>',
  database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  chart: '<path d="M3 3v18h18M8 16v-3m5 3V9m5 7V5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>',
  minus: '<path d="M5 12h14"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  eye: '<path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  eyeOff: '<path d="m3 3 18 18M10 6a11 11 0 0 1 2 0c7 0 10 6 10 6a16 16 0 0 1-3 3M6 7.5A17 17 0 0 0 2 12s3 6 10 6a11 11 0 0 0 4-.7"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="17" r="2" fill="currentColor"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
};

function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.book}</svg>`;
}
