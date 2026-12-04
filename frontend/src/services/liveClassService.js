import api from './api'

export const getLiveClasses      = ()            => api.get('/live-classes')
export const createLiveClass     = (data)        => api.post('/live-classes', data)
export const getLiveClass        = (id)          => api.get(`/live-classes/${id}`)
export const joinLiveClass       = (id, data)    => api.post(`/live-classes/${id}/join`, data)
export const heartbeatLiveClass  = (id, data)    => api.post(`/live-classes/${id}/heartbeat`, data)
export const sendLiveSignal      = (id, data)    => api.post(`/live-classes/${id}/signal`, data)
export const sendLiveChat        = (id, message) => api.post(`/live-classes/${id}/chat`, { message })
export const leaveLiveClass      = (id)          => api.post(`/live-classes/${id}/leave`)
export const endLiveClass        = (id)          => api.post(`/live-classes/${id}/end`)
export const uploadLiveRecording = (id, formData) => api.post(`/live-classes/${id}/recording`, formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
})
