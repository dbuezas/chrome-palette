<div align="center">
<p align="center">
  <img width="400" alt="image" src="https://github.com/user-attachments/assets/67603086-ee31-44cf-9b19-b05ff3edcf0f" style="display: inline-block;"/>
  <img width="400" alt="image" src="https://github.com/user-attachments/assets/23f2bd61-d58b-45a4-a2e4-b9e4c2613e7d" style="display: inline-block;"/>
</p>

<h1> Command Palette for Chrome<br/>Fast, no server, no ads, no telemetry.</h1>

![](https://img.shields.io/badge/Typescript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![](https://badges.aleen42.com/src/vitejs.svg)

<!-- ![GitHub action badge](https://github.com/fuyutarow/solid-chrome-extension-template/actions/workflows/build.yml/badge.svg) -->

<!-- > This project is listed in the [Awesome Vite](https://github.com/vitejs/awesome-vite) -->

</div>

## Installation

[Chrome Web Store](https://chrome.google.com/webstore/detail/chrome-palette/hjkpneggcnclhpkddehdhlkeljclcnbo)

Or you can unzip [chrome-palette.zip](https://github.com/dbuezas/chrome-palette/raw/master/chrome-palette.zip) and load it unpacked from [chrome://extensions](chrome://extensions)

> The focus is performance, minimal size and ease of use.

## Features <a name="features"></a>

- Commands sorted by usage
- Fuzzy search of commands, fast even with a huge history (the search runs in a web worker)
- Modes to search tabs, bookmarks, history, downloads and more (see below)
- Your own website searches, like `g>` for Google
- ⌘+Enter (Ctrl+Enter) opens a page in the background and keeps the palette open
- In Chrome's language, or the one you pick: English, German, Spanish, French, Italian, Polish, Portuguese (Brazil), Turkish, Russian, Japanese, Korean and Chinese (Simplified and Traditional). The English command names always work in the search too
- Themes: Dark, Light, or following the OS, plus Dracula, Nord, Gruvbox, Solarized Light, and Custom: you pick its background and accent colors
- See standard shortcuts

## Modes

Type a keyword and `>` to enter a mode. A badge shows the mode; Backspace at the start leaves it.

| Keyword  | Searches                         | Enter                   | ⇧⌫ (Shift+Backspace)     |
| -------- | -------------------------------- | ----------------------- | ------------------------ |
| `t>`     | Open tabs                        | Switches to the tab     | Closes the tab           |
| `h>`     | History                          | Opens the page          | Deletes it from history  |
| `b>`     | Bookmarks                        | Opens the bookmark      | Deletes the bookmark     |
| `bt>`    | Bookmark folders                 | Bookmarks the tab there |                          |
| `r>`     | Recently closed tabs and windows | Restores it             |                          |
| `d>`     | Downloads                        | Opens the file          | Removes it from the list |
| `e>`     | Extensions                       | Opens its page          |                          |
| `w>`     | Your other windows               | Moves the tab there     | Closes the window        |
| `tg>`    | Tab groups                       | Moves the tab there     |                          |
| `theme>` | Themes                           | Applies the theme       |                          |
| `=`      | A calculation, like `=12*7`      | Copies the result       |                          |
| `g>` ... | Website searches                 | Searches the website    |                          |

Tab completes a mode: `hist` + Tab gives `h>`.

Typing math, like `3*3`, also works without `=`: the first row is the result (`9`), the second the whole line (`3*3 = 9`). Enter copies either.

The selected row shows what ⇧⌫ (Shift+Backspace, or Shift+Delete) does there; a click on it does it too.

`d>`, `tg>` and the commands that name groups ask for access to your downloads or tab groups the first time they are used.

Moving the tab (left, right, to the start or end, to a new window and back) and zooming keep the palette open, to do it again.

## Settings

Click the ⚙ in the palette (or open the extension's options) to:

- See and change the shortcut that opens the palette
- Pick a theme, or the two colors of the Custom one
- Open the palette in a mode (like `t>`), and use compact rows to see more results
- Pick the language (Chrome's by default)
- Add, edit or remove website searches: a name, a keyword and a URL where `%s` is the search text
- Export your settings to a file, or import them from one

## Command list

- New Tab
- New Window
- Open History Page
- Open Passwords Page
- Open Downloads
- Open Extensions
- Open Extension Shortcuts
- Open Bookmark Manager
- Show/hide Bookmarks Bar
- Open Settings
- Close Current Tab
- Terminate Current Tab
- Reload Tab
- Reload All Tabs
- Clear Cache and Reload Tab
- Toggle Pin
- Duplicate Tab
- New Incognito Window
- Close Other Tabs
- Close Tabs To Right
- Close Tabs To Left
- Mute/Unmute Tab
- Mute Other Tabs
- Sleep Other Tabs (frees their memory)
- Copy URL, Copy Title, Copy as Markdown Link
- Zoom In, Zoom Out, Reset Zoom
- Sort Tabs by Site
- Group Tabs by Site
- Ungroup Tab
- Collapse All Groups, Expand All Groups
- Open Page in Incognito
- Merge All Windows
- Move Tab To Start
- Move Tab To End
- Move Tab Left
- Move Tab Right
- Close Duplicate Tabs
- Reopen/Unclose Tab
- Deattach Tab (Move to New Window)
- Reattach Tab (Move Tab to Previous Window)
- Toggle full screen
- Clear browsing history, cookies and cache
- Open Chrome SignIn internals
- Open Chrome Apps
- Configure Chrome internal flags
- Configure Third-party Cookies
- Configure Ad privacy
- Configure Sync and Google Services
- Configure Chrome Profile
- Import Bookmarks & Settings
- Configure Addresses
- Configure Autofill & Passwords
- Configure Payment Methods
- Configure Site Settings & Permissions
- Configure Security
- Configure Privacy and security
- Configure Search engine
- Configure Default browser
- Configure on Start-up
- Configure Languages
- Configure Accessibility
- Configure System & Proxy
- Configure Performance (Memory Saver)
- Configure Appearance
- Configure Downloads
- Chrome Version Details
- Inspect Devices (DevTools)
- Reset chrome settings
- About chrome
- Print page
- Reset command history

## Development

- Made using SolidJS

```bash
bun install
bun start        # rebuilds dist/ on changes
bun run test     # type-checks, builds, then runs the tests in Chrome for Testing
bun run lint     # oxlint (bun run lint:fix to apply fixes)
bun run format   # oxfmt
```

The tests download Chrome for Testing to `.cache/` the first time.

> PRs welcome!

## Publishing

Pushing a version tag (`v2.4.0`) runs `.github/workflows/publish.yml`: it builds the extension, uploads it to
the Chrome Web Store and submits it for review. It needs 4 repository secrets: `CLIENT_ID` and
`CLIENT_SECRET` (a Google Cloud OAuth client, with the Chrome Web Store API enabled), `REFRESH_TOKEN`
(from `bunx chrome-webstore-upload-keys`) and `PUBLISHER_ID` (Developer Dashboard → Settings).

## Full Manual testing

Import the `dist` folder as an unpacked extension in chrome. This folder is rebuilt on changes when using `bun start`

## History

| Version                   | View Framework | Bundler | Manifest | Command Palette lib          | Total size | Compressed | Old measurement | Startup, M5 (20× slower ÷ 20) |
| ------------------------- | -------------- | ------- | -------- | ---------------------------- | ---------- | ---------- | --------------- | ----------------------------- |
| v2.5.0 (2026)             | SolidJS        | Vite    | V3       | Self Made                    | 181kb      | 77Kb       |                 | 7.6ms                         |
| v2.4.1 (2026)             | SolidJS        | Vite    | V3       | Self Made                    | 97kb       | 43Kb       |                 | 7.6ms                         |
| v2.4.0 (2026)             | SolidJS        | Vite    | V3       | Self Made                    | 97kb       | 43Kb       |                 | 8.3ms                         |
| v2.3.2 (2026)             | SolidJS        | Vite    | V3       | Self Made                    | 87kb       | 40Kb       |                 | 11.6ms                        |
| v2.0.0 (2024)             | SolidJS        | Vite    | V3       | Self Made                    | 79kb       | 38Kb       | 99ms            | 8.0ms                         |
| v1.2.1 (2022)             | Preact         | ESBuild | V2       | Forked react-command-palette | 180kb      | 60Kb       | 220ms           | 14.2ms                        |
| v1.0.0 (2021)             | React          | ESBuild | V2       | react-command-palette        | 287kb      | 93Kb       | 350ms           | 17.5ms                        |
| Empty page, for reference |                |         | V3       |                              |            |            |                 | 2.9ms                         |

"Old measurement" is the startup time measured when each version came out, on the computer and Chrome of that time.
The M5 column measures every version again, the same way: the popup's page loads with the CPU slowed down 20 times
(Chrome's CPU throttling, so the differences are large enough to measure), from the start of loading until the first
frame after the page has loaded, the moment Chrome shows a popup (it keeps it hidden until then, images included); the
result is divided by 20. The median of 25 runs, twice, in Chrome for Testing 158 on a MacBook Air M5. Not included:
the keyboard shortcut and opening the popup window (about 11ms, the same for every version). The empty page is an
extension page with one row and no script: the floor. From v2.5.0 the size includes the 12 languages; each
user loads only one, so the startup time is the same in all of them. Chrome no longer runs Manifest V2, so the v1 builds were
measured with only their manifest rewritten to V3.

# Previous art

- Commander: https://github.com/ssundarraj/commander
