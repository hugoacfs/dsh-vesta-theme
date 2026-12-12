# Theme settings

Configure the theme in the **profile's** patch (`$DSH_HOME/profiles/<profile>/cordis.patch.yml`). DSH saves the choices you make in Settings to that file too.

```yaml
- id: vesta-theme
  name: dsh-vesta-theme
  config:
    darkPalette: dark      # dark or oled: what Dark mode, and System at night, use
    fontPack: geist        # plex, fira, geist or system: the bundled type family, self-hosted; also chosen in Settings
    iconPack: solar        # phosphor, solar, liquid or dsh: the icon family; also chosen in Settings
    iconTint: sunset       # sunset, amber or original: Liquid glass's tint toward the accent; also chosen in Settings
    brandName: Vesta       # the name in the app and the browser tab
    environmentBadge: ''   # a badge beside the name, for example Stage (kept on one line)
    accent: amber          # amber or blue: the accent colour (blue is the info blue, for a second app or mode to set itself apart)
    localIcon: laptop      # laptop or desktop: This Mac's icon on the native app's Vesta | This Mac switch
    gallery: false         # true: the component gallery opens at #vesta-gallery
    confirmAccessModes: [] # access modes that ask before they turn on, beyond full access and automatic review
    hideWorkspaces: true   # true: no workspace choice in the theme; new chats use the open folder or the root workspace
    workspace: ''          # that workspace's folder path; empty for the one holding most chats
    folders: true          # with hideWorkspaces: every other workspace is a folder in the chat list
    existingFolders: false # with folders: New folder also offers "Add an existing folder…" through DSH's folder picker
    toolRows:              # plain-English rows for tools DSH has no view for
      - tool: my_search_tool
        kind: search       # search: the summary is the query (argument `query`, or set `arg`)
      - tool: my_fetch_tool
        kind: page         # page: the summary is the page (argument `url`), linked once read
        titles: { running: 'Reading {site}', done: 'Read {site}' }   # optional, per stage
```

Do not configure it in a layer applied after the profile's patch (for example a harness-wide `$DSH_HOME/cordis.patch.yml`). That layer would override the profile's values, so DSH would refuse to save choices made in Settings. The theme reports a refused save in the browser console instead of failing silently.
