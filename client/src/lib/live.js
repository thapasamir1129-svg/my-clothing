// The website is a demo until VITE_SHOP_LIVE=true is set where it is built.
// A demo shows the demo logins and warns people not to enter real details.
export const DEMO = import.meta.env.VITE_SHOP_LIVE !== 'true'
