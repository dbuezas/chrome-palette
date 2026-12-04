// The tabGroups permission is optional: Chrome asks for it the first time a
// command needs it (tg>, Group Tabs by Site...), so updating the extension
// doesn't disable it for a new permission.
export const TAB_GROUPS: chrome.permissions.Permissions = {
  permissions: ["tabGroups"],
};

// true when it is granted, asking for it if needed (needs a user gesture,
// like the key press that ran the command)
export const ensureTabGroups = async () =>
  (await chrome.permissions.contains(TAB_GROUPS)) ||
  (await chrome.permissions.request(TAB_GROUPS));
