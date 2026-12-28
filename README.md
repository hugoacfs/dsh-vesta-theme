# DSH Vesta Theme

[![DSH Vesta Theme on dshsea](https://dshsea.com/badge.svg)](https://dshsea.com/r/hugoacfs/dsh-vesta-theme)

Vesta is a phone-first theme for DeepSeek Harness Web. On a phone, swipe between the chat list and the conversation. On a desktop, keep the chat list, conversation and tools side by side. The same plugin supplies both layouts.

## Install

Use **DeepSeek Harness Web 0.2.2-rc.5** or **0.3.0-rc.3 / 0.3.0-rc.4**. Node.js 24.22.3 works with all three. The older host requires Node.js 24.9 or later. For these 0.3 builds, use Node.js 24.22.3 or later in the 24.x line, or 26.13.1 or later.

```sh
dsh plugin --profile web add dsh-vesta-theme@0.2.0-rc.3
```

Restart the Web profile and reload the page. For a local install, download the theme tarball from [GitHub Releases](https://github.com/hugoacfs/dsh-vesta-theme/releases/tag/v0.2.0-rc.3) and run `dsh plugin --profile web add ./dsh-vesta-theme-0.2.0-rc.3.tgz` from the download directory.

![The Weekend trip folder and Saturday itinerary conversation in Vesta on desktop](https://raw.githubusercontent.com/hugoacfs/dsh-vesta-theme/v0.2.0-rc.3/docs/images/desktop.png)

## Upgrade from an earlier release

From 0.2.0-rc.2, 0.2.0-rc.1, 0.1.0 or a beta, stop the Web profile and install the current release. Your settings, fonts and marks carry over. [What changed](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.2.0-rc.3/CHANGELOG.md)

```sh
dsh plugin --profile web add dsh-vesta-theme@0.2.0-rc.3
```

If you installed the beta.1 or beta.2 tarball under its old name, stop the profile, back up its `cordis.patch.yml`, and replace the old package:

```sh
dsh plugin --profile web remove vesta-theme
dsh plugin --profile web add dsh-vesta-theme@0.2.0-rc.3
```

For an upgrade from the old package name, look for the row with `id: vesta-theme` in the profile patch. If it explicitly has `name: vesta-theme`, change just that field to `name: dsh-vesta-theme`. Keep the row ID, its configuration, and your uploaded assets. Restart the profile and reload the page after either upgrade.

## Using Vesta

- **Find a conversation.** New chat and Search stay at the top of the sidebar. Pin a chat, browse by date or open a folder. New chats start in the open folder or at the top level.
- **Follow a reply.** A timeline shows each step with its own icon. A finished turn folds to one line; open it to review the steps. When the agent needs your approval, the command or file is shown in full.
- **Write and set up a chat.** Access, the model and its thinking level are one tap from the composer: small menus at their button on a desktop, bottom sheets on a phone. Attach files with +, by dropping them or by pasting.
- **Work beside the chat.** Files, previews, the browser and the terminal open in the right-hand panel, which is a screen of its own on a phone. On desktop, drag the divider or focus it and use the arrow keys. Double-click it or press Home to reset the split.
- **Open a subagent.** Use the count in the chat header on 0.2.2-rc.5. On these 0.3 builds, open the session panel beside More and select a row under Subagents.
- **Choose the look.** In Settings, choose System, Light, Dark or OLED, then pick a font and icon family. Fresh profiles use Geist and Solar. The bundle includes Phosphor, Solar and Liquid glass, plus three locally served font packs.

<img src="https://raw.githubusercontent.com/hugoacfs/dsh-vesta-theme/v0.2.0-rc.3/docs/images/phone.png" width="320" alt="The same Saturday itinerary conversation in Vesta on a phone">

## Optional integrations

Stock Web provides the chat experience. If installed, companion plugins can add a voice control, working profiles, Capabilities switches or cards on the new-chat screen. A native wrapper can expose a server/local mode switch through its bridge. Operators can configure the brand, workspace folders and tool labels in the profile. [Theme settings](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.2.0-rc.3/docs/settings.md)

## Uninstall

```sh
dsh plugin --profile web remove dsh-vesta-theme
```

Restart the Web profile and reload to restore the stock interface. If you saved a theme setting, DSH may warn about an orphaned settings row. To discard those settings, stop the profile, back up `$DSH_HOME/profiles/web/cordis.patch.yml`, then remove only the list entry with `id: vesta-theme` and its nested configuration. Restart the profile.

## Compatibility and credits

This release supports the 0.2.2 line from 0.2.2-rc.5 and exactly 0.3.0-rc.3 and 0.3.0-rc.4. On these 0.3 builds, built-in plugin settings are under Plugins. The compatibility checks use desktop and phone-sized WebKit.

Vesta is MIT licensed. The bundled icons, libraries and fonts have their own notices. [Third-party credits](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.2.0-rc.3/THIRD_PARTY_NOTICES.md) · [Development guide](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.2.0-rc.3/docs/development.md)
