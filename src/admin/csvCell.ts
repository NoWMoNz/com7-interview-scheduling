/** one value of the CSV, written so Excel shows it as it is */
export function cell(v: string): string {
  let s = v
  // Excel reads these as numbers: a phone loses its 0, a national ID turns into 1.1E+12
  if (/^0\d+$|^\d{12,}$/.test(s)) s = `="${s}"`
  // candidates type most of this: text that starts like a formula must not run on HR's computer
  else if (/^[=+\-@\t]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
