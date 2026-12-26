export const dashboardPath = (user) => (user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/seller' : user ? '/account' : '/login')

const areaOf = (path) => (/^\/admin(\/|$)/.test(path) ? 'admin' : /^\/seller(\/|$)/.test(path) ? 'seller' : 'customer')

// Where to go after logging in: back to the page that asked for it, but never into another kind of account's area.
export const landingPath = (user, from) => (from && areaOf(from) === user.role ? from : dashboardPath(user))
