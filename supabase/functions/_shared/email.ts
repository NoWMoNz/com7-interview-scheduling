// One rule for "an address a meeting invite can go to", used by the form and by the functions. Pure (no imports).

// exactly one address (never a list), and no stray dots or hyphens: Google refuses those, and then no room is made
const ONE_ADDRESS = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i

/** the address, trimmed, when an invite can go to it; '' otherwise (also for anything that is not text) */
export function mailable(value: unknown): string {
  const mail = typeof value === 'string' ? value.trim() : ''
  // *.internal are the made-up sign-in addresses: nobody receives mail there
  return mail.length <= 254 && ONE_ADDRESS.test(mail) && !mail.toLowerCase().endsWith('.internal') ? mail : ''
}
