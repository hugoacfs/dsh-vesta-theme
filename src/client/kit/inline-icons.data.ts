/**
 * Icons DSH and other plugins draw inline (their own `<svg>`, not DSH's icon sprite), each named by the meaning the icon
 * packs draw for it and recognised by the start of its path data (`path[d^=…]`, all of `paths` present) or by another
 * element selector (`has`). Taken from DSH 0.2.2-rc.5 and this harness's plugins; an icon whose drawing changes simply
 * stops matching and keeps its own drawing. Logos, file-type and site badges, illustrations, spinners, progress rings
 * and the running-whale animation are left out on purpose: they are artwork, not icons.
 *
 * Plain data with no imports: `scripts/gen-icons.mjs` reads it too, so every meaning here is drawn in every pack.
 * @module
 */

/** One inline icon. */
export interface InlineIcon {
  /** The icon meaning (a key of the generator's NAMES). */
  name: string
  /** Where it comes from, for maintenance. */
  from: string
  /** Starts of path data that must all be present. */
  paths?: readonly string[]
  /** Other element selectors that must all be present. */
  has?: readonly string[]
  /** Weight to draw (default regular). */
  weight?: 'regular' | 'bold' | 'fill'
  /** Share of the box the drawing fills, for artwork drawn with a wide margin (default 1). */
  scale?: number
}

/** Every inline icon the packs replace. */
export const INLINE_ICONS: readonly InlineIcon[] = [
  // The composer.
  // Send sits on a filled amber button: the selected-state drawing (Liquid glass's one-colour glossy one, in the button's
  // ink) reads on amber where a full-colour drawing fought it.
  { name: 'arrow-up', from: 'ui-conversation InputBar send', paths: ['M8.3125 0.980183C8.66767'], weight: 'fill' },
  { name: 'stop', from: 'ui-conversation InputBar stop', has: ['rect[x="3"][y="3"][width="10"][rx="3"]'], weight: 'fill' },
  { name: 'shield-check', from: 'ui-primitives PermissionIcon read-only', paths: ['M5.08545 8.13775L7.18455'] },
  { name: 'shield', from: 'ui-primitives PermissionIcon workspace-write', paths: ['M6.4209 1.68067C7.43922'] },
  { name: 'shield-warning', from: 'ui-primitives PermissionIcon full access', paths: ['M8 4.39209V9.89209'] },
  { name: 'shield-star', from: 'ui-primitives PermissionIcon automatic review', paths: ['M5.75 10.15L8 4.95'] },
  { name: 'hard-drives', from: 'ui-permission-presets server access', paths: ['M6 5.5h2m-2 9h2'] },
  { name: 'graduation-cap', from: 'vesta-profiles ProfileIcon', paths: ['m2 9 10-5 10 5-10 5-10-5Z'] },
  { name: 'waveform', from: 'vesta-voice call button', paths: ['M4 10v4m4-8v12m4-15v18'] },
  // The right panel and its Start page.
  { name: 'columns', from: 'ui-dockkit TabPanel split', paths: ['M13.5 1.5H2.5C1.94772 1.5', 'M8 1.5V14.5'] },
  { name: 'arrows-out', from: 'ui-sidebar-right fullscreen', paths: ['M2.33203 10.4054V13.1681'] },
  { name: 'arrows-in-simple', from: 'ui-sidebar-right exit fullscreen', paths: ['M9 2.5V6C9 6.26522'] },
  { name: 'compass', from: 'ui-sidebar-right guide compass', paths: ['M10.6101 5.39014L8.99014'] },
  { name: 'cube', from: 'ui-sidebar-right guide cube', paths: ['M7.99998 2.5L12.9 5.2V10.8'] },
  { name: 'squares-four', from: 'ui-sidebar-right guide more', paths: ['M5.45873 5.04102H7.90157'] },
  { name: 'globe', from: 'ui-primitives guide artwork browser', paths: ['M17.9995 28.1465C23.6034'], scale: 0.72 },
  { name: 'folder', from: 'ui-primitives guide artwork files', paths: ['M10.7603 27.922H24.6817'], scale: 0.72 },
  { name: 'terminal-window', from: 'ui-primitives plugin artwork terminal', paths: ['M10 11L16.606 17.606'], scale: 0.72 },
  { name: 'repeat', from: 'ui-primitives plugin artwork loop', paths: ['M18.0486 28.4901C12.0858'], scale: 0.72 },
  { name: 'robot', from: 'ui-primitives plugin artwork subagent', has: ['rect[x="14.9893"][y="15.1877"]'], scale: 0.72 },
  { name: 'magnifying-glass', from: 'ui-primitives plugin artwork search', paths: ['M26.5362 26.9865L22.3813'], scale: 0.72 },
  { name: 'puzzle-piece', from: 'ui-primitives plugin artwork default', paths: ['M24.6294 8.63696C26.2862'], scale: 0.72 },
  { name: 'terminal-window', from: 'ui-sidebar-terminal TerminalIcon', paths: ['M3 4L7 8L3 12'] },
  { name: 'terminal-window', from: 'ui-sidebar-terminal missing terminal', paths: ['m8 10 4 4-4 4M15 18h5'] },
  { name: 'shield-check', from: 'ui-sidebar-browser sandboxed', paths: ['M12.1654 5.7552L8.9447'] },
  { name: 'shield-slash', from: 'ui-sidebar-browser not sandboxed', paths: ['M10.6074 4.40278L8.00975'] },
  // Shared glyphs.
  { name: 'folder', from: 'ui-primitives FileTypeIcon folder', paths: ['M2.80078 10.2112C2.80078'] },
  { name: 'folder', from: 'ui-primitives FolderCloseArtwork', paths: ['M1.50439 3.11059C1.50439'] },
  { name: 'image', from: 'ui-primitives LinkIcon photo', paths: ['M12.4326 2.38086H3.56763'] },
  { name: 'file-text', from: 'ui-primitives LinkIcon document', paths: ['M3.51919 14.5069H12.4807'] },
  { name: 'file', from: 'ui-primitives LinkIcon page', paths: ['M3.75275 14.271H12.2473'] },
  { name: 'quotes', from: 'ui-primitives QuotePreview', paths: ['M2.8125 0.583008L3.2002'] },
  { name: 'chat-circle', from: 'ui-primitives ChatLinesOutlineArtwork', paths: ['M2.37067 11.2497C1.5872'] },
  { name: 'globe', from: 'ui-primitives GlobeOutlineArtwork', paths: ['M7.99986 14.0887C11.3626'] },
  { name: 'code', from: 'ui-primitives CodeBracketsArtwork', paths: ['M4.67398 4.25061L1.36094'] },
  { name: 'compass', from: 'ui-primitives BrowseOutlineArtwork', paths: ['M12.5 1.32617C13.3039'] },
  { name: 'arrows-in-simple', from: 'ui-primitives JsonTree collapse', paths: ['M9.5 1.5V6.5H14.5M1.5 9.5H'] },
  { name: 'minus', from: 'ui-primitives ZoomControls zoom out', paths: ['M2 8h12'] },
  { name: 'eye', from: 'ui-secret-mask and the API key field, shown', has: ['path[d*="ZM10 8C10 9.1"]'] },
  { name: 'eye-slash', from: 'ui-secret-mask and the API key field, hidden', has: ['path[d*="ZM2.5 2.5L13.5 13.5"]'] },
  // Settings, notifications, schedules, subagents.
  { name: 'sign-out', from: 'ui-settings-account LogoutIcon', paths: ['M3.9961 1.40039C3.37842'] },
  { name: 'bell', from: 'ui-account-notifications', paths: ['M3.6355 6.93969C3.6355'] },
  { name: 'calendar-blank', from: 'ui-schedule CalendarIcon', paths: ['M1.4 5.6H12.6'] },
  { name: 'caret-up-down', from: 'ui-subagent switcher', paths: ['M5.99951 12.7L8.95546'] },
  { name: 'magnifying-glass', from: 'ui-shortcuts search', paths: ['M10.28 5.86536C10.28 3.413'] },
  { name: 'pencil-simple', from: 'ui-shortcuts edit', paths: ['M7.4553 1.01221C8.02829'] },
  { name: 'warning-circle', from: 'ui-shortcuts error', paths: ['M8.90039 3.97328V9.07973'] },
  { name: 'check-circle', from: 'ui-shortcuts success', paths: ['M12.5303 6.53027L8.80273'] },
  // The session log (session inspector).
  { name: 'crosshair', from: 'session-inspector pick an element', paths: ['M8 0v5M8 11v5M0 8h5M11 8h5'] },
  { name: 'funnel', from: 'session-inspector filter types', paths: ['M2 3h12L9.5 8v5l-3-1.5V8L2 3Z'] },
  // The trajectory view.
  { name: 'wrench', from: 'ui-trajectory tool', paths: ['M14 3.3a3.8 3.8 0 0 1-4.8'] },
  { name: 'wrench', from: 'ui-trajectory tool call', paths: ['M14.7 6.3a1 1 0 0 0 0 1.4l'] },
  { name: 'info', from: 'ui-trajectory information', paths: ['M8 7.75v3.4'] },
  { name: 'arrows-in-simple', from: 'ui-trajectory compacted', paths: ['m2.5 2.5 3.75 3.75M3 6.25h'] },
  { name: 'code', from: 'ui-trajectory JSON', paths: ['M6 2H5a2 2 0 0 0-2 2v2a2'] },
  { name: 'clock', from: 'ui-trajectory actual duration', paths: ['M8 4.75V8l2.25 1.5'] },
]
