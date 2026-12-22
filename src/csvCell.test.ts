import { afterEach, describe, expect, it, vi } from 'vitest'
import { cell } from './admin/csvCell'
import { dateKey, today } from './data'

describe('cell (a value in the exported CSV)', () => {
  it('keeps what Excel would damage: a leading 0, a 13-digit national ID', () => {
    expect(cell('0812345678')).toBe('"=""0812345678"""')
    expect(cell('1103700123456')).toBe('"=""1103700123456"""')
    expect(cell('A01')).toBe('A01')
    expect(cell('9')).toBe('9')
  })
  it('never lets text a candidate typed run as a formula', () => {
    expect(cell('=1+1')).toBe("'=1+1")
    expect(cell('+66812345678')).toBe("'+66812345678")
    expect(cell('=HYPERLINK("http://x.co","ดู")')).toBe('"\'=HYPERLINK(""http://x.co"",""ดู"")"')
  })
  it('quotes commas, quotes and line breaks', () => {
    expect(cell('ก, ข')).toBe('"ก, ข"')
    expect(cell('บรรทัด 1\nบรรทัด 2')).toBe('"บรรทัด 1\nบรรทัด 2"')
  })
})

describe('today', () => {
  afterEach(() => vi.useRealTimers())
  it('moves on when a page stays open past midnight', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 22, 23, 59))
    expect(dateKey(today())).toBe('2026-12-22')
    vi.setSystemTime(new Date(2026, 11, 23, 0, 1))
    expect(dateKey(today())).toBe('2026-12-23')
  })
})
