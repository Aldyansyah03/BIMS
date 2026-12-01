import api from './api'

/**
 * Data ringkasan dashboard admin bimbel.
 * GET /api/admin/dashboard
 * Response: {
 *   plan: { name, billing_cycle, active_until, users_used, users_limit },
 *   kpis: { students, tutors, classes, avg_score },
 *   week: { range_label, days: [{ label, date, sessions: [{id, time_start, time_end, subject, class_name, tutor_name, color}] }] },
 *   performance: [{ class_id, class_name, tutor_name, student_count, exam_count, avg_score }]
 * }
 */
export const getDashboard = () => api.get('/admin/dashboard')

/**
 * Tambah sesi jadwal.
 * POST /api/admin/sessions
 * Body: { class_id, tutor_id, day_of_week, time_start, time_end }
 * Response: { success, session } | { success: false, clash: { message, suggestion_start } }
 */
export const createSession = (payload) => api.post('/admin/sessions', payload)

/**
 * Hapus sesi jadwal.
 * DELETE /api/admin/sessions/:sessionId
 */
export const deleteSession = (sessionId) => api.delete(`/admin/sessions/${sessionId}`)

/**
 * Daftar kelas untuk dropdown form tambah sesi.
 * GET /api/admin/classes
 * Response: [{ id, name }]
 */
export const getAdminClasses = () => api.get('/admin/classes')
export const createAdminClass = (payload) => api.post('/admin/classes', payload)
export const updateAdminClass = (id, payload) => api.put(`/admin/classes/${id}`, payload)
export const deleteAdminClass = (id) => api.delete(`/admin/classes/${id}`)

export const getClassStudents = (id) => api.get(`/admin/classes/${id}/students`)
export const getClassTutors = (id) => api.get(`/admin/classes/${id}/tutors`)
export const addStudentsToClass = (id, studentIds) =>
  api.post(`/admin/classes/${id}/students`, { student_ids: studentIds })
export const addTutorToClass = (id, tutorId) =>
  api.post(`/admin/classes/${id}/tutors`, { tutor_id: tutorId })
export const removeTutorFromClass = (id, tutorId) =>
  api.delete(`/admin/classes/${id}/tutors/${tutorId}`)

/**
 * Cari siswa tenant aktif.
 * GET /api/admin/students/search?q=...
 */
export const searchAdminStudents = (q = '') =>
  api.get('/admin/students/search', { params: { q } })

export const toggleStudentActive = (id) => api.patch(`/admin/users/${id}/toggle-active`)

/**
 * Daftar tutor untuk dropdown form tambah sesi.
 * GET /api/admin/tutors
 * Response: [{ id, name }]
 */
export const getAdminTutors = () => api.get('/admin/tutors')

/**
 * Export performa kelas ke CSV.
 * GET /api/admin/performance/export
 */
export const exportPerformance = () =>
  api.get('/admin/performance/export', { responseType: 'blob' })

/**
 * Daftar mata pelajaran untuk dropdown form tambah sesi.
 * GET /api/admin/subjects
 */
export const getAdminSubjects = () => api.get('/admin/subjects')
