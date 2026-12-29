import { describe, expect, it } from 'vitest'
import { contactEmail, emptyApplication, validateGroup } from './application'
import { prefillApplication } from './prefill'
import type { Prefill } from '../supabase/functions/_shared/person'

const account = (email: string) => emptyApplication({ name: 'ทดสอบ ระบบ', phone: '0812345678', email, university: '', major: '', positionType: '', positionApplied: '' })
const sheet = (email: string): Prefill => ({ name: '', nickname: '', gender: '', birthdate: '', address: '', email, highestEducation: '', studyYear: '', institution: '', major: '', zones: '' })
const problem = (meetEmail: string | undefined, email = 'a@mail.com') => validateGroup('contact', { ...account(email), meetEmail }).meetEmail

describe('the address the meeting invite goes to', () => {
  it('is the account address until the candidate changes it', () => {
    expect(contactEmail(account('a@mail.com'))).toBe('a@mail.com')
    expect(contactEmail({ ...account('a@mail.com'), meetEmail: ' b@gmail.com ' })).toBe('b@gmail.com')
  })

  it('is never the made-up account address', () => {
    expect(contactEmail(account('c-12ab@candidate.internal'))).toBe('')
  })

  it('has to be filled in, as one real address', () => {
    expect(problem(undefined)).toBeUndefined()
    expect(problem(undefined, 'c-12ab@candidate.internal')).toBe('กรุณากรอกอีเมล')
    expect(problem('')).toBe('กรุณากรอกอีเมล')
    // Google refuses the ones with stray dots, and then no meeting room is made at all
    for (const bad of ['abc', 'a@b', 'a b@mail.com', 'a@mail.com, b@mail.com', 'x@candidate.internal', 'name@gmail..com', 'na..me@gmail.com', '.name@gmail.com', 'name.@gmail.com', 'name@.gmail.com', 'name@gmail.com.', 'name@-gmail.com', 'ชื่อ@gmail.com'])
      expect(problem(bad), bad).toContain('อีเมลไม่ถูกต้อง')
    for (const good of ['b@gmail.com', 'first.last+intern@students.psu.ac.th', "o'neil_9@my-school.co"]) expect(problem(good), good).toBeUndefined()
  })

  it('ignores a saved value that is not text', () => {
    expect(contactEmail({ ...account('a@mail.com'), meetEmail: 5 as never })).toBe('a@mail.com')
  })

  it('starts from the sheet only when the account has no address of its own', () => {
    expect(prefillApplication(account('c-12ab@candidate.internal'), sheet('me@gmail.com'), []).meetEmail).toBe('me@gmail.com')
    expect(prefillApplication(account('a@mail.com'), sheet('old@gmail.com'), []).meetEmail).toBeUndefined()
    expect(prefillApplication({ ...account('a@mail.com'), meetEmail: 'typed@gmail.com' }, sheet('old@gmail.com'), []).meetEmail).toBe('typed@gmail.com')
  })
})
