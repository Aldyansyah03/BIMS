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

// ── Multi-mapel per kelas ─────────────────────────────────────────────────────

/**
 * GET /api/admin/classrooms/:classroomId/subjects
 * Semua mata pelajaran di kelas beserta tutor dan jumlah siswa.
 */
export const getClassroomSubjects = (classroomId) =>
  api.get(`/admin/classrooms/${classroomId}/subjects`)

/**
 * POST /api/admin/classrooms/:classroomId/subjects
 * Tambah mata pelajaran ke kelas.
 * Body: { subject_id, tutor_id }
 */
export const addSubjectToClassroom = (classroomId, payload) =>
  api.post(`/admin/classrooms/${classroomId}/subjects`, payload)

/**
 * PUT /api/admin/classroom-subjects/:id
 * Ganti tutor pengampu mapel.
 * Body: { tutor_id }
 */
export const updateClassroomSubject = (id, payload) =>
  api.put(`/admin/classroom-subjects/${id}`, payload)

/**
 * DELETE /api/admin/classroom-subjects/:id
 * Hapus mapel dari kelas.
 */
export const deleteClassroomSubject = (id) =>
  api.delete(`/admin/classroom-subjects/${id}`)

/**
 * GET /api/admin/classroom-subjects/:id/students
 */
export const getClassroomSubjectStudents = (id) =>
  api.get(`/admin/classroom-subjects/${id}/students`)

/**
 * POST /api/admin/classroom-subjects/:id/students
 * Body: { student_ids: [] }
 */
export const addStudentsToSubject = (id, studentIds) =>
  api.post(`/admin/classroom-subjects/${id}/students`, { student_ids: studentIds })

/**
 * DELETE /api/admin/classroom-subjects/:id/students/:userId
 */
export const removeStudentFromSubject = (id, userId) =>
  api.delete(`/admin/classroom-subjects/${id}/students/${userId}`)
