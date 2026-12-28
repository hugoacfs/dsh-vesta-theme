# Changelog

## 0.2.0-rc.3

- Added DSH Web 0.3.0-rc.4 support and kept the two previous Web targets.
- Moved New chat and Settings into the sidebar header and grouped extra phone shortcuts under More.
- Fixed overlapping Appearance captions, narrow plugin forms and a voice input button obscured by the send control.
- Improved the layout of background jobs, context compaction, retries and failed turns.

## 0.2.0-rc.2

- Added support for DSH Web 0.3.0-rc.3 alongside 0.2.2-rc.5. Updated Models, Agent presets, Plugins and the composer for the new layout.
- Made the desktop right panel resizable by mouse or keyboard. The browser remembers the split.
- Kept wide tables scrollable within a message and wrapped long identifiers.
- Restored spacing around queued messages and Send now. Kept header actions clickable beside the view tabs.
- Fixed clipped subagent breadcrumbs and preset labels. Enlarged touch targets in the new session panel.

## 0.2.0-rc.1

The whole theme has been redrawn. Your saved settings, fonts and marks carry over.

### New look

- Warm stone palettes in OLED, Dark and Light, with one amber accent. Text contrast is checked at 4.5:1 or better on every surface.
- One set of sizes, corners, type and motion for every control, and the same hover, press and focus on each.
- The answers, the steps, code and the composer share one column.

### Conversation

- Each tool step has its own icon on a timeline, and a finished turn folds to one line.
- Approvals show the command or file in full, with Reject and Allow once as full buttons. Questions, plans, goals, background jobs, subagents and delivered files match them.
- Message times read "Yesterday 18:14" rather than "11/18 14:57", and a chat opens at its end in Safari too.

### Composer

- Access, model and the + menu open as small menus at their button on a desktop and as bottom sheets on a phone.
- The model picker has search, recent picks and the thinking level in one place. Access shows the modes from least to most, each with what it allows.
- Attaching a file is + then Enter. Attachments are chips with a name, a size and a remove button that is always there.

### Pages and panels

- Settings, Plugins, Automation tasks, the terminal, the keyboard shortcuts and the right-hand panel are all in the theme's look. On a phone, the panel and an open task are screens of their own with a back button.
- The new-chat screen shows what is running and your latest chats.
- Right-clicking a chat opens a menu at the pointer.

### For operators and plugin authors

- New settings: `dangerAccessModes`, `readingFont` and `starters`. `fontPack` also takes `auto`. All are described in [Theme settings](docs/settings.md).
- A plugin can add cards to the new-chat screen through the `vesta-theme.home.cards` slot.
- The design tokens are exported as CSS, JSON and Swift in `lib/tokens/`.

### Changed

- The new-chat screen no longer suggests prompts unless you set `starters`.
- Without a `workspace` setting, new chats start in the first workspace made rather than the one holding most chats. Set `workspace` to choose another.

### Fixed

- New folder works on a DSH that uses your computer's own folder chooser: choose or make the folder there, and it takes the name you typed.
- A folder name or a new chat name can be typed as soon as its dialog opens.
- A chat title in a folder no longer runs under the Chat and Trajectory switch.

## 0.1.0

First release on the default npm channel.
