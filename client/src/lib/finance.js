export function downloadCsv(name, rows) {
  const cell = (v) => {
    let t = String(v ?? '')
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}` // stop spreadsheet formulas from running
    return `"${t.replace(/"/g, '""')}"`
  }
  const blob = new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  URL.revokeObjectURL(a.href)
}
