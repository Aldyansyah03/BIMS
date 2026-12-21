import api from './api'

// GET /api/my-invoices — Admin Bimbel
export const getMyInvoices = () => api.get('/my-invoices')

// POST /api/invoices/:id/cancel — Admin Bimbel
export const cancelInvoice = (id) => api.post(`/invoices/${id}/cancel`)

// GET /api/admin/invoices — Super Admin
export const getAllInvoices = () => api.get('/admin/invoices')
