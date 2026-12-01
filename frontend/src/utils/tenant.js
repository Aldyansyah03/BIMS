const ROLE_HOME = {
  super_admin: '/super-admin',
  admin_bimbel: '/admin/dashboard',
  tutor: '/tutor',
  student: '/student',
  siswa: '/student',
}

/**
 * Resolve a workspace slug from route params or user tenant metadata.
 */
export function getTenantSlug(user, routeSlug = '') {
  if (routeSlug) return routeSlug
  if (user?.tenant?.slug) return user.tenant.slug
  if (user?.tenant?.name) return user.tenant.name.toLowerCase().replace(/\s+/g, '-')
  return ''
}

/**
 * Build the base path for admin bimbel routes (e.g. "/geya/admin" or "/admin").
 */
export function getAdminBasePath(user, routeSlug = '') {
  const slug = getTenantSlug(user, routeSlug)
  return slug ? `/${slug}/admin` : '/admin'
}

/**
 * Resolve the landing route for the signed-in user's role.
 */
export function getRoleHomePath(user, routeSlug = '') {
  if (!user) return '/'
  if (user.role === 'admin_bimbel') {
    return `${getAdminBasePath(user, routeSlug)}/dashboard`
  }
  return ROLE_HOME[user.role] ?? '/'
}
