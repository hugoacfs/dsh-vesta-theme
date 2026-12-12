# Developing the theme

## How it stays compatible

DSH's plugin APIs are still pre-stable, so the theme keeps its dependence on them small and written down:

- **`src/client/dsh.ts`** describes every DSH member the theme uses: the theme, locale, slot and settings services, and the chat-row properties it reads. The theme imports no DSH package. At run time it uses only the modules the web app hands every plugin bundle (React, React DOM, the icon table).
- **`src/client/compat.ts`** decides on the running harness what each part can use. A part whose DSH extension point is missing stays DSH's own and is reported in the browser console as `[vesta-theme] …`; the rest still apply.
- **The composer's statistics** are found by DSH's `[data-composer-dock]` and `[data-composer-stat]`; their panels by their figure lists (`dl[data-session-stats-details]`, `dl[data-session-stats-usage]`, and the context breakdown's rows, a colour swatch in each term). If that markup changes, they keep DSH's look.
- **The composer's layout** reads DSH's composer markup by position: `[data-composer-card]`'s last child is the control row, whose first child is the left group and last child the right group; the controls sit in `data-slot` wrappers (`conversation.input.permission`, `.plan`, `.left`, `.right`, `.model`), and the text's scrollport is `[data-input-scroll]`. If that markup changes, the layout can break: check the composer after a DSH upgrade (`check:compat`).
- **The composer's menus** that other plugins draw take the theme's sheet look through `src/styles/menus.css`, which reads their page markup, not their code: DSH's dialog (`role="presentation"` > `role="dialog"` with an `h2` title and a footer) when it holds a single-choice list (`role="radiogroup"` > `role="radio"`) a review (`dl`) or Vesta's Capabilities switches (`[data-vesta-capabilities]`), such as Vesta's working-profile picker; and DSH's suggestion list (`[data-trigger-menu]`, `role="listbox"` > `role="option"`, section titles as `role="presentation"`) inside `[data-composer-card]`, which is a sheet when the composer is empty (no `[data-lexical-text]`) and stays above the composer while `/` or `@` is typed. If that markup changes, those menus keep their own look. Vesta's Capabilities (the vesta-capabilities plugin) is drawn from its markup the same way: its panel's groups as one grouped list (`[data-capability]` rows, `data-off`, a `data-pending` line in the accent, a larger accent `role="switch"`, locked rows under `[data-locked]` with a lock), its composer button (`button[data-vesta-chip="capabilities"]`, with `data-restricted`) as a band pill after the access mode with "N off" and a dot, and its plain history line (`[data-vesta-capabilities-line]`) as a quiet note. The chat header's two ⋯ menus (DSH's `[data-menu-material]` menu opened from `button[data-context-menu-trigger]` or from the views' `button[aria-label="More conversation views"]`) take the pickers' look too: one grouped list of `role="menuitem"` rows, DSH's `role="separator"` a gap between groups, centred with a title on desktop and the bottom sheet on the phone; opened from anywhere else, DSH's menus keep their anchored place.
- **Command history** uses DSH's keyed `conversation.chat.commandview` slot. `/capabilities` shows an expandable snapshot and compact switch confirmations. `/goal` shows its status with a disclosure for command help and longer details. Where the slot is unavailable, the harness's own history presentation applies.
- **`pnpm run check:compat [version]`** installs a stock DSH of that version from npm into `.compat/`, links this checkout into a fresh profile, opens the web app in WebKit and fails with the list of anything missing. It needs no model key.

## Develop

Contributors (people and AI agents): read [contributor guide](https://github.com/hugoacfs/dsh-vesta-theme/blob/main/CONTRIBUTING.md) first.


| Command | Does |
|---|---|
| `pnpm run build` | Type check, then bundle `lib/index.js` (Host half) and `lib/client.js` (browser half, in DSH's client bundle format) |
| `pnpm test` | Unit and component tests (Vitest, jsdom) |
| `pnpm run typecheck` | Type check the sources and tests |
| `pnpm run icons` | Regenerate the icon packs: `src/client/kit/icons.generated.ts` (Phosphor and Solar, bundled) and `lib/icons/` (Liquid glass, fetched when chosen), from `@phosphor-icons/core`, `@iconify-json/solar`, `@iconify-json/withicons-liquid` and `@iconify-json/withicons`; `build` runs it |
| `pnpm run check:compat` | The compatibility check above |
| `pnpm run fonts` | Regenerate the bundled font packs (`lib/fonts/` and `src/client/theme/fonts.generated.ts`); `build` runs it first |

Layout:

| Path | Holds |
|---|---|
| `src/index.ts` | Host half: the theme's settings and routes |
| `src/assets.ts`, `src/routes.ts` | Stored fonts and marks: checks, storage, the signed-in routes; the packaged fonts (`/vesta-theme/fonts/`) and icon packs (`/vesta-theme/icons/`) |
| `src/client/index.ts` | Browser half: installs the parts |
| `src/client/chats/` | The chat list and the desktop's top-left controls |
| `src/client/hero/` | The empty-chat screen |
| `src/client/tools/` | Configured tool rows |
| `src/client/composer/` | Access and model controls |
| `src/client/custom/` | The Theme row: uploaded fonts and marks |
| `src/client/frame/` | The frame: layout service, regions, phone stack, edge swipe, theme presenter |
| `src/client/theme/` | Palettes, tokens, the Appearance and Icons rows, inline icons in the chosen pack (`inline-icons.ts`), the viewport tracker |
| `src/client/kit/` | The component kit (buttons, pills, lists, sheet, switch, segmented control, stepper, titles, icons) and its gallery; `icon-packs.ts` draws each icon in the chosen pack and builds the replacements for DSH's icons; `inline-icons.data.ts` lists the icons DSH and other plugins draw inline |
| `src/client/conversation/` | The turn header |
| `src/styles/` | The global sheets (phone shell, conversation look) |
| `scripts/css-plugin.ts` | Stylesheet handling for the bundle and the tests (lightningcss) |

## Model Experience

None: the theme is browser-side presentation; nothing it does reaches a model request.

## Known limitations

- With `hideWorkspaces` on, the theme's own new-chat buttons use the open folder, else the fixed workspace. DSH features that start a chat themselves (a scheduled task's "new task", the agent-preset picker) still let DSH pick, which is the current chat's workspace.
- The supported Web release is DSH 0.2.2-rc.5. The declared engine range excludes 0.3.0-alpha.1.
- The home-screen app icon and the web app's name in the install prompt stay DSH's: they come from the web app's own manifest, which a plugin cannot replace through DSH's extension points.
- The chat header, user messages, the assistant's text and DSH's rich tool cards keep DSH's components (restyled): other plugins add to them through seats only DSH's own components may show.
- A hot reload of the theme (DSH's development reload after a rebuild) leaves the page blank until it is reloaded: the theme supplies DSH's `root` region, and DSH redraws between the old copy withdrawing it and the new copy registering it. A normal page load is not affected.
- The working-profile picker, the Capabilities panel and the + menu are other plugins' components in the theme's look. On the phone the theme drags them down to close by sending them Escape after the drag (`src/client/sheets/drag.ts`); if a plugin stops closing on Escape, the sheet springs back instead.
- Phosphor and Solar are in the browser bundle (about 330 kB of its 770 kB, 167 kB compressed), so a page never shows one before switching to the other. Liquid glass is several times their size (its colour drawings carry gradients: about 850 kB, 290 kB compressed), so it is a separate file, `lib/icons/liquid-<hash>.json`, fetched from the theme's Host half only when chosen and kept by the browser; a later page load draws it from the first paint. Until it first arrives the icons in use stay. Its colour drawings carry element ids, which the theme makes unique for every use (and, in DSH's sprite, starts with the symbol's id, as DSH requires); icons drawn inline by DSH and other plugins take them as background images rather than masks.
- A theme's icons are part of its registration with DSH's theme service, so the theme registers its three palettes once per pack it shows: ids `vesta-<palette>` for Phosphor and `vesta-<palette>-<pack>` for the others. Changing the pack registers the new three, switches to the matching one, then removes the old three.
- Icons DSH and other plugins draw as their own `<svg>` never pass through DSH's icon sprite. The theme recognises each by the start of its path data (`src/client/kit/inline-icons.data.ts`, taken from DSH 0.2.2-rc.5) and repaints it with the pack's drawing as a CSS mask in its text colour, hiding its own drawing; the page's markup is not changed. An icon whose drawing changes in a later DSH stops matching and keeps its own drawing. Logos, file-type and site badges, illustrations, spinners and progress rings are left as they are. Two things are out of reach: the voice call page (its own page) and the browser agent's panel (in the browser extension).
- Other pages and plugins of the same origin can draw the theme's icons through `window.vestaTheme` (version 1, plain data and functions, so a reader needs none of the theme's code): `icons.pack()`, `icons.names()`, `icons.svg(name, weight?, idPrefix?)` (a complete SVG document in the pack and tint shown, or undefined) and `icons.subscribe(listener)`. The voice plugin's call page, an iframe of the harness, uses it and keeps its own icons when it is absent. It is removed when the theme unloads.
- In the DSH pack, the theme's own icons use DSH's drawing where DSH has an icon for the meaning, and Phosphor's thin outline where it has none. DSH's file-tree corner line is never replaced.
