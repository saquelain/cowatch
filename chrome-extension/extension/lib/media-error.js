// Turns a camera/mic error from getUserMedia into what to tell the person, and whether the
// "Allow" button (which opens permission.html) can fix it.

/** "NotAllowedError: Permission denied by system" from an Error/DOMException. */
export function mediaErrorString(e) {
  if (!e) return null;
  const name = e.name || 'Error';
  return e.message ? `${name}: ${e.message}` : name;
}

/**
 * @param {string|null} error  from mediaErrorString
 * @param {'camera'|'mic'|'camera and mic'} what
 * @returns {{ kind: 'system'|'browser'|'missing'|'busy', text: string, allow: boolean }}
 */
export function describeMediaError(error, what = 'camera') {
  const e = String(error || '');
  if (/NotAllowed|Permission|Security/i.test(e)) {
    if (/by system/i.test(e)) {
      return {
        kind: 'system',
        allow: false,
        text: `Your Mac isn’t letting this browser use the ${what}. Open System Settings › Privacy & Security › Camera and Microphone, switch this browser on, then quit it (⌘Q) and reopen it.`,
      };
    }
    return {
      kind: 'browser',
      allow: true,
      text: `This browser hasn’t allowed CoWatch to use the ${what}, or only allowed it for a while. Click Allow in the CoWatch panel. To stop this happening again, set Camera and Microphone to Allow in CoWatch’s site settings (Extensions › CoWatch › Details › Site settings).`,
    };
  }
  if (/NotFound|Overconstrained/i.test(e)) {
    return { kind: 'missing', allow: false, text: `No ${what} found. You can still watch, chat and react.` };
  }
  return {
    kind: 'busy',
    allow: false,
    text: `Couldn’t turn on your ${what}: another app or browser is probably using it. Close it there, then try again.`,
  };
}
