# Optional: open Meet rooms (anyone with the link joins without asking)

Not installed. `meet.gs` works without it: Google's default for a room made from a Calendar event is that invited people
(the candidate, signed in with the invited email) join directly and anyone else asks to join.

Open rooms need the Google Meet REST API, which is a different API from Calendar and needs a Google Cloud project:

1. console.cloud.google.com → create a project → APIs & Services → Library → enable "Google Meet REST API"
2. OAuth consent screen: add the scope `https://www.googleapis.com/auth/meetings.space.settings`. For an External user type
   set the publishing status to "In production" (in "Testing" the permission expires after 7 days).
3. Apps Script → Project Settings → Google Cloud Platform (GCP) Project → Change project → paste the project number
4. Project Settings → tick "Show appsscript.json manifest file", then add to it:
   ```json
   "oauthScopes": [
     "https://www.googleapis.com/auth/calendar",
     "https://www.googleapis.com/auth/script.external_request",
     "https://www.googleapis.com/auth/meetings.space.settings"
   ]
   ```
5. Add the code below to `meet.gs`, run `testOpenAccess` once and approve the new permission (the log should say `open`),
   then Deploy → Manage deployments → ✏️ → New version.

Anyone holding the link can then enter without being admitted, so a forwarded or leaked link lets an outsider into an
interview. Whether a personal Gmail account may change a room's access type is not confirmed.

```js
// in reply(): add   access: ok ? openAccess(event) : undefined   (never fails a booking; returns 'open' or the reason)
function openAccess(event) {
  try {
    const code = event.conferenceData && event.conferenceData.conferenceId
    if (!code) return 'no_meeting_code'
    const headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
    const got = UrlFetchApp.fetch('https://meet.googleapis.com/v2/spaces/' + encodeURIComponent(code), { headers: headers, muteHttpExceptions: true })
    if (got.getResponseCode() !== 200) return 'get_' + got.getResponseCode() + ': ' + got.getContentText().slice(0, 160)
    const space = JSON.parse(got.getContentText())
    if (space.config && space.config.accessType === 'OPEN') return 'open'
    const patched = UrlFetchApp.fetch('https://meet.googleapis.com/v2/' + space.name + '?updateMask=config.accessType', {
      method: 'patch',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify({ config: { accessType: 'OPEN' } }),
      muteHttpExceptions: true,
    })
    return patched.getResponseCode() === 200 ? 'open' : 'patch_' + patched.getResponseCode() + ': ' + patched.getContentText().slice(0, 160)
  } catch (err) {
    return 'error: ' + String(err).slice(0, 160)
  }
}

function testOpenAccess() {
  const start = new Date(Date.now() + 864e5)
  const end = new Date(start.getTime() + 30 * 60e3)
  const made = withMeet(
    Calendar.Events.insert(
      { summary: 'ทดสอบห้องแบบ OPEN (ลบอัตโนมัติ)', start: { dateTime: start.toISOString(), timeZone: TZ }, end: { dateTime: end.toISOString(), timeZone: TZ }, conferenceData: MEET_REQUEST() },
      CALENDAR_ID,
      { conferenceDataVersion: 1, sendUpdates: 'none' },
    ),
  )
  Logger.log('access result: ' + openAccess(made) + ' | link: ' + made.hangoutLink)
  Calendar.Events.remove(CALENDAR_ID, made.id, { sendUpdates: 'none' })
}
```
