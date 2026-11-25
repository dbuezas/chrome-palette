// Keeps the extension's process alive so the popup opens faster: measured on
// 2026-12-02, ~33 ms instead of ~56 ms to the first row, for ~80 MB (RSS) of
// memory. Chrome stops an idle service worker after 30 s; an alarm every 30 s
// wakes it before that, and its process (shared with the popup) stays up.
const KEEP_ALIVE = "keep-alive";

const ensureAlarm = async () => {
  if (!(await chrome.alarms.get(KEEP_ALIVE)))
    await chrome.alarms.create(KEEP_ALIVE, { periodInMinutes: 0.5 });
};

chrome.alarms.onAlarm.addListener(() => {}); // waking up is the whole job

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.alarms.clearAll(); // also drops the old "watchdog" alarms
  await ensureAlarm();
});

ensureAlarm(); // alarms can be gone after a browser restart
