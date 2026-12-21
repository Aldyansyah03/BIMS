import api from '../services/api'

/**
 * Buka materi belajar secara aman:
 * - Jika tautan video eksternal (video_url), buka langsung.
 * - Jika berkas terunggah (PDF/video), ambil melalui endpoint terproteksi /api/materials/:id/file dengan token Bearer.
 */
export async function openProtectedMaterial(material) {
  if (!material) return

  if (material.type === 'video' && material.video_url) {
    window.open(material.video_url, '_blank', 'noopener,noreferrer')
    return
  }

  if (!material.id) {
    const fallbackUrl = material.file_url || material.url
    if (fallbackUrl) window.open(fallbackUrl, '_blank', 'noopener,noreferrer')
    return
  }

  const popup = window.open('', '_blank')
  try {
    const res = await api.get(`/materials/${material.id}/file`, { responseType: 'blob' })
    const blobUrl = URL.createObjectURL(res.data)
    if (popup) {
      popup.location.href = blobUrl
    } else {
      window.open(blobUrl, '_blank', 'noopener,noreferrer')
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
  } catch (err) {
    if (popup) popup.close()
    const msg = err?.response?.data?.message || 'Gagal membuka materi atau Anda tidak memiliki akses.'
    throw new Error(msg)
  }
}
