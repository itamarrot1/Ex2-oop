import axios from 'axios';

// Relative path: requests go to the same origin as the page (https://<host>:3000/api)
// and the Vite dev server proxies them to Django on port 8000 (see vite.config.js).
// This keeps everything on HTTPS, which is required for microphone access on phones.
const API_BASE = '/api';

// Token storage helpers (supports optional "Keep me signed in" via localStorage vs sessionStorage)
export const getActiveToken = () =>
  (typeof window !== 'undefined'
    ? localStorage.getItem('access_token') || sessionStorage.getItem('access_token')
    : null);

export const getRefreshToken = () =>
  (typeof window !== 'undefined'
    ? localStorage.getItem('refresh_token') || sessionStorage.getItem('refresh_token')
    : null);

export const setTokens = (access, refresh, rememberMe = false) => {
  clearTokens();
  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem('access_token', access);
  storage.setItem('refresh_token', refresh);
  if (rememberMe) {
    localStorage.setItem('remember_me', 'true');
  }
};

export const clearTokens = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('remember_me');
  sessionStorage.removeItem('access_token');
  sessionStorage.removeItem('refresh_token');
};

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = getActiveToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Refresh token on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refresh = getRefreshToken();
      if (refresh) {
        try {
          const res = await axios.post(`${API_BASE}/auth/refresh/`, { refresh });
          const isRemembered = Boolean(localStorage.getItem('remember_me'));
          const storage = isRemembered ? localStorage : sessionStorage;
          storage.setItem('access_token', res.data.access);
          originalRequest.headers.Authorization = `Bearer ${res.data.access}`;
          return api(originalRequest);
        } catch {
          clearTokens();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = (username, password) =>
  api.post('/auth/login/', { username, password });

export const register = (data) =>
  api.post('/auth/register/', data);

export const getMe = () => api.get('/auth/me/');

// Dashboard
export const getDashboard = () => api.get('/dashboard/');

// Courses
export const getCourses = () => api.get('/courses/');
export const getAvailableCourses = () => api.get('/courses/available/');
export const createCourse = (data) => api.post('/courses/', data);
export const getCourseStudents = (courseId) => api.get(`/courses/${courseId}/students/`);
export const getAttendanceSummary = (courseId) => api.get(`/courses/${courseId}/attendance-summary/`);
export const markDiscussionSeen = (courseId) => api.post(`/courses/${courseId}/discussion-seen/`);
export const enrollStudent = (courseId, data) => api.post(`/courses/${courseId}/enroll/`, data);
export const selfEnroll = (courseId) => api.post(`/courses/${courseId}/enroll/`);
export const unenrollStudent = (courseId, data) => api.post(`/courses/${courseId}/unenroll/`, data);

// Lectures
export const getLectures = (courseId) => api.get(`/lectures/?course_id=${courseId}`);
export const createLecture = (data) => api.post('/lectures/', data);
export const updateLecture = (id, data) => api.patch(`/lectures/${id}/`, data);
export const getLectureRoster = (id) => api.get(`/lectures/${id}/roster/`);

// Attendance
export const getAttendance = (courseId) =>
  api.get(`/attendance/${courseId ? `?course_id=${courseId}` : ''}`);
export const startAttendanceSession = (lectureId) =>
  api.post('/attendance/start-session/', { lecture_id: lectureId });
export const signAttendanceSound = (token) =>
  api.post('/attendance/sign-sound/', { token });
export const manualAttendance = (data) =>
  api.post('/attendance/manual/', data);
export const getAttendanceSheet = (courseId, date) => {
  let url = `/attendance/sheet/${courseId}/`;
  if (date) url += `?date=${date}`;
  return api.get(url);
};
export const exportAttendanceCSVUrl = (courseId) =>
  `${API_BASE}/attendance/export/${courseId}/`;
export const downloadAttendanceCSV = async (courseId, courseCode) => {
  const token = getActiveToken();
  const response = await fetch(`${API_BASE}/attendance/export/${courseId}/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `attendance_${courseCode || courseId}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

// Assignments
export const getAssignments = (courseId) =>
  api.get(`/assignments/${courseId ? `?course_id=${courseId}` : ''}`);
/** JSON normally; multipart form data when files are attached. */
const withFiles = (data, files) => {
  if (!files?.length) return [data, undefined];
  const form = new FormData();
  // In form data "no value" is an empty string; Django REST treats it as null for nullable fields
  Object.entries(data).forEach(([key, value]) => form.append(key, value ?? ''));
  files.forEach((file) => form.append('files', file));
  return [form, { headers: { 'Content-Type': 'multipart/form-data' } }];
};

export const createAssignment = (data, files) => api.post('/assignments/', ...withFiles(data, files));
/** Edit an assignment; `files` are added to its existing files. */
export const updateAssignment = (id, data, files) => api.patch(`/assignments/${id}/`, ...withFiles(data, files));
export const deleteAssignmentFile = (assignmentId, fileId) =>
  api.delete(`/assignments/${assignmentId}/files/${fileId}/`);
export const downloadAssignmentFile = (assignmentId, file) =>
  downloadFile(`/assignments/${assignmentId}/files/${file.id}/`, file.name);
export const deleteAssignment = (id) => api.delete(`/assignments/${id}/`);
export const getAssignment = (id) => api.get(`/assignments/${id}/`);

// Submissions
export const getSubmissions = (assignmentId) =>
  api.get(`/submissions/${assignmentId ? `?assignment_id=${assignmentId}` : ''}`);
/** Submit an answer. `files` (optional) are PDF/Word attachments, sent as multipart form data. */
export const createSubmission = (data, files = []) => {
  if (!files.length) return api.post('/submissions/', data);
  const form = new FormData();
  Object.entries(data).forEach(([key, value]) => form.append(key, value));
  files.forEach((file) => form.append('files', file));
  return api.post('/submissions/', form, { headers: { 'Content-Type': 'multipart/form-data' } });
};

/** Download a protected file (needs the auth token, so it's fetched rather than linked). */
async function downloadFile(path, filename) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${getActiveToken()}` },
  });
  if (!response.ok) throw new Error('Download failed');
  const url = window.URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const downloadSubmissionFile = (submissionId, file) =>
  downloadFile(`/submissions/${submissionId}/files/${file.id}/`, file.name);
export const triggerSubmissionReview = (submissionId) =>
  api.post(`/submissions/${submissionId}/trigger_review/`);
export const gradeSubmission = (submissionId, data) =>
  api.post(`/submissions/${submissionId}/grade/`, data);
export const compareSubmissions = (assignmentId) =>
  api.get(`/submissions/compare/${assignmentId}/`);

// Polls
export const getPolls = (courseId) =>
  api.get(`/polls/${courseId ? `?course_id=${courseId}` : ''}`);
export const createPoll = (data) => api.post('/polls/', data);
export const setPollOpen = (pollId, isActive) => api.patch(`/polls/${pollId}/`, { is_active: isActive });
export const deletePoll = (pollId) => api.delete(`/polls/${pollId}/`);
export const respondToPoll = (pollId, selectedOption) =>
  api.post(`/polls/${pollId}/respond/`, { selected_option: selectedOption });

// Lecture Summaries
export const getLecture = (id) => api.get(`/lectures/${id}/`);
export const uploadLectureRecording = (lectureId, file, onProgress) => {
  const form = new FormData();
  form.append('recording', file);
  return api.post(`/lectures/${lectureId}/summary/`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
  });
};
export const deleteSummary = (id) => api.delete(`/summaries/${id}/`);

// Comments
export const getComments = (courseId) =>
  api.get(`/comments/${courseId ? `?course_id=${courseId}` : ''}`);
export const createComment = (data) => api.post('/comments/', data);

export default api;
