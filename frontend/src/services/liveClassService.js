import api from './api'

export const getLiveClasses      = ()            => api.get('/live-classes')
export const createLiveClass     = (data)        => api.post('/live-classes', data)
export const updateLiveClass     = (id, data)    => api.put(`/live-classes/${id}`, data)
export const getLiveClass        = (id)          => api.get(`/live-classes/${id}`)
export const joinLiveClass       = (id, data)    => api.post(`/live-classes/${id}/join`, data)
export const endLiveClass        = (id)          => api.post(`/live-classes/${id}/end`)
export const deleteLiveClass     = (id)          => api.delete(`/live-classes/${id}`)
export const uploadLiveRecording = (id, payload) => {
  if (payload instanceof FormData) {
    return api.post(`/live-classes/${id}/recording`, payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  }
  return api.post(`/live-classes/${id}/recording`, payload)
}
