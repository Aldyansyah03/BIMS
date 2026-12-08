import api from './api'

// GET /api/packages — publik (paket aktif)
export const getPackages = () => api.get('/packages')

// GET /api/admin/packages — Super Admin (semua paket aktif & nonaktif)
export const getAdminPackages = () => api.get('/admin/packages')

// POST /api/admin/packages — Super Admin (buat paket baru)
export const createPackage = (payload) => api.post('/admin/packages', payload)

// PUT /api/admin/packages/:id — Super Admin (ubah paket)
export const updatePackage = (id, payload) => api.put(`/admin/packages/${id}`, payload)

// PATCH /api/admin/packages/:id/status — Super Admin (aktifkan / nonaktifkan)
export const togglePackageStatus = (id, isActive) =>
  api.patch(`/admin/packages/${id}/status`, { is_active: isActive })

// DELETE /api/admin/packages/:id — Super Admin (hapus paket belum terpakai)
export const deletePackage = (id) => api.delete(`/admin/packages/${id}`)

// POST /api/checkout — perlu token
export const checkout = (packageId) =>
  api.post('/checkout', { package_id: packageId })
