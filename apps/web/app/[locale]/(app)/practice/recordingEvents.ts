// A window event, so TeacherPanel and RecorderPanel need no shared client
// parent and the page stays a server component.

const EVENT_NAME = 'tilawah:recording-started';

export function notifyRecordingStarted(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function onRecordingStarted(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
