import clsx, { type ClassValue } from 'clsx'
export const cn = (...v: ClassValue[]) => clsx(v)

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url)
}

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`
