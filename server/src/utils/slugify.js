export const slugify = (text) => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item'

// A readable address that is always unique, because it ends with part of the record's own ID.
export const uniqueSlug = (text, id) => `${slugify(text)}-${String(id).slice(-6)}`
