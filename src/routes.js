const paths = { world: '/', hall: '/world-library', catalogue: '/catalogue', shelf: '/library', profile: '/profile' }

export function viewFromPath(pathname) {
  const path = pathname.replace(/\/$/, '') || '/'
  return Object.keys(paths).find((view) => paths[view] === path)
}

export function viewHref(view, genre = '') {
  const path = paths[view]
  return view === 'catalogue' && genre ? `${path}?${new URLSearchParams({ genre })}` : path
}
