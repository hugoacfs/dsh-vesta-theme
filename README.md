# DSH Vesta Theme

Vesta is a phone-first theme for DeepSeek Harness Web. On a phone, swipe between the chat list and the conversation. On a desktop, keep the chat list, conversation and tools side by side. The same plugin supplies both layouts.

## Install

Use **DeepSeek Harness Web 0.2.2-rc.5** and **Node.js 24.9 or later**.

```sh
dsh plugin --profile web add dsh-vesta-theme
```

Restart the Web profile and reload the page. For a local install, download the theme tarball from [GitHub Releases](https://github.com/hugoacfs/dsh-vesta-theme/releases/tag/v0.1.0) and run `dsh plugin --profile web add ./dsh-vesta-theme-0.1.0.tgz` from the download directory.

![The Weekend trip folder and Saturday itinerary conversation in Vesta on desktop](https://raw.githubusercontent.com/hugoacfs/dsh-vesta-theme/v0.1.0/docs/images/desktop.png)

## Upgrade from an earlier release

If you installed `dsh-vesta-theme@beta`, stop the Web profile and switch the installed package to the regular release:

```sh
dsh plugin --profile web add dsh-vesta-theme@latest
```

If you installed the beta.1 or beta.2 tarball under its old name, stop the profile, back up its `cordis.patch.yml`, and replace the old package:

```sh
dsh plugin --profile web remove vesta-theme
dsh plugin --profile web add dsh-vesta-theme
```

For an upgrade from the old package name, look for the row with `id: vesta-theme` in the profile patch. If it explicitly has `name: vesta-theme`, change just that field to `name: dsh-vesta-theme`. Keep the row ID, its configuration, and your uploaded assets. Restart the profile and reload the page after either upgrade.

## Using Vesta

- **Find a conversation.** New chat and Search stay at the top of the sidebar. Pin a chat, browse by date or open a folder. New chats start in the open folder or at the top level.
- **Follow a reply.** A compact timeline groups thinking and tool activity. Expand a completed turn to review the steps.
- **Write on a phone.** The composer grows with your draft. Opening the keyboard clears the recent-chat cards, and menus open as bottom sheets.
- **Choose the look.** In Settings, choose System, Light, Dark or OLED, then pick a font and icon family. Fresh profiles use Geist and Solar. The bundle includes Phosphor, Solar and Liquid glass, plus three locally served font packs.

<img src="https://raw.githubusercontent.com/hugoacfs/dsh-vesta-theme/v0.1.0/docs/images/phone.png" width="320" alt="The same Saturday itinerary conversation in Vesta on a phone">

## Optional integrations

Stock Web provides the chat experience. If installed, companion plugins can add a voice control, working profiles or Capabilities history. A native wrapper can expose a server/local mode switch through its bridge. Operators can configure the brand, workspace folders and tool labels in the profile. [Theme settings](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.1.0/docs/settings.md)

## Uninstall

```sh
dsh plugin --profile web remove dsh-vesta-theme
```

Restart the Web profile and reload to restore the stock interface. If you saved a theme setting, DSH may warn about an orphaned settings row. To discard those settings, stop the profile, back up `$DSH_HOME/profiles/web/cordis.patch.yml`, then remove only the list entry with `id: vesta-theme` and its nested configuration. Restart the profile.

## Compatibility and credits

This release targets stock DSH Web 0.2.2-rc.5. The compatibility checks use desktop and phone-sized WebKit.

Vesta is MIT licensed. The bundled icons, libraries and fonts have their own notices. [Third-party credits](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.1.0/THIRD_PARTY_NOTICES.md) · [Development guide](https://github.com/hugoacfs/dsh-vesta-theme/blob/v0.1.0/docs/development.md)
