'use strict';

const PASSWORD_ROUNDS = 600000;
const STORAGE_ERROR = 'The change could not be saved. Check browser storage and try again.';
const PASSWORD_ERROR = 'Password protection is unavailable in this browser context. Open the demo over localhost and try again.';

class PortalError extends Error {}

function requireSave(data) {
  if (!saveData(data)) throw new PortalError(STORAGE_ERROR);
}

async function withDataLock(action) {
  if (!navigator.locks) return action();
  let acquired = false;
  try {
    return await navigator.locks.request(STORAGE_KEY, () => {
      acquired = true;
      return action();
    });
  } catch (error) {
    if (!acquired && ['SecurityError', 'NotSupportedError'].includes(error.name)) return action();
    throw error;
  }
}

function randomHex(bytes = 16) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function passwordHash(password, salt) {
  if (!globalThis.crypto?.subtle) throw new PortalError(PASSWORD_ERROR);
  const encoding = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoding.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = Uint8Array.from(salt.match(/.{2}/g), byte => Number.parseInt(byte, 16));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: PASSWORD_ROUNDS }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function protectPassword(password) {
  const salt = randomHex();
  return { salt, hash: await passwordHash(password, salt) };
}

async function upgradeCredentials() {
  await withDataLock(async () => {
    const data = loadData();
    const legacy = data.users.filter(user => typeof user.password === 'string');
    if (!legacy.length) return;
    await Promise.all(legacy.map(async user => {
      user.credential = await protectPassword(user.password);
      delete user.password;
    }));
    requireSave(data);
  });
}

function activeStudent(account) {
  return account.role === 'student' && account.active !== false;
}

function formText(form, name) {
  return form.elements[name].value.trim();
}

function contactFields(form, data, userId = '', includePhone = false) {
  const name = formText(form, 'name');
  const email = formText(form, 'email').toLowerCase();
  const phone = includePhone ? formText(form, 'phone') : '';
  if (name.length < 2 || name.length > 80) throw new PortalError('Enter a name between 2 and 80 characters.');
  if (!email || email.length > 120 || form.elements.email.validity.typeMismatch) {
    throw new PortalError('Enter a valid email address.');
  }
  if (data.users.some(account => account.id !== userId && account.email.toLowerCase() === email)) {
    throw new PortalError('That email address is already associated with another account.');
  }
  if (phone && (!/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) {
    throw new PortalError('Enter a valid phone number with 7 to 15 digits, or leave it blank.');
  }
  return { name, email, phone };
}

function studentIdentity(form, data, userId = '') {
  const campusId = formText(form, 'campus-id').toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(campusId)) {
    throw new PortalError('Enter a student ID of 3 to 24 letters, digits, or hyphens.');
  }
  if (data.users.some(user => user.id !== userId && user.campusId.toUpperCase() === campusId)) {
    throw new PortalError('That student ID is already in use.');
  }
  return campusId;
}

function checkedPassword(form, passwordInput) {
  const password = form.elements[passwordInput].value;
  if (password.length < 8 || password.length > 128) {
    throw new PortalError('Use 8 to 128 characters for the password.');
  }
  if (password !== form.elements['confirm-password'].value) {
    throw new PortalError('The passwords do not match.');
  }
  return password;
}

function normalizeCode(value) {
  return value.trim().toUpperCase().replace(/\s+/g, ' ').replace(/^([A-Z]+)(\d+[A-Z]?)$/, '$1 $2');
}

function courseCodes(text) {
  if (!text.trim()) return [];
  const codes = text.split(',').map(normalizeCode);
  if (codes.some(code => !/^[A-Z][A-Z0-9 -]{1,15}$/.test(code) || !/\d/.test(code))) {
    throw new PortalError('Use course codes such as CS 101, separated by commas.');
  }
  return [...new Set(codes)];
}

function meetingsOverlap(first, second) {
  return first.some(([day, start, end]) =>
    second.some(([otherDay, otherStart, otherEnd]) => day === otherDay && start < otherEnd && otherStart < end));
}

function verifyRegistration(data, student, course) {
  // Recheck from the latest records immediately before committing a registration.
  const enrolled = coursesFor(data, student);
  if (enrolled.some(item => item.id === course.id)) {
    throw new PortalError('You are already registered for this course.');
  }
  if (seatsRemaining(data, course) < 1) {
    throw new PortalError('This course is full. No seats are available.');
  }
  const conflict = enrolled.find(item => meetingsOverlap(item.meetings, course.meetings));
  if (conflict) {
    throw new PortalError(`This course overlaps with ${conflict.code} · ${conflict.title}.`);
  }
  const completed = new Set(student.completedCourses);
  const missing = course.prerequisites.filter(code => !completed.has(code));
  if (missing.length) {
    throw new PortalError('Complete these prerequisites first: ' + missing.join(', ') + '.');
  }
}
