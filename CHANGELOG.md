# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0-rc03] - 2026-11-22

### Removed — BREAKING (WIP, 2026-12-07)
- **BREAKING: `@keenmate/web-dropzone-core` no longer exports `isLabelsValue`** → use core `isLabels` from
  `@keenmate/web-components-core/locale`. It also refuses non-plain objects (class instances, `Object.create(proto)`)
  and accepts `undefined` values (= key not set). No alias.

### Internal — core `^1.1.0` value lists + `isLabels` (WIP, 2026-12-07)
- `@keenmate/web-components-core` → `^1.1.0`. `popover-placement` takes core's `PLACEMENTS` list (`/positioning`, same
  values and default) instead of a local copy; the `labels` rows (`<web-dropzone>` + satellites) validate with core
  `isLabels` (`/locale`) — a plain object whose values are strings (or `undefined` = key not set). Core `^1.1.1`
  (`isLabels` accepting `undefined`, CEM reading core value lists) — done, both packages bumped from npm.

### Changed — example pages follow the devkit's building blocks (WIP, 2026-12-07)
Every chapter is a `.card` with its demo in a `<kmwc-demo>` (live markup + the shown scripts as code tabs); what the
reader presses sits above the component, logs and read-outs below; switches, buttons and logs are kit wiring
(`data-kmwc-attribute` / `-call` / `-event-log` / `-clear` / `-reset`, control panels) instead of page scripts; the hand
"← Back to Examples" footers are gone.
- Form: FI02 / FI05 / FI06 are demos; the FormData formatter is `examples-data/form-data.js` (no `window.showFD`);
  FI06's "Lower maxFileCount" is a `data-kmwc-call` above the component.
- Validation: VA01–VA06 and VA08 are demos with their callbacks shown; rejections go to a kit log (Clear log footer)
  through `examples-data/rejection-log.js` instead of `innerHTML` rows.
- Drag overlay: DO02–DO05 are demos, each Active-demo switch above its component; DO03's rejections go to a kit log
  instead of a timed toast.
- Lit / React / Vue: `.card` chapters, the shared simulated upload instead of inline copies, kit buttons; React's queue
  toolbar above the picker and its counter below the list.
- Logging: one live section (LG01) — a control panel for the global / per-category levels and instance actions, the
  dropzone, and a registry panel refreshed after every change and every 5 s; switches persist. No more `console.*`
  patching; LG03 retired into LG01 (code not reused), LG02 / LG04 stay as reference.
- Localization: LO07 is a demo running its `translateCallback`; LO05's element locale is a kit attribute control.
- Split overlay: SO02 / SO03 are demos with their hidden overlay dropzones inside, Active-demo switches above.
- Structural: the shown scripts import what they use (`escapeHtml`, `examples-data/row-action-icons.js`, the shared
  upload) instead of window globals; CSS handed to the component reads `--dz-*` tokens; SR08's button above.
- Theming: TH02 / TH04 are demos; TH06 is a control panel of kit CSS-variable controls above the preview; TH07 shows the
  theme as copyable CSS; TH10's switch moved into its demo.
- Upload: UP02 is one demo with a control panel (Reset, Clear log); seven switches set the component's attributes
  directly, "Start uploads" is `data-kmwc-call="uploadAll()"`, the handler log is a kit log, settings persist through
  the kit; the toasts and local settings storage are gone.
- SharePoint collisions: SP02 is one demo (inventory and Upload above, server-call log below), the fake server is
  `examples-data/sharepoint-server.js`. Fixed: the collision flow works again — rows no longer stay at "Checking", the
  Overwrite / Rename / Skip buttons act, the row styles reach the shadow root.
- Display: every gallery chapter is a demo; DC02's allowlist and DC06's grid tuning are control panels (DC06 columns
  are now one preset select); `uploadAll()` / `clear()` are kit calls; DC16 / DC18 logs via `appendLogLine`; rejections
  in kit logs instead of page-wide toasts; settings persist.
- Architecture: AR02–AR09 are demos, each carrying its own callbacks (one hidden page script before); AR05's store log
  sits in its demo; AR06's `drawer-mode` is a kit select; AR07 shows its running render callbacks; AR08's progress chip
  is `examples-data/progress-chip.js`.
- Cleanup: `examples-shared-toast.js` deleted; `examples-shared.js` moved to `examples-data/simulated-upload.js`.

### Internal — devkit `^1.0.0-rc23` and Vite 8 (WIP, 2026-12-07)
- devkit `^1.0.0-rc23` (the example pages use its building blocks: demo wiring, control panels, code tabs), `vite`
  `^8.4.1` in the root and both packages (Rolldown + Lightning CSS); both library builds keep their exports, UMD wrappers
  and `dist/style.css`. `allowScripts` is gone: Vite 8 no longer installs esbuild. The Vite configs read
  `import.meta.dirname` (Vite 8 warns about `__dirname`). `kmwc sync` added `.github/workflows/release.yml` — pushing a
  version tag creates the GitHub Release from `packages/web-dropzone/release-notes/<version>.md`; `/publish` Report
  says so (rulebook C-PC-12).

### Internal — core `^1.0.0` (npm) and devkit `^1.0.0-rc21` (2026-12-03)
- `@keenmate/web-components-core` → `^1.0.0`, the first stable core, tested through a local link during the final audit.
  devkit `^1.0.0-rc21`: e2e tests that provoke an error now name it (`expectConsoleErrors` / `expectPageErrors`)
  instead of tolerating it; `kmwc sync` refreshed the generated Makefile and the CLAUDE.md devkit block.

### Internal — core `^1.0.0-rc29` (2026-12-01)
- `@keenmate/web-components-core` → `^1.0.0-rc29`, the release with the label support used by the "labels" fix below. No other change.

### Internal — tooling, dependencies and the package contents (2026-11-29 – 2026-11-30)
- `@keenmate/web-components-devkit` `^1.0.0-rc18` (published e2e kit: waits, spec-side recorders, reserved fixture keys),
  then `^1.0.0-rc19` (tool versions checked by `doctor`, rulebook C-TE-15; `kmwc sync` updates the CLAUDE.md block).
- Test and build tools on the devkit's settled ranges: vitest `^5.1`, happy-dom `^21.0.4`, `@playwright/test` `^1.65`,
  vite `^7.3.8` (the packages were on vite 5), `engines.node` `"^22.22.2 || >=24.15"`. The library CSS keeps its name
  `dist/style.css` (`cssFileName: 'style'`; Vite 6+ would name it after the package).
- Both packages take `@keenmate/web-components-core` from npm (`^1.0.0-rc28`, then `^1.0.0-rc29` above) — the
  development `file:` link to the core checkout is gone.
- `@keenmate/web-dropzone` ships only the current version's release notes (`release-notes/1.0.0-rc03.md`), not the
  whole folder (rulebook D-RN-2 / C-RN-8); earlier notes stay in the repository.

No stable 1.0.0 is published, so the break ships as the next release
candidate — but `^1.0.0-rc02` consumers will pull it: the event,
callback and store-access API below is breaking.

### Changed — BREAKING (renames, no aliases) — option / result / part / attribute names per the naming rules (2026-12-01)
- `removeFile` / `removeFiles` / `clear` (element, `el.controller`, `DropzoneEngine`): option `{ confirm }` →
  `{ shouldConfirm }` (boolean options carry `is` / `should`).
- `ValidationResult.valid` → `isValid`: the `validateCallback` return shape and the `file-reject` detail
  `validation: { isValid, error, code }`.
- `<web-dropzone-progress>` root CSS part `root` → `container` (rulebook D-NC-27).
- `<web-dropzone-picker>` attribute `inside` → `files-inside` (property `isFilesInside` unchanged; D-NC-15).

### Added — non-render callbacks get `ctx.labels` (2026-12-01)
- `validateCallback`, `beforeFilesAddCallback`, `beforeFilesRemoveCallback`, `beforeFilesCancelCallback` and
  `uploadFileCallback` get `ctx.labels` (`text()` / `html()`, the same lookup render callbacks get) — e.g. a
  translated `validateCallback` error. New type `DropzoneCallbackContext` (`DropzoneRenderContext` extends it).
  Event details are unchanged.

### Changed — the inline indicator drop-down is a core panel session (2026-12-01)
- `<web-dropzone-indicator position="inline">`'s drop-down opens through core `startPanelSession` (rulebook C-CA-29)
  instead of an un-anchored `createPopover`, like the non-modal edge drawer. Same behaviour: non-modal (also under
  `drawer-mode="modal"`), Escape / an outside click / the phone Back gesture close it, focus moves to Close and returns
  to the chip. Opening another component's dropdown no longer closes it by itself (panels form their own overlay group);
  the click that opens one still does.

### Fixed — a blocked submit focuses the card and shows the validity bubble (2026-12-03)
- With the card appearance (`display-mode="detailed"`), a submit blocked by `required` / `min-file-count` /
  `max-file-count` logged `An invalid form control with name='…' is not focusable.` in Chromium, focused nothing and
  showed no bubble. The validity anchor was the card `<div>`, which can't take focus; it is now the card's file input
  (its keyboard control and tab stop). Also, after adding or removing a file the managed picker re-rendered its
  selector after validity was set, so the anchor was a detached node. Validity is now set again after `change`. The
  button / minimal / native appearances anchor on their button as before.

### Fixed — a window blur no longer hides the drag overlay mid-drag (2026-12-01)
- The `overlay-target` drag overlay listened to the window's `blur` on top of core's page-drag watcher, so a blur during
  a live drag removed the overlay while core still counted the drag — it didn't come back for that drag. Removed: core
  ends the drag (drop, dragend, leaving the window, Escape, the dragover heartbeat).

### Fixed — the indicator drawer ✕ follows the store's icons (2026-12-01)
- The drawer's close button was drawn with the indicator as icon host, which has no `icons` / `renderIconCallback`;
  it now draws with the bound store's (`store.icons.close`, `window.components.icons['web-dropzone.close']`) and
  repaints when they change.

### Fixed — a `<label>` reaches the selector; the validity bubble has an anchor again (2026-11-30)
- A `<label for>` / wrapping `<label>` click focuses the selector and opens the file picker, like a native
  `<input type="file">`. On a card, the hidden file input takes the focus. The label text (or the host's `aria-label`)
  becomes the control's accessible name; an unlabelled one keeps its own name, and the card input's prompt
  `aria-labelledby` comes back. A disabled host ignores the label (core 1.0.0-rc29, SPEC §6.6 "Labels"). A compact
  dropzone with files anchors on its summary line, so there a label click opens the files popover.
- `getValidityAnchor()` returned `undefined` in bulk mode (the default): the selector renders inside the managed
  `<web-dropzone-picker>`'s shadow root, which the lookup never searched. Where it did match (structural mode), it
  returned the `.dz__dropzone` wrapper rather than the button, because it went by document order. It now searches the
  managed satellites too and picks the button, then the summary line, then the card. The validity bubble sits on the
  selector.

### Changed — focus marks readable with any primary (base-css-variables 2.3.0) (2026-11-29)
- New `--dz-focus-color` (= `--base-focused-outline-color`, else the contract's formula on `--dz-accent-color`: the
  accent moved toward white / black just far enough for 3:1, so a navy primary's dark-mode ring goes from ~1.3:1 to
  ~5.8:1) + `--dz-focus-outline` / `--dz-focus-outline-offset`. Every keyboard-focus mark draws with it instead of the
  raw accent: buttons, the card (`:focus-within`), the summary line, the indicator chip, the badge ✕ ring
  (`--dz-badge-remove-box-shadow-focus`, was 50% accent) and the sheet close (`--dz-sheet-close-focus-color` unset →
  `--km-sheet-close-focus-color` → `--dz-focus-color`).
- `<web-dropzone-progress>`'s Pause / Resume / Cancel / Retry all buttons get the same `:focus-visible` mark (were the
  browser default).
- `@keenmate/base-css-variables` devDependency `^2.3.0`.

### Fixed — removing a file from the open compact popover closed it (2026-11-28)
- A row ✕ in the open compact popover (built-in or a custom `data-dz-action="remove"`) removed the file but closed the
  popover on its next placement: the summary line — the popover's anchor — was rebuilt on every file change, so core
  `createPopover()` saw its reference removed (`'reference-removed'`). The built-in summary line is now patched in
  place (text, icon, disabled state); a re-rendered custom `renderSummaryCallback` line re-anchors the open popover.
  Removing the last file still closes it.

### Fixed — `renderFileItemCallback` reaches the popover rows (`isInPopover: true`) (2026-11-28)
- The compact popover's rows went straight to the built-in row, so `renderFileItemCallback` never ran with
  `isInPopover: true`. Popover rows (open, rebuild, per-tick patch) now run it with `isInPopover: true`; the result
  fills one full-width cell of `<tr class="dz__popover-row dz__popover-row--custom" data-file-id>` (a `<tr>` result is
  the row itself; `null` = the built-in compact row, `false` = no row). Row ✕ / Cancel / Pause / Retry buttons
  (`data-dz-action`) work there like in the list. Without a callback nothing changes.

### Added — the sheet close button follows `icons` (core 1.0.0-rc28 `createSheetHeader({ host })`) (2026-11-28)
- The phone sheets' ✕ (popover sheet, indicator drawer) is the icon `close` (core `renderIcon`): `el.icons` / `window.components.icons` / the icon hooks replace it;
  unset → the same built-in ✕ as before (the `--*-sheet-close-icon` variable still applies).

### Added — `renderLoadingCallback` ctx gets `labels` / `isReadonly` / `isDisabled` (core 1.0.0-rc28) (2026-11-28)
- The loader hook (instance and page-wide `window.components.renderLoadingCallback`) now receives the same render state as
  every other render callback: `ctx.labels.text(key)` / `.html(key)`, `ctx.isReadonly`, `ctx.isDisabled` (the effective
  state). Core `renderLoader()` requires them (core decision 7 of the final audit).

### Internal — core 1.0.0-rc28 option renames (rulebook D-NC-26 revised) (2026-11-28)
- Core option fields renamed in core rc28 (`on*` = an event, `*Callback` = the component relies on it): `createPopover` `onClose`, `observePageDrag` `onDropActiveChange`, `animateOut` `afterExitCallback`. No behaviour change.

### Fixed — `previewUrl` escaped; XSS notice complete (2026-11-28)
- A `previewUrl` from an `uploadFileCallback` result is escaped as an attribute value in the thumbnail / grid
  `<img src>` (a `"` in a server URL broke out of the attribute).
- docs/usage.md "HTML injection (XSS) notice" lists the `icons` map (+ `window.components.icons`), the rolling and
  indicator status-surface render callbacks and `renderLoadingCallback`, and names what is always escaped.
- README / release notes browser floor: Chrome / Edge 123+ (was 119+; `light-dark()` needs 123).
- Internal: `registerComponent()` takes the element classes without the `as unknown as CustomElementConstructor` cast.

### Changed — `@keenmate/base-css-variables` `^2.2.0` (2026-11-27)
- base-css-variables `^2.2.0`: without pure-admin the dropzone now renders at its intended size (the contract's
  `--base-rem` is 10px, was 1rem); the `--base-rem` contract allowance is gone (dropzone never needed one).

### Internal — core `^1.0.0-rc27` (2026-11-27)
- Both packages depend on `@keenmate/web-components-core` `^1.0.0-rc27` (core's renamed verbs; built-in icons draw
  without base-css-variables). The engine's `runAction()` call passes `{ dispatchAction }` (was `{ emitAction }`); no
  other core rename (`notifyListeners`, `notifyOverlayActivated`, `syncTheme()`) was in use. No API change.
- A built-in icon name (`icon="check"`, `fileIcons: { pdf: 'close' }`, …) now draws its glyph on a page without
  `base-variables.css` (core `ICON_CSS` carries the contract SVGs); a page `--base-icon-<name>` still wins. The
  dropzone's own Lucide defaults (`UI_ICONS`, `STATUS_ICONS`, `CANCEL_ICON`, `FILE_TYPE_ICONS`) are markup, not
  built-in-name fallbacks, and stay.

### Internal — repo tooling, docs and housekeeping without an API change (2026-10-27 → 2026-11-27)
- `@keenmate/web-components-devkit` `^1.0.0-rc15` (2026-11-27): the examples accent comes from the devkit registry
  (`kmwc.theme` removed), `kmwc.examples.canonicalOrigin` for link previews, `social.png` (`og:image` /
  `twitter:image`), `kmwc sync` (Makefile image targets, CLAUDE.md block).
- `@keenmate/web-components-devkit` `^1.0.0-rc12` (2026-11-10): the architecture page's store event log writes
  through the kit's `appendLogLine` (a file name is text, no longer parsed as markup), the kit's `mapToEscapedHtml`
  and control-panel CSS replace page-local copies; `@keenmate/web-dropzone` ships `release-notes/`.
- Core `BeforeCallbackResult.isCancelled` → `isRejected` adopted inside the engine (2026-10-27).
- The indicator host's `display: contents` carries the rulebook zero-footprint host marker (C-TC-7, 2026-11-10).
- `/publish`: release-notes wiring (C-PC-11 / C-PC-12, a quiet patch may skip notes), the WIP heading dated in
  canonical form (2026-11-10 / 2026-11-22).
- The Plausible snippet is injected by the Docker build only (2026-10-28).
- The company name is Keenmate (Keenmate s.r.o.) in docs, comments, package `author` fields and the
  `registerComponent` author default (2026-11-10).
- GitHub links `blob/main` → `blob/prod` in both package READMEs and docs (2026-11-22); the localization page's code
  blocks are reference snippets (`data-kmwc-snippet`, 2026-11-21); obsolete `.km-drawer` notes dropped from
  `VALIDATION-NOTES.md` (2026-11-21).

### Changed — the drag overlay takes the theme when it opens, like every core layer (audit G3) (2026-11-27)
- The overlay layer copies the host's theme attributes (`data-theme`, `data-bs-theme`, `data-context-theme`,
  `data-motion`) when the drag starts (core `createLayer`); dropzone's own `MutationObserver` that re-copied them
  while a drag was in progress is gone. A theme flip reaches the next drag's overlay, the same model as every other
  component's layers (grid's reorder ghost, treeview's drop pads). The dropzone itself re-themes live as before.

### Changed — BREAKING (renames, no aliases) — internal verbs per rulebook D-NC-30 (C-NC-16) (2026-11-24)
- `DropzoneEngine` (`@keenmate/web-dropzone-core`) protected renderer hook `applyReorderToRenderer(id, becomingComplete)`
  → **`reconcileRowOrder(id, becomingComplete)`** — a custom renderer subclassing the engine overrides the new name.
- Satellite elements (`<web-dropzone-list>`, `-picker`, `-indicator`, `-progress`): protected
  `emitStoreEvent(name)` → **`dispatchStoreEvent(name)`** (only a subclass sees it).
- `DropzoneEngine` event reporting (rulebook D-NC-30: `notify*` is reserved for a visible user message; firing an
  event is `dispatch*`): the protected `notify(name, detail)` → **`dispatchEngineEvent(name, detail)`**, and the
  `DropzoneEngineHost` contract member `notify(name, detail)` → **`dispatchEngineEvent(name, detail)`** (a custom
  host passed to the engine implements the new name). Not plain `dispatch` — it would read as core's free
  `dispatch()` that the same method calls. The protected per-event helpers follow: `emitAddEvent` / `emitRemoveEvent`
  / `emitChangeEvent` / `emitConfigChangedEvent` / `emitRejectEvent` / `emitRetryEvent` / `emitUploadedEvent` /
  `emitCancelEvent` / `emitDeleteEvent` → **`dispatch*Event`**, `emitFileProgress` / `emitFileStatusChanged` /
  `emitFileUpdated` → **`dispatchFileProgress`** / **`dispatchFileStatusChanged`** / **`dispatchFileUpdated`**.
- Private / module-local renames (no API effect): `sync*` → `reconcile*` (form value, validity, page drag,
  drop-active, drawer closed, remove-button hidden state, row buttons disabled), `#applyCustomStyles` →
  `#reconcileCustomStyles`, `applyPopoverPresentation` → `reconcilePopoverPresentation`, indicator
  `applyPosition` / `applyDrawerMode` → `reconcilePosition` / `reconcileDrawerMode`, status-surface
  `apply*Slot(s)` → `render*Slot(s)`, the list's `applyReorder` → `reconcileRowOrder`.

### Changed — own timers / observers replaced by core helpers (audit (T) items) (2026-11-24)
- Per-file progress throttle (`progressThrottle`): one core `createThrottle` (leading + trailing) per file instead of
  three maps of timestamps / timers / held values; the latest value still flushes on the trailing edge, a changed
  `progressThrottle` remakes the file's throttle.
- `files-change` coalescing: core `createFrameScheduler` instead of an own `requestAnimationFrame` handle.
- The popover's user-resize save (`storage-key`): core `observeElementSize` + `createDebounce` (250 ms, flushed on
  close) instead of an own `ResizeObserver` + `setTimeout`.
- The indicator chip's percent goes through `formatPercent` with the store's `locale`, like every other surface
  (was the raw `${percent}%`).

### Added — icons by name: the `icons` input + `window.components.icons` (core rc26, rulebook C-CA-42) (2026-11-24)
- Every icon the dropzone draws itself has a NAME (`DEFAULT_ICONS`, exported with the `DropzoneIconName` /
  `DropzoneIcons` types): `prompt`, `overlay`, `summary`, `rowCancel`, `rowRemove`, `rowPause`, `rowResume`,
  `rowRetry`, `statusPending` / `statusPaused` / `statusComplete` / `statusError` / `statusCancelling` /
  `statusCancelled`, `fileImage` / `fileVideo` / `fileAudio` / `filePdf` / `fileDoc` / `fileSpreadsheet` /
  `fileArchive` / `fileCode` / `fileText` / `fileDefault`. None is a core built-in name (the theme's
  `--base-icon-*` glyphs never stand in; map a name to a built-in to use one). Unreplaced, a name draws the same
  Lucide glyph as before (`rowRemove` = `''`: the CSS-masked ✕).
- New input **`icons`** (object or JSON attribute, `toObject({ validate: isIconMap })`): `{ rowRetry: 'fa-solid fa-rotate' }`.
  Core `renderIcon` order: markup → `el.icons` → the page-wide `window.components.icons` (`'web-dropzone.<name>'`, then
  `'<name>'`) → a core built-in → the element's / page-wide `renderIconCallback` → the Lucide default → class list →
  text. An explicit `icon` / `cancel-icon` / `remove-icon` / `overlay-icon` / `fileIcons` value still wins. Bound
  satellites (picker, list, indicator) draw with their store's map.
- The status glyphs, the row Pause / Resume / Retry buttons and the summary icon now go through core `renderIcon` too
  (before: raw markup) — so the maps and the `renderIconCallback`s reach them; `iconsChanged()` (a page-wide map /
  hook change) repaints them in place (`data-dz-icon-name` slots), rows, focus and an open popover kept. The
  indicator chip adopts core `ICON_CSS` and repaints its status icon.
- Changed: the `renderIconCallback`s are now also asked for the dropzone's own names (`statusPending`, `fileText`,
  …) — return `null` for a name that isn't yours. `getFileIcon(file)` returns the category's icon NAME (`fileText`)
  instead of its markup when no override applies (it returns an icon VALUE, drawn through `renderIcon`);
  `DEFAULT_CONFIG.icon` / `.overlayIcon` are the names `prompt` / `overlay`.
- Docs: `docs/usage.md` Icons (the maps-first order) + "Icon names", `ai/custom-rendering.txt`. e2e `icons.spec.ts`
  "icons by name" (defaults, JSON attribute + `el.icons`, page-wide map repaint in a bound list, the store map wins).

### Added — render callbacks get `labels` / `isReadonly` / `isDisabled` and re-run in place when they change (2026-11-24)
- Every render callback's ctx (`DropzoneRenderContext`, the web-treeview / web-multiselect / web-grid / web-editor
  shape) carries `labels` (core `createLabelsView`: `ctx.labels.text(key, params)` / `ctx.labels.html(key, params)` —
  instance `labels` → own / page-wide `translateCallback` → page-wide labels → English), `isReadonly` and
  `isDisabled` (the effective state, a disabled `<fieldset>` included): `renderFileItemCallback`,
  `renderListWrapperCallback`, `renderPromptCallback`, `renderSummaryCallback`,
  `renderRolling{Body,FileInfo,Progress}Callback`, `getFileIconCallback` and the indicator's
  `render{Body,FileInfo,Progress}Callback` (`StatusSurfaceArgs`; on a satellite: its own `labels` over the store's,
  the store's read-only / disabled). `renderLoadingCallback` keeps core's `LoaderRenderContext`.
- A change of `labels`, `locale`, `translateCallback`, the page-wide `window.components.locale`, `read-only` or the
  effective disabled state re-runs them IN PLACE — the files, their upload progress, running uploads and an open
  popover are kept. An element row `renderFileItemCallback` returned is now re-asked on such a change (before, a
  cached element row never saw a labels / state change); returned again, it keeps its identity. An unrelated input
  still doesn't re-run it.
- Fix: **an open compact popover survived no config change** — every in-place re-render (a `labels` / `locale` /
  read-only / disabled / any other input change) wiped it out of the element while it still counted as open. It is
  now kept and re-anchored to the new trigger (closed only when the list appearance no longer has one).
- New exported types: `DropzoneRenderContext`, `DropzoneLabelsView`, `BoundLabelFn` (`createLabelFn(...)` now also
  has `.view`, the same lookup as a core `LabelsView`); `buildStatusSurfaceArgs` takes the render state.
- Docs: `docs/usage.md` "The render ctx", the callback tables, `ai/custom-rendering.txt`, `ai/satellites.txt`,
  `ai/typescript-types.txt`. e2e `render-context.spec.ts` (`test/render-context.html`).

### Changed — the drag overlay's custom CSS comes from core `createLayer({ customStylesOptions })` (2026-11-24)
- The drag overlay's core layer gets the element's `customStyles` / `getCustomStylesCallback` (page-wide +
  instance) through core's `createLayer(host, { customStylesOptions })` (core rc26) — core creates, refreshes
  (with the host's own handle: an instance `customStyles` change while the overlay is open applies at once) and
  destroys it. The element's own extra-root handle set + its hand refresh loops are gone.
- Engine option (both packages): `attachLayerStyles(root)` → **`customStylesOptions`** (core
  `CustomStylesOptions`, the object `<web-dropzone>` gives its own `createCustomStyles`). Engine wiring set by
  the element, added after rc02 and never published — no break.
- e2e `drag-overlay.spec.ts` "two overlays": the synthetic dragover pulse stops before the drop (a pulse after it
  starts a new page drag and re-mounts the overlays — the test was racy).

### Changed — the phone sheets are modal, in core's `.km-sheet` frame (2026-11-24)
- **The compact popover's phone sheet is modal** (core `startModalSession`, rulebook C-CA-19): the page behind is
  `inert`, Tab stays inside the sheet, Escape / the phone Back gesture / the close button close it and focus returns
  to the trigger (the session's `end()` — the hand-written focus return on the close button is gone). Before, only
  Back closed it and Tab walked out into the page. Widening past the phone line while open ends the session (the
  anchored panel is non-modal again).
- **Both phone sheets (popover + indicator drawer) use core's full-screen frame `.km-sheet`** (`SHEET_CHROME_CSS`)
  instead of dz's own `inset: 0` / `100dvw × 100dvh` rules in `sheet.css`: pinned top / inline-start (the keyboard
  inset sizing needs it), safe-area padding, enter animation on the motion tokens. The sheet's background / colour
  stay `--dz-popover-bg` (popover) / `--dz-surface-color` (drawer) / `--dz-text-color-1` (mapped onto core's
  `--_km-sheet-bg` / `--_km-sheet-color`). The popover's sheet is now in the **modal tier** (`--base-z-modal`, 7000);
  `--dz-popover-z-index` / `-width` / `-max-*` / `-min-*` / `-border` / `-border-radius` / `-box-shadow` / `-resize`
  style the anchored panel only (the sheet already ignored all but the z-index). `.dz__popover--sheet` /
  `.dz__indicator-drawer--sheet` stay as hooks.
- e2e `phone-sheet.spec.ts`: frame + tier + `--dz-popover-bg`, page inert + Tab trapped, Escape / Back return focus.

### Changed — BREAKING: built on core `1.0.0-rc26` (the naming release) (2026-11-23)
- Both packages need `@keenmate/web-components-core` **`^1.0.0-rc26`**.
- **BREAKING: `el.setAttributes({ … })` → `el.setProperties({ … })`** on every element (core's inherited batch
  writer, renamed in core rc26; same behaviour, no alias). `el.batch(fn)` is unchanged.
- **The page-drag highlight state is `drop-active`** (core rc26 renamed `armed`; new in this rc, so no alias):
  `highlight-on-page-drag` now sets the `drop-active` attribute + `:state(drop-active)` on `<web-dropzone>` /
  `<web-dropzone-picker>`, `el.isArmed` → **`el.isDropActive`**, token `--dz-dropzone-bg-armed` →
  **`--dz-dropzone-bg-drop-active`** (`:host([drop-active])`). The older entries below still say `armed`.
- The re-exported loader type `RenderLoaderCallback` (new in this rc) is core's **`RenderLoadingCallback`**.
- `el.labels = null` now clears the overrides (back to the defaults, like `undefined`) instead of being refused
  with `input-rejected` (core rc26 `toObject`: null = unset when the row has no default).
- Internal: core renames adopted — `watchPageDrag` → `observePageDrag`, `applyArmedState` → `setDropActiveState`,
  option fields `on*` → `*Callback` (`closeCallback`, `backCallback`, `dismissCallback`, `doneCallback`,
  `changeCallback`), `shouldObserveKeyboardInset` → `shouldFitToVisibleViewport`, `createStateStore` `getConfig()`
  (both packages).
- Docs, `ai/*.txt`, release notes; e2e `armed.spec.ts` / `test/armed.html` → `drop-active.spec.ts` /
  `test/drop-active.html`.

### Changed — BREAKING: label templates read the text's context (`{ctx.*}`, `ctx.count`) (2026-11-23)
- **BREAKING: every dynamic label passes its text spot's context as `{ ctx }`** (core rc25 dotted-path labels,
  rulebook D-NC-24) — templates read `{ctx.<path>}`, numbers locale-formatted; a `translateCallback` gets the context
  raw as `params.ctx`. The dropzone has no text callbacks, so each spot gets a small exported typed context (both
  packages): `FileLabelContext` (`name`, `size`, `type` — row buttons + action-item texts, `errors.duplicate`,
  `ariaLabels.announceRemoved`), `RejectedFileLabelContext` (+ `reason`), `StatusLabelContext` (`status`,
  `statusName` — `ariaLabels.status`), `FileCountLabelContext` (`count`), `SummaryLabelContext` (`count`, `size`,
  `bytes`), `SizeLimitLabelContext` (`size`, `bytes`, `left?`, `leftBytes?`), `CountLimitLabelContext` (`count` = the
  limit, `left?`), `ProgressCountsLabelContext` (`completed`, `total`, `uploadedSize`, `totalSize`, `count` = `total`),
  `UploadResultLabelContext` (`done`, `failed`, `count` = `done + failed`). No aliases for `{name}` / `{count}` /
  `{size}` / `{status}` (→ `{ctx.statusName}`) / `{left}` / `{completed}` / `{total}` / `{uploadedSize}` /
  `{totalSize}` / `{reason}` / `{done}` / `{failed}`.
- **`ctx.count` = the number the text's noun agrees with** (for an i18n library's plurals:
  `i18next.t(key, { ...params, count: params.ctx?.count })`); the dropzone never pluralizes. **BREAKING:** the
  singular keys are removed — `labels.fileCountOne`, `errors.maxFileCountOne`, `errors.minFileCountOne`,
  `ariaLabels.announceAddedOne`, `ariaLabels.announceUploadDoneOne` — and with them `countLabel()` / `CountedLabelKey`.
  `LabelVars` → `LabelParams` (`{ ctx }`); new `fileLabelContext(file)`.
- **English defaults put no plural noun after a number:** `labels.summary` `{count} file(s), {size}` →
  `Files: {ctx.count}, {ctx.size}`; `labels.filesChosen` → `Files chosen: {ctx.count}`; `labels.fileCount` →
  `Files: {ctx.count}`; `ariaLabels.showQueue` / `tooltips.showQueue` → `Show all files ({ctx.count})`;
  `labels.limitMaxFileCount(Left)` / `limitMinFileCount` → `files: up to {ctx.count}` (`· {ctx.left} left`) /
  `files: at least {ctx.count}`; `errors.maxFileCount` → `Too many files. Maximum: {ctx.count}`;
  `errors.minFileCount` → `Too few files. Minimum: {ctx.count}`; `ariaLabels.announceAdded` →
  `Files added: {ctx.count}`; `ariaLabels.announceUploadDone` → `Upload complete. Files: {ctx.count}`;
  `ariaLabels.announceUploadFailed` → `Uploaded: {ctx.done}, failed: {ctx.failed}`.
- Docs: usage guide labels table (context per key) + the `{ctx.*}` rule, accessibility guide, `ai/*.txt`, README
  What's New, release notes; example pages DC10 / DC-announce / LO02 / LO03 / LO05 updated; unit + e2e tests.
- `examples-localization.html`: LO03 shows the real i18next setup (`labels.summary_one` / `_few` / `_other`) and the
  generic bridge (`i18next.exists(key, options) ? i18next.t(key, options) : null`, `options.count = params.ctx?.count`;
  the page picks the same Slovak forms with `Intl.PluralRules`); new LO07 — a Czech file count from the element's
  own `translateCallback` (1 soubor / 3 soubory / 5 souborů); the LO02 Czech dictionary drops `soubor(ů)`.

### Added (`required`, rulebook C-CA-41, 2026-11-22)
- `required` / `el.isRequired` (`toBool('presence')`, reflects) on `<web-dropzone>`: no file selected →
  `validity.valueMissing` with the new `errors.required` label ("Add a file."), so the form refuses to submit.
  Core (`refreshRequired`, SPEC §6.6) sets `aria-required` on the internals and `:state(required)`; read-only /
  disabled (incl. a disabled `<fieldset>`) are never missing. Empty = no file (what the form would submit).
  Re-evaluated on every add / remove / clear, form reset and input change. The validation bubble anchors on the
  visible selector (button / minimal / native button, the compact summary line, else the drop card).
- `max-file-count`: more files than the cap (only possible when it is lowered after files were added — adds past
  it stay rejected) → `validity.rangeOverflow` with the existing `errors.maxFileCount(One)` label.
- Example `examples-form.html` FI06 "Required + validation"; e2e `required.spec.ts` (`test/required.html`).

### Changed — BREAKING (`min-file-count` validity flag, 2026-11-22)
- `min-file-count` sets `validity.rangeUnderflow` (was `valueMissing`) and only while at least one file is
  selected: an EMPTY dropzone without `required` is now valid (like native min rules skip an empty field). An app
  reading `validity.valueMissing` for the min rule must read `rangeUnderflow`; `min-file-count="1"` meaning
  "required" becomes `required`. Message unchanged (`errors.minFileCount(One)`).
- The count rules no longer apply while read-only / disabled (native: barred from constraint validation).
- The element sets validity only through core `setValidityFlag` (no direct `internals.setValidity`), so the count
  flags and core's `valueMissing` never clear each other.

### Internal — base-variables sweep (C-BV-3 / C-BV-6 / C-BV-9) (2026-11-22)
- `packages/web-dropzone/component-variables.manifest.json`: the 22 unset-by-design knobs are marked `"input": true` —
  the 19 `--dz-sheet-*` sheet-chrome overrides (mapped onto core's `--_km-sheet-*` with no fallback, so the page-wide
  `--km-sheet-*` still reaches them) and `--dz-rem` / `--dz-font-family` / `--dz-file-list-max-height` (each falls
  back in the rule, so a value on `<web-dropzone>` reaches every satellite). The VALIDATION-NOTES `C-BV-6` entry is
  dropped — the manifest marker replaces it. No CSS change, no visual change.

### Changed — BREAKING (engine settings one way, rulebook C-CA-39, 2026-11-21)

Every Keenmate public engine takes settings the same way: `new DropzoneEngine(target, options)` (missing keys
from `DEFAULT_CONFIG`) → `engine.setOptions(partial)` → `engine.getOptions()`. No aliases.

| Before | After |
|---|---|
| `engine.updateConfig(partial)` (returned `true`) | `engine.setOptions(partial)` (returns nothing) — merges into the current options, re-renders in place |
| `engine.getConfig()` | `engine.getOptions()` — the merged options, read-only |
| `el.controller.getConfig()` / `ctx.controller.getConfig()` (`DropzoneController`) | `controller.getOptions()` |
| type `DropzoneConfig` (`@keenmate/web-dropzone-core`, re-exported by `@keenmate/web-dropzone`) | `DropzoneEngineOptions` — the engine's settings type (constructor `options`, `setOptions(partial: Partial<DropzoneEngineOptions>)`, `getOptions(): Readonly<DropzoneEngineOptions>`); no alias. The element config types (`DropzoneElementConfig`, `SatelliteElementConfig`, …) keep their names |

### Changed (file-type icons through core `renderIcon`, 2026-11-22)

- `fileIcons` values and `getFileIconCallback` results are now drawn by core `renderIcon`, like every other icon
  input: besides markup (unchanged — still inserted raw, the first rule) they accept a built-in icon name, a name
  the element's / page-wide `renderIconCallback` maps (ctx `{ file }`), and an icon-font class list
  (`{ pdf: 'fa-solid fa-file-pdf' }` → `<i class="dz__icon fa-solid fa-file-pdf">`); anything else is escaped
  text (an emoji looks the same; a plain ASCII word is now read as a class list). The built-in category icons
  stay inline SVG. File-type icons repaint in place when `window.components.renderIconCallback` changes (store
  rows, open popover, bound `<web-dropzone-list>`). `getFileIcon()` still returns the resolved value — draw it
  with core `renderIcon` for the same result.

### Added (icons repaint, rulebook C-CA-40, 2026-11-22)

- Changing the page-wide `window.components.renderIconCallback` after the dropzone rendered repaints its icons
  in place (core `iconsChanged()`): the prompt icon, the row Cancel / Remove buttons (inline list + open
  popover) and the bound satellites (`<web-dropzone-picker>` icon, `<web-dropzone-list>` rows) — files, scroll,
  focus and the open popover are kept. The drag overlay reads the hook on its next build.

### Added (`locale` input, rulebook C-CA-38, 2026-11-21)

- **`locale` input (attribute + property)** — BCP-47 locale for the numbers the dropzone formats: file sizes
  (rows, summary, popover size column + totals, limits line, progress counts, the size validation messages),
  the progress percents (per-file `12,5%`, overall `40%` — the number through core `formatNumber`, same
  fraction digits as before, a plain `%` sign; `en` output unchanged) and the `{count}` numbers in labels (`translateCallback` gets it as `ctx.locale`). Unset (or `auto`) = the
  page-wide `window.components.locale`, else the browser — as before. Live. Bound satellites follow their
  store's `locale`. UI strings stay `labels`.
- **`@keenmate/web-dropzone-core`:** `DropzoneEngineOptions.locale` — the same option on a standalone
  `DropzoneEngine` (default from `DEFAULT_CONFIG.locale`, unset; `setOptions({ locale })` re-renders);
  `formatFileSize(bytes, locale?)` takes an optional locale; new `formatPercent(value, fractionDigits, locale?)`; `createLabelFn(…, getLocale?)` a fourth
  argument; `ValidationConfig.locale`.
- `examples-localization.html` LO05 shows the element `locale` next to the page locale.

### Docs — localization page (2026-11-21)

- `examples-localization.html` — the shared localization page (LO01–LO06: instance `labels`, page-wide
  dictionary, `translateCallback` (own → page-wide), the `ariaLabels.prompt` twin following `labels.prompt`,
  file sizes in the page locale, `shouldEscapeLabels` (one line: does not apply — dropzone labels are text)); the
  `file-reject` validation messages (`errors.*`) translate on the page. Smoke test in `e2e/examples.spec.ts`.

### Changed (public engine, one source of defaults, 2026-11-21)

- **`DEFAULT_CONFIG` is the one source of the defaults** (rulebook C-CA-37): `<web-dropzone>`'s input rows
  (and `<web-dropzone-list>`'s `grid-layout` / `grid-status`) read their `default` from
  `@keenmate/web-dropzone-core`'s `DEFAULT_CONFIG` instead of repeating the literals, so a standalone
  `DropzoneEngine` and the element can't drift. `DEFAULT_CONFIG` gains `gridLayout: 'uniform'`,
  `gridStatus: 'badge'` and `rollingRotation: 'slide-in'` (the values the element and the renderers
  already used). No value changed.
- **Docs: "Quick start — build your own UI"** in the `@keenmate/web-dropzone-core` README — what `DropzoneEngine` does,
  what you draw, a minimal example, and the table of the element hooks / settings the engine takes
  (`labels`, `translateCallback`, `renderIconCallback`, …).

### Added (icons, core rc25 `renderIcon`, 2026-11-20)

- **`renderIconCallback(name, ctx)`** — the element's own icon hook (property-only, live) for the icon
  inputs `icon`, `cancel-icon`, `remove-icon`, `overlay-icon` (and a bound picker satellite's `icon`;
  satellites draw with their store's hook). Asked after markup and the built-in names, before the page-wide
  `window.components.renderIconCallback` — one dropzone on a page needs no page setup. `ctx`:
  `{ component, element, prefix: 'dz' }` + `{ file }` on a row Cancel / Remove button. Return markup
  (raw — NOT sanitized), or `null` / `undefined` = not mine.
- A `.dz__icon` rule (`flex: none`, sized by the surrounding font) so an icon-font `<i>` sits like the
  masked glyph.

### Added (instance `translateCallback`, 2026-11-20)

- **`translateCallback(ctx)`** — the element's own translation hook (property-only, live), the instance
  twin of `window.components.locale.translateCallback` (same `{ component, key, template, params, locale }`
  ctx): asked for every label key the instance `labels` did not set, before the page-wide one; `null` /
  `undefined` = not mine. Bound satellites ask their store's; a standalone `DropzoneEngine` takes it as
  `config.translateCallback`. Changing it re-renders the labels (and the validity message).

### Fixed (validation messages translated, 2026-11-20)

- The per-file validation errors `errors.maxFileSize`, `errors.minFileSize`, `errors.fileType`
  (`validation.error` in `file-reject`, the rejection announcement) now go through the same label lookup
  as every other dropzone text — instance `labels` → page dictionary → the element's `translateCallback`
  → the page-wide `translateCallback` → English. Before, both translate callbacks were skipped for them.
  `validateFile(file, config, existing, contextBase?, label?)` takes the bound label function (the
  engine passes its `label`); without it, it keeps the `labels` + page-dictionary lookup.

### Changed (icons, core rc25 `renderIcon`, 2026-11-20)

- **BREAKING (core icon order):** a one-word icon name that is NOT a core built-in (`BUILT_IN_ICON_NAMES`:
  `check`, `close`, `delete`, `download`, …) is no longer masked from `--base-icon-<name>`: unless a
  `renderIconCallback` (the element's, then the page-wide one) answers it, it renders as an icon-font
  `<i class="dz__icon <name>" aria-hidden="true">`. `remove-icon="trash"` + `--base-icon-trash` →
  use a built-in name (`remove-icon="delete"`, restyled through `--base-icon-delete`), markup, or a
  `renderIconCallback` that returns the markup. Built-in names are never sent to a hook.

### Changed (label keys `<elementType>.<name>`, core rc25 `/locale`, 2026-11-19)

- **BREAKING: every `labels` key is renamed to a flat `<elementType>.<name>`** (core `/locale`, rulebook
  D-NC-24). The element type says where the text is shown: `buttons` (visible caption), `tooltips`
  (`title`), `ariaLabels` (screen-reader only: `aria-label`, live announcements), `headers`, `labels`
  (other visible text), `messages` (empty state / progress), `errors` (validation / failure). A text
  that fed two surfaces is split into two keys with the same English default — set both when
  translating. English defaults are unchanged. Old keys are ignored (no aliases).
- **One text, one key — an element with visible text is named by it** (rulebook D-NC-24): the card's
  file input is named by the visible prompt text (`aria-labelledby` → `labels.prompt`, no `aria-label`;
  a `renderPromptCallback` that replaces / hides the prompt falls back to `ariaLabels.prompt`), and the
  indicator drawer dialog by its visible title (`aria-labelledby` → `headers.indicator`). **BREAKING:
  `ariaLabels.indicatorQueue` is removed** (the drawer's accessible name is now "Uploads", its title —
  was "Upload queue"). `ariaLabels.*` stays only where nothing visible names the element (icon-only
  buttons, the `+N` / `−` badges, status glyphs, the chip / summary line, announcements).
- **Twin fallback (core):** an `ariaLabels.<name>` / `tooltips.<name>` nobody set follows a customized
  sibling with the same `<name>` — translating `labels.prompt` also names the icon-only minimal button
  (`ariaLabels.prompt`), translating `buttons.showMore` also the `+N` badge (`ariaLabels.showMore`),
  `ariaLabels.pauseFile` ↔ `tooltips.pauseFile`, … Setting a key always wins.
- **BREAKING: page-wide labels are ONE flat dictionary of full keys** —
  `window.components.locale.labels = { 'web-dropzone.buttons.selectFiles': '…' }` (was
  `labels: { 'web-dropzone': { selectFiles: '…' } }`); a satellite-only entry is prefixed by the
  satellite's tag (`'web-dropzone-indicator.headers.indicator'`). The instance `labels` takes the short
  key (`buttons.selectFiles`) or the full key (`web-dropzone.buttons.selectFiles`).
- **BREAKING: `formatLabelCallback` → `translateCallback({ component, key, template, params, locale })`**
  (core): `key` is the FULL key (`web-dropzone.ariaLabels.announceAdded`); return the text, or `null` /
  `undefined` = not mine. Never asked for a key the instance set in its own `labels`.
- New key `ariaLabels.uploading` — the indicator upload loader's accessible name (was the
  `statusUploading` status name).
- New type `DropzoneLabelOverrides` (the `labels` input: short and / or full keys).

| Old key | New key(s) |
|---|---|
| `prompt` | `labels.prompt` (card text; names the card input) + `ariaLabels.prompt` (icon-only minimal button; a custom / hidden card prompt) |
| `hint` / `dragActive` / `noFileChosen` / `filesChosen` / `overlay` | `labels.hint` / `labels.dragActive` / `labels.noFileChosen` / `labels.filesChosen` / `labels.overlay` |
| `selectFiles` | `buttons.selectFiles` |
| `statusPending` … `statusCancelled`, `cancelTimeout` | `labels.statusPending` … `labels.statusCancelled`, `labels.cancelTimeout` |
| `statusAria` | `ariaLabels.status` |
| `cancelling` | `messages.cancelling` |
| `pauseFile` / `resumeFile` / `retryFile` / `cancelFile` | `ariaLabels.<same>` + `tooltips.<same>` |
| `removeFile` | `ariaLabels.removeFile` |
| `pauseAll` / `resumeAll` / `retryAll` / `cancelAll` / `addMore` / `clearAll` | `buttons.<same>` |
| `noData` | `messages.noData` |
| `summary` / `fileCount` / `fileCountOne` / `unknownType` | `labels.<same>` |
| `viewFiles` | `ariaLabels.viewFiles` |
| `showMore` / `showLess` | `buttons.<same>` (text toggle) + `ariaLabels.<same>` (`+N` / `−` badge) |
| `showQueue` | `ariaLabels.showQueue` + `tooltips.showQueue` |
| `limitMaxFileSize` … `limitMinFileCount` (7 keys) | `labels.<same>` |
| `progressCounts` / `progressPaused` / `progressFailed` | `messages.<same>` |
| `indicatorTitle` | `headers.indicator` |
| `indicatorIdle` / `indicatorFailed` / `indicatorUploading` / `indicatorPaused` / `indicatorQueued` / `indicatorDone` | `messages.<same>` |
| `indicatorStatus` / `close` | `ariaLabels.<same>` |
| `indicatorQueue` | removed — the drawer is named by its title (`headers.indicator`) |
| `errorMaxFileSize` / `errorMinFileSize` / `errorFileType` / `errorRejected` / `errorMaxFileCount(One)` / `errorDuplicate` / `errorMaxTotalSize` / `errorUpload` / `errorMinFileCount(One)` | `errors.maxFileSize` / `errors.minFileSize` / `errors.fileType` / `errors.rejected` / `errors.maxFileCount(One)` / `errors.duplicate` / `errors.maxTotalSize` / `errors.upload` / `errors.minFileCount(One)` |
| `announceAdded(One)` / `announceRejected` / `announceUploadDone(One)` / `announceUploadFailed` / `announceRemoved` | `ariaLabels.<same>` |

### Changed (scroll across a DOM move, sheet header, examples, 2026-11-18)

- **Fixed: a scrolled file list keeps its position across a DOM move** (core `keepScrollAcrossMove`, SPEC
  §12.31) — `<web-dropzone>` (list, files-inside, popover rows), `<web-dropzone-list>` and the indicator
  drawer's body. The list satellite also keeps its list wrapper (the scroll container) when it re-renders,
  so adding a file no longer jumps a scrolled list back to the top.
- The indicator drawer's header is built by core `createSheetHeader()` (same classes, `dz__indicator-drawer-*`
  hooks kept; the bar is now a `<div>`, was a `<header>`). The compact popover keeps its own header: it is
  shared by the anchored panel and the phone sheet and holds the count + actions.
- Examples: DC18 page-wide labels + screen-reader announcements, DC19 icon names, VA08 `action` event +
  `beforeActionCallback`, DO05 overlay styling (`--dz-overlay-*` + `custom-styles`), SR08 `null` / `false`
  from a render callback.
- The variable manifest lists `--base-z-popover` (read since the z-tier change).

### Changed (render callbacks read by core `renderSlot`, 2026-11-18)

- **Every content-returning `render*Callback` reads its result the core way** (`renderSlot` /
  `renderSlotHtml`, SPEC §12.35): a **string** = HTML; a **Node** = mounted; **`null` / `undefined`** = the
  built-in rendering; **`false`** = hidden. Covers `renderFileItemCallback`, `renderListWrapperCallback`,
  `renderPromptCallback`, `renderSummaryCallback`, `renderRolling{Body,FileInfo,Progress}Callback` and the
  indicator's `render{Body,FileInfo,Progress}Callback`; their return type is the new exported
  `RenderCallbackResult` (`StatusSurfaceResult` is now an alias of it).
- **BREAKING: `renderFileItemCallback` returning `null` / `undefined`** now renders the built-in row (it
  rendered nothing in the inline list and threw in the popover); return **`false`** for "no row".
  `renderPromptCallback` / `renderListWrapperCallback` returning `null` used to throw / print `null` — now
  the built-in prompt / the plain rows; `false` = no prompt / the list hidden.
- **Visible: `renderSummaryCallback` returning an element mounts it** (listeners survive; it used to be
  serialized through `outerHTML`); an unchanged string isn't rewritten.
- `false` from a status-surface part (rolling / indicator) now also empties the slot (it used to keep the old
  content behind `hidden`); a rolling file-info / progress slot returning to `null` after a custom result shows
  the row's own name / bar again (it used to keep the custom content).
- Internal: one rolling renderer (`renderRollingSurface`) for `<web-dropzone>` and `<web-dropzone-list>` (the
  two copies are gone); the satellite's front row now gets the store's labels / icons / disabled state.

### Changed (icons through core `renderIcon`, 2026-11-17)

- **BREAKING (visible): the icon inputs `icon`, `cancel-icon`, `remove-icon`, `overlay-icon`** (and
  `<web-dropzone-picker icon>`) follow core's one icon rule. Markup (a value starting with `<`: `<svg>`,
  `<img>`, `<i class="…">`) is inserted raw as before; an ASCII name (`upload`, `trash-2`) is now a glyph
  masked from the `--base-icon-<name>` token in `currentColor` (`<span class="km-icon dz__icon
  dz__icon--<name>">`; it used to show the word); anything else (an emoji, `1 < 2`) is escaped text (it
  used to be inserted as HTML). Core `ICON_CSS` is adopted in every root an icon renders in: the
  element's shadow root, the picker / list satellites, the popover's root and the drag-overlay layer.

### Added (buttons through core `/actions`, 2026-11-17)

- **`action` event + `beforeActionCallback`** on `<web-dropzone>` — every built-in button is a core
  action item and runs through core `runAction`: `beforeActionCallback` (`false` cancels everything) →
  item `onClick` → the built-in → the `action` event (`onAction` twin), a notification after the fact,
  like every Keenmate component. Actions: row `remove` / `cancel` / `pause` / `resume` / `retry`
  (`source: 'row-toolbar'`, `file` in the detail), bulk `pause-all` / `resume-all` / `cancel-all` /
  `retry-all` / `clear` / `add-more` (`source: 'toolbar'`); `files` is the state the built-in left.
  The buttons of a bound `<web-dropzone-list>` / `<web-dropzone-progress>` route through the store,
  so their `action` fires on `<web-dropzone>` too. Additive: `file-remove`, `file-cancel`,
  `file-retry`, … still fire, and the built-ins still ask `beforeFilesRemoveCallback` /
  `beforeFilesCancelCallback`. Headless: `DropzoneEngine.activateAction(request)`; new types
  `DropzoneAction`, `DropzoneActionContext`, `DropzoneActionItem`, `DropzoneActionEventDetail`,
  `DropzoneActionRequest`.

### Added (screen-reader announcements, 2026-11-17)

- **Announcements through core `announce()`** (the page's one shared polite live region): files
  added — ONE message per drop / pick ("3 files added"), each rejected file ("bad.png was rejected:
  File type not accepted", in the same message), a finished upload batch ("Upload complete: 2 files"
  / "1 uploaded, 1 failed"), a file removed by the user ("a.txt removed"). Upload progress is not
  announced. New labels `announceAdded(One)`, `announceRejected`, `announceUploadDone(One)`,
  `announceUploadFailed`, `announceRemoved` (numbers raw — core formats them, a page-wide
  `formatLabelCallback` gets the number); a label set to `''` silences that announcement.

### Changed (core adoption, 2026-11-17)

Needs `@keenmate/web-components-core` `^1.0.0-rc25`.

- **Page-wide file drag through core `watchPageDrag` / `applyArmedState`** — the `armed` state
  (`highlight-on-page-drag`) on `<web-dropzone>` / `<web-dropzone-picker>` and the drag overlay
  (`overlay-target`) follow core's one shared page watcher (drop, Escape, leaving the window,
  the dragover heartbeat). The private `page-file-drag.ts` tracker, the overlay's own document /
  window listeners, heartbeat timer and the `dz:overlay-drag-ended` sibling signal are gone —
  every overlay on the page ends together because they share the watcher.
- **The drag overlay is a core layer (`createLayer`)** — instead of a `<div>` on `<body>` with
  every style copied inline, it renders in its own shadow root carrying the component
  stylesheet, in the overlay container (`<body>`, or the open modal `<dialog>` the dropzone sits
  in, so a modal no longer covers it), with the host's theme. Hover look and fade-in are CSS
  (`.dz__overlay--hover`, `dz-overlay-fade-in`). **BREAKING:** the drag overlay is a core layer:
  page CSS no longer reaches `.dz__overlay`; style it with `--dz-overlay-*` or `customStyles`.
  The `--dz-overlay-*` values set on the dropzone are carried over through core's `createLayer`
  `cssVars` (re-read on a theme change); the dropzone's `customStyles` / `getCustomStylesCallback`
  (page-wide `window.components['web-dropzone']` and instance) are written into the layer's shadow
  root as well (core `createCustomStyles` with `shouldShareLayers: false`), live while it's open.
  `overlay-enter` / `overlay-leave` still pass
  `overlayElement` (now the element inside the layer).
- **New `--dz-overlay-hover-filter` / `-hover-border` / `-hover-shadow`** (were hard-coded
  JS fallbacks). **`--dz-overlay-z-index` defaults to the popover tier**
  `var(--base-z-popover, 7600)` (was `9999`).
- **The indicator's edge drawer is core's `.km-drawer`, with a new `drawer-mode`** —
  `position="right|left|top|bottom"` opens `.km-drawer km-drawer--<side>` (SHEET_CHROME_CSS:
  slide in / out through `animateOut`, safe areas) instead of a panel that joined the overlay
  tree through a dummy `createPopover`. The new `drawer-mode` input (`drawerMode`, reflects)
  picks the session: **`non-modal`** (default — the behaviour so far) runs a core
  `startPanelSession`: the page stays usable, Escape / an outside click / the phone Back
  gesture close it (a click on the indicator itself doesn't); **`modal`** runs a core
  `startModalSession`: a backdrop, the page behind inert, Tab kept inside, Escape / backdrop
  click / Back close it. Focus moves to the Close button on open and back to the chip on close
  (not after an outside click). A change while the drawer is open applies on the next open.
  `position="inline"` stays a drop-down in the overlay tree, and a phone sheet is modal in both
  modes. The drawer's size / colours are unchanged (core's `--_km-sheet-drawer-*` hooks).
- **Phone presentation from core's device classification** — the drawer and the compact popover
  are full-screen sheets on a phone (`resolvePresentation('auto', env)` → `fullscreen`: touch-primary
  with a short side under the tablet line) instead of below a `max-width: 600px` literal, so a
  narrowed desktop window keeps the anchored panel. The sheet CSS keys on
  `.dz__indicator-drawer--sheet` / `.dz__popover--sheet`. The popover sheet runs a core
  `startSheetSession`: the phone Back gesture closes it, the page behind doesn't scroll, the
  keyboard inset is followed (Back used to navigate away). `PHONE_MEDIA_QUERY` /
  `getPhoneMediaQuery()` (internal) are gone.
- **Right-to-left from the inherited direction** — the stylesheet uses logical properties
  (`inset-inline-*`, `padding-inline-*`, `border-inline-*`, logical corner radii,
  `text-align: start / end`) instead of `rtl.css`, whose `:host([dir="rtl"])` rules only matched a
  `dir` on the dropzone itself (a `dir` on an ancestor didn't flip the popover cells, the
  preview remove button, the rolling queue badge…). `rtl.css` is gone.
- **Motion from core** — the own `prefers-reduced-motion` block is gone: core's `MOTION_CSS`
  (adopted by every core element) turns `--base-duration-*` to `0s` for reduced motion and
  `motion="none"`, so the `--dz-transition-*` speeds follow it. `--dz-uploading-pulse-duration`
  is `calc(10 * var(--dz-transition-normal))` (1.5s; it stops with motion — before, only reduced
  motion stopped it). The rolling list's outgoing row goes through core `animateOut` (removed
  when its own keyframe ends — at once with motion off) instead of a fixed 500 ms timer.
- **File ids from core `createId('file')`** (was `file-${Date.now()}-${Math.random()…}`); ids
  stay opaque strings.
- **Labels through core `/locale`** — every UI string resolves per key: the element's `labels` →
  (a satellite) the page-wide labels of its own tag → its store's `labels` →
  `window.components.locale.labels['web-dropzone']` → built-in English, formatted by the page's
  `formatLabelCallback` when set. Assigning `window.components.locale` re-renders every dropzone
  and its satellites live (`localeChanged()`). `formatFileSize()` uses the resolved decimal
  separator (core `formatNumber`: `1,5 MB` for a Czech page — was always `1.5 MB`).
  `resolveLabel` / `createLabelFn` keep their shape (`createLabelFn` takes an optional
  `getHost`); new `pageLabelsFor(tag)` / `LABELS_TAG`.
- **Stacking on core's tiers** — `--dz-popover-z-index` (was `10000`) and the new
  `--dz-indicator-z-index` (the chip, was `100000`) default to the popover tier
  `var(--base-z-popover, 7600)`; the inline drawer uses `--dz-popover-z-index`, the edge drawer
  core's modal tier (was `99999`).
- **`el.controller` is core's `createControllerFacade` and is now frozen** — same members (methods, `isReady`, `hasActiveUploads`, empty answers before the first build); adding or overwriting properties on it no longer sticks (throws in strict mode).
- **Custom Elements Manifest + editor data regenerated** (`custom-elements.json`, `vscode.*-custom-data.json`, `web-types.json`) — no longer list the removed `page-file-drag.ts`; pick up the current inputs, descriptions and `--dz-*` variables.

### Internal — core 1.0.0-rc24 (2026-11-15)
- core `^1.0.0-rc24` (was `^1.0.0-rc22`).
- devDependency `@keenmate/base-css-variables` `^2.0.2` (was `^2.0.1`; 2.0.2 defines `--base-touch-target-min`,
  so the `check:contract` exception for it is gone).

### Internal — devkit 1.0.0-rc14 (2026-11-13)
- **Example pages on `@keenmate/web-components-devkit` `^1.0.0-rc14`** — every hand-written code
  block is a `.code-block[data-language]` (html / js / css), so the kit highlights it at build time
  and adds the Copy button; the `<pre class="code-block">` blocks on the upload and SharePoint pages
  take the same form. The code samples were checked against the current API — nothing was stale.

### Internal — core 1.0.0-rc22 (2026-11-13)
- **Requires `@keenmate/web-components-core` `^1.0.0-rc22`** (was `^1.0.0-rc21`).

### Changed (phone sheet chrome from core, 2026-11-13)

Needs core `SHEET_CHROME_CSS` (needs `@keenmate/web-components-core` `^1.0.0-rc24`).

- **The indicator drawer header and both close buttons are core's shared sheet chrome** — the
  drawer header / title / close and the phone popover's close carry `km-sheet-header` /
  `km-sheet-title` / `km-sheet-close` (a round 44px `--base-touch-target-min` chip with the masked
  `--base-icon-close`, the tap area reaching into the top-trailing corner), the same look as every
  Keenmate sheet. `SHEET_CHROME_CSS` is adopted into the root the panel lives in (shadow root, or the
  document for a light-DOM `container`). The `dz__indicator-drawer-*` / `dz__popover-close` classes
  stay as hooks (the anchored desktop popover still hides its close). Close `aria-label` = `labels.close`.
- **New `--dz-sheet-*` variables** (header-gap, header-padding-block / -inline, header-min-height,
  header-bg, header-border, title-color / -font-size / -font-weight, close-size, close-icon-size,
  close-icon, close-color, close-bg, close-bg-hover, close-border, close-border-radius,
  close-edge-nudge, close-focus-color) — unset by default, mapped onto core's `--_km-sheet-*`;
  page-wide theming is core's `--km-sheet-*` on `:root`.
- **BREAKING:** `--dz-touch-target-min` is removed (use `--dz-sheet-close-size` /
  `--km-sheet-close-size`); dz's own close-chip CSS (`--dz-icon-remove` mask, 2.8rem chip) and the
  drawer header padding / border / title font are gone.

### Added (mounted satellites take their owner's custom CSS, SPEC Q24, 2026-11-13)

Needs core `createCustomStyles({ getOwner })` (`@keenmate/web-components-core` ^1.0.0-rc22).

- **The store's custom CSS now reaches the satellites it mounts** (bulk mode: picker / list /
  progress). Each satellite's shadow root gets, in order: its own page layer → the store's page layer →
  the store's `custom-styles` / `getCustomStylesCallback` → its own `custom-styles`. Live: a change to
  the store's CSS restyles them. The indicator's drawer list takes the **indicator's** CSS the same way.
  A satellite you place yourself (`for="…"`) is unchanged.
- **`satellite.bindToStore(storeEl, owner?)`** — new optional `owner`: the element that mounts and
  owns the satellite; its custom CSS applies to the satellite too. Default none (unchanged).

### Docs (button + popover rule, 2026-11-10)

- **A `button` / `minimal` selector always opens the file dialog** — also with
  `list-appearance="popover"` and files added (today's behaviour, now the documented rule). The
  popover opens from its own summary line / indicator chip; the old FluentUI "button toggles the
  popover" convention is dropped (its dead branch in the legacy engine click handler is removed).
  `docs/usage.md` (Compact Mode) and `docs/accessibility.md` updated.

### Removed — BREAKING (dead input, 2026-11-10)

- **`value-format` attribute / `valueFormat` property / `ValueFormat` type removed** — nothing read
  it (files always submit as `FormData` blobs under `name`). Drop the attribute; no replacement.

### Changed — BREAKING (persisted UI state the core way, SPEC §12.17 / rulebook C-CA-17, 2026-11-09)

Needs core `createStateStore()` (`@keenmate/web-components-core` ^1.0.0-rc21). No compatibility aliases.

- **`persistStateCallback` → `saveStateCallback`.** Same `{ key, state }` ctx (plus `controller` /
  `element`); `state` is the WHOLE `DropzoneState`. `loadStateCallback` and `storage-key` keep their
  names. Set both callbacks; either one alone switches localStorage off.
- **localStorage key `dz-state:<storage-key>` → `km-state:web-dropzone:<storage-key>`** (core's
  default store). Popover sizes saved by earlier versions are not carried over — the popover opens
  at its default size once.
- **Types:** `PersistStateContext` / `LoadStateContext` are removed; the callbacks are typed with
  core's `LoadStateCallback<DropzoneState>` / `SaveStateCallback<DropzoneState>` (re-exported from
  `@keenmate/web-dropzone`). `DropzoneState` stays.
- **The engine's own storage code is gone** (`DropzoneEngine` protected `getStorageKey()` /
  `localStorageKeyFor()` / `loadDropzoneState()` / `saveDropzoneState()`): `<web-dropzone>` makes
  one core state store on the host and injects it via `DropzoneEngineHost.stateStore`; a standalone
  engine / renderer makes its own over its element (protected `stateStore`).

### Changed — BREAKING (core 1.0.0-rc20 / rc21 alignment, 2026-11-09)

Requires `@keenmate/web-components-core` `^1.0.0-rc21` (was `^1.0.0-rc15`). No compatibility aliases.

- **Flat BEM class names** (rulebook C-NC-8 / C-CSS-7: one element level). Every
  `.dz__<block>__<element>` class is now `.dz__<block>-<element>`; modifiers keep `--`:

  | Old | New |
  |---|---|
  | `.dz__file-item__name`, `__status--complete`, … | `.dz__file-item-name`, `.dz__file-item-status--complete`, … |
  | `.dz__preview-item__image`, `__overlay`, … | `.dz__preview-item-image`, `.dz__preview-item-overlay`, … |
  | `.dz__popover__row`, `__header`, `__footer__totals`, … | `.dz__popover-row`, `.dz__popover-header`, `.dz__popover-footer-totals`, … |
  | `.dz__dropzone__input`, `__text`, `__icon`, `__hint`, `__content` | `.dz__dropzone-input`, `.dz__dropzone-text`, … |
  | `.dz__summary__line`, `.dz__indicator__chip`, `.dz__indicator__drawer…`, `.dz__overall-progress__…`, `.dz__rolling__…`, `.dz__overlay__…`, `.dz__progress__…`, `.dz__native__…`, `.dz__button__…`, `.dz__minimal__…`, `.dz__card__action` | `.dz__summary-line`, `.dz__indicator-chip`, `.dz__indicator-drawer…`, `.dz__overall-progress-…`, `.dz__rolling-…`, `.dz__overlay-…`, `.dz__progress-…`, `.dz__native-…`, `.dz__button-…`, `.dz__minimal-…`, `.dz__card-action` |

  127 classes in all; CSS that targets the shadow DOM (`customStyles`, render callbacks) renames
  the same way.
- **Default loader `.dz__loader`** (was `.dz-loader`; core rc18 draws `<prefix>__loader`), inline
  variant `.dz__loader--inline`. The `dz-loader-spin` keyframes and `--dz-loader-*` tokens keep
  their names. The page-wide hook is `window.components.renderLoadingCallback` (core rc18 name).
- **The satellites are core `BlissElement`s** (`<web-dropzone-picker>`, `-list`, `-indicator`,
  `-progress`; SPEC §9, rulebook C-CA-1). Their attributes are input rows, so:
  - an unknown enum value (`position="diagonal"`, `list-appearance="mosaic"`, …) is **refused** —
    a warning, the `input-rejected` event, the previous value kept — instead of falling back to the
    default;
  - the picker's `disabled` is the native presence attribute: `disabled="false"` **disables** it
    (it used to enable a picker on a disabled store). Own `disabled` OR the store's disables it;
  - `for` is also the property **`el.htmlFor`**; changing it re-binds to the new store;
  - every satellite gets core's `ready` attribute / event / `whenReady()`, `defer` + `release()`,
    `destroy()`, `motion`, `theme-source`, `responsive` and a `window.components[tag]` entry;
  - the store-missing warning goes through the logger (`DROPZONE:UI`).
- **Registration:** every tag is defined by core `registerComponent()` in the package entry,
  satellites first. Importing a single module (e.g. `web-component-picker`) no longer defines its
  tag — import the package (as its `exports` already required).
- **Logging prints warnings by default.** The `DROPZONE` bundle was silenced at load, so even core's
  input warnings for dropzone were invisible; it now follows the page-wide
  `window.components.logging` and the `warn` default like every component (SPEC §12.1).
  `window.components['web-dropzone'].logging` is core's control set: `getCategories()` returns the
  bare names `['INIT', 'FILE', 'UI', 'INTERACTION']` (the exported `LOGGING_CATEGORIES` keeps the
  `DROPZONE:` prefix), plus `resetLogging()`. Instances get `el.enableLogging()` / `el.log`.
- **Sizes** (`max-file-size`, `min-file-size`, `max-total-size`) use core `toBytes()`: binary
  units incl. `KiB` / `MiB`; an invalid size (`"lots"`, `"1.5b"`) is refused (`input-rejected`,
  previous value kept) — it used to fall back to `0` (unlimited) silently.
- **`controls` / `item-controls`:** an unknown token refuses the whole value (`input-rejected`,
  previous value kept) on the attribute and the property; unknown tokens used to be dropped silently.
- **Counts are bounded:** `max-file-count`, `min-file-count`, `max-visible-file-count`,
  `progress-throttle`, `sink-completed-delay` refuse negatives; `concurrency` refuses `< 1`.
- **Read-only selectors stay focusable** (SPEC §6.4 native semantics): under `readonly` the card
  input and the button / minimal / native buttons are `aria-disabled="true"` (were `disabled`), so
  Tab reaches them; activating them never opens the file dialog. `disabled` still removes them from
  the tab order.
- **`disabled` disables every control** (SPEC §6.4: no interaction, not focusable), not only the
  selector: the row buttons (pause / resume / retry, cancel, remove — they used to stay clickable and
  remove / cancel files on a disabled dropzone), Show more / less, the rolling queue button, the
  popover and bulk actions, and the summary line (`aria-disabled="true"`, out of the tab order). The
  list, progress strip and indicator chip follow their store's `disabled` the same way. A
  consumer-rendered row button (`renderFileItemCallback`) does nothing while disabled; its remove does
  nothing while read-only. Calls from code still work.
- **`labels` is core `toObject()`** (as in every KeenMate component): `el.labels = null` is refused
  (`input-rejected`, previous value kept) — `el.labels = undefined` (or removing the attribute) goes
  back to the built-in English. Applies to the satellites' `labels` too.
- **`@keenmate/web-dropzone-core`: `parseLabelsAttribute()` removed** — the `labels` JSON attribute
  is parsed by core `toObject()`; validate a labels object with `isLabelsValue()`.
- **Compact popover on core `createPopover()`** (overlay tree): an outside click is decided when
  the click ends, Escape closes it and returns focus to its trigger, and opening another KeenMate
  overlay (a dropdown, a menu) closes it. A detached (moved) dropzone keeps its popover until it is
  back. The old document click / keydown listeners are gone.
- **`DropzoneElementConfig`** lists exactly the `<web-dropzone>` inputs: no `isHeadless` /
  `container` / `hostElement`; unset-by-default inputs are typed `| null`; adds `customStyles`.
- `escapeHtml` (exported by `@keenmate/web-dropzone-core`) is core's: it takes any value (`null` / `undefined`
  → `''`). `packages/web-dropzone-core/src/dom-utils.ts` is gone.

### Changed (indicator drawer in the overlay tree, 2026-11-10)

- **The `<web-dropzone-indicator>` drawer (`role="dialog"`) joins core's overlay tree**, like the
  compact popover (core `createPopover()`, kept mounted, un-anchored): <kbd>Esc</kbd> and a click
  outside close it — the topmost overlay first (one opened from inside the drawer closes before the
  drawer) — and opening another Keenmate overlay (a dropdown, a menu, a popover) closes it. Opening
  moves focus to its Close button; <kbd>Esc</kbd> / Close give focus back to the chip. The chip
  carries `aria-expanded`. A detached indicator closes its drawer. e2e: `satellites-extra.spec.ts`.

### Changed (compact popover on phones, 2026-11-10)

- **On a phone-width viewport (≤ 600px) the compact popover is a full-screen sheet**, like the
  indicator drawer: edge to edge, safe-area padding, no resize handle, and a Close button in its header
  (`.dz__popover-close`, `labels.close`; hidden above the line), which gives focus back to the trigger.
  It is not anchored while it is a sheet and ignores its persisted size (nor saves one); crossing the
  line while open switches between sheet and anchored panel. Desktop is unchanged. e2e:
  `phone-sheet.spec.ts`.
- Internal: the sheet rules and the close-button style are one copy in `css/sheet.css` (`main.css`,
  `overrides` layer) shared by both panels; `indicator.css` now sits in the `component` layer.

### Added (satellite events through core emit(), 2026-11-10)

- **`<web-dropzone-list>` events have `on*` twins**: `summary-activate` → `el.onSummaryActivate`,
  `queue-open` → `el.onQueueOpen` (core `emit()`: the twin runs first with the same detail, then the
  DOM event). Both are declared in the list's `static events`, so they are in the Custom Elements
  Manifest / web-types / VS Code data. Names, bubbling (not composed) and the detail (the bound
  store's `controller` / `element`, no data) are unchanged.
- Internal: `dispatchSatelliteEvent()` → protected `SatelliteElement.emitStoreEvent(name)`.
- e2e: the satellites follow their store's disabled / readonly state (a `<fieldset disabled>` store
  disables list / progress / indicator controls; a read-only store hides the list's Remove and keeps
  the picker adding nothing). Only the picker has its own `disabled` / `readonly` (SPEC §6.4).

### Fixed (drag overlay light / dark, 2026-11-10)

- **The `overlay-target` drag overlay takes the dropzone's color scheme, not the page's.** It is
  mounted on `<body>` (it has to cover any target on the page), outside the host's `dark-mode.css`
  rules, so a dark dropzone on a light page (or the reverse) resolved its `light-dark()` colors
  (e.g. a `light-dark()` `--base-primary-color`) against the page. The overlay now takes the host's
  color scheme (`data-theme` > `data-context-theme` > inherited) and follows it live while shown —
  since core rc25 through the host's theme attributes on the layer and `dark-mode.css` (no inline
  `color-scheme` copy). e2e: `drag-overlay-theme.spec.ts`.

### Changed (popover gap, 2026-11-09)

- **The compact-mode popover opens 4px from its trigger instead of 8px** — the gap is now the page
  token `--base-dropdown-offset` (`@keenmate/base-css-variables` ^2.0.1), the one field → panel gap of
  every KeenMate component; core's anchor reads it on the trigger (no hard-coded offset left). To keep
  the old look: `web-dropzone { --base-dropdown-offset: 8px; }`.

### Added (core alignment, 2026-11-09)

- **Custom CSS, the core way** (`createCustomStyles()`, rulebook C-CA-15) on `<web-dropzone>` and
  every satellite: new `custom-styles` attribute / `customStyles` property next to
  `getCustomStylesCallback` (wins over it), and the **page layer**
  `window.components['web-dropzone'].customStyles` / `.getCustomStylesCallback(ctx)` (per tag:
  `window.components['web-dropzone-picker']`, …) — the instance's own CSS comes after it. An
  `@import` (icon font) is also linked once in the document head. A store's CSS styles its own
  shadow root; the picker / list / progress it mounts have their own (style them through their tag's
  page layer).
- **`<web-dropzone-picker readonly>`** (`el.isReadonly`): adds no files but stays visible and
  focusable; a read-only store makes it read-only too.
- **Typed properties** on every element class (`el.maxFileSize`, `el.htmlFor`, …): interfaces
  `DropzonePickerElementConfig`, `DropzoneListElementConfig`, `DropzoneIndicatorElementConfig`,
  `SatelliteElementConfig` merged into the classes (rulebook C-CA-16).
- **Custom Elements Manifest** for the five tags (`custom-elements.json`, `web-types.json`, VS Code
  data) via core `blissAnalyzerConfig()`, regenerated by the package build.
- The indicator drawer is a full-screen sheet below 600px (safe-area padding, 44px close target);
  drawer and popover lists no longer scroll-chain into the page; `dvh` / `dvw` sizes.
- Values assigned before the elements are defined (e.g. a picker's `uploadMetadata`) are applied by
  core; the satellites' own rescue code is gone.
- The four satellite tags (`web-dropzone-picker`, `-list`, `-indicator`, `-progress`) get a
  `:not(:defined)` rule in the package CSS (`base.css`): light-DOM text is transparent until the element
  upgrades — no display change, no reflow on upgrade. `--dz-preview-item-size` is declared in
  `variables.css`.

### Internal (core alignment, 2026-11-09)

- e2e runs in chromium, firefox and webkit (`playwright.config.ts`); new specs
  `core-alignment.spec.ts`, `pre-upgrade.spec.ts`.
- Shell CSS adopted through core `adoptStyles()` (one constructed sheet per document); satellites
  use core's `createMicrotaskScheduler()`; no private `resolveEnumAttribute` / scheduler / SSR stub.
- Both READMEs follow the rulebook structure, with `docs/` folders; `VALIDATION-NOTES.md` records the
  accepted deviations.

### Fixed (examples, 2026-11-09)

- **Demo:** `examples-display.html` DC15 (now "Disabled / Readonly States") said `disabled="false"`
  turns `disabled` off — it doesn't: `disabled` / `readonly` are presence booleans like a native
  input's (any value, `="false"` included, turns them on). The card now shows a prefilled disabled
  and a prefilled readonly dropzone, and its "Toggle disabled" button sets `el.isDisabled` (it wrote
  a no-op `el.disabled` expando).

### Changed (examples site on the devkit, 2026-11-05)

Repo tooling only — neither published package changes: both `dist/` folders are
byte-identical to the previous build (same file names, UMD globals `WebDropzone` /
`WebDropzoneCore`, `dist/style.css`).

- **`@keenmate/web-components-devkit` ^1.0.0-rc11** runs the examples site (every example page ends with the
  devkit footer). `package.json#kmwc.packages` lists the two published packages, so `kmwc doctor` packs and
  checks `packages/web-dropzone` (component) and `packages/web-dropzone-core` (library) separately. The root
  `package.json#kmwc` describes the renderer (`id: web-dropzone`, prefix `dz`) with
  `library: { shouldBuild: false, entry: packages/web-dropzone/src/index.ts }` — the root
  builds only the site — and `cssVariables` pointing at `packages/web-dropzone/`.
- **Ports from the registry block 12500**: dev 12500, preview 12501, examples image 12510
  (were 12200 and 12310, inside web-daterangepicker's and web-treeview's blocks).
- Root on **Vite 7** (`vite.config.ts` = `defineComponentConfig()`; `vite.examples.config.ts`
  folded in); `playwright.config.ts` = `definePlaywrightConfig()`. Each package pins its
  own `vite ^5.4.21` devDependency so its build stays as published.
- `npm run build` builds core first, then the renderer (which bundles core's `dist/`) —
  `-ws` ran them alphabetically, renderer first.
- **Example pages are devkit fragment pages** with the kit's theme switch (light / dark /
  auto), chapter nav, copy links and Ctrl+K spotlight. Page colours read the kit's
  `--kmwc-*` tokens (tone tints in the new `examples-local.css`); the theme gallery keeps
  its fixed presets. Phone widths (390 / 320 px) no longer scroll sideways. The index is
  `renderExamplesIndex()`; the page groups, the "three modes" intro and both package
  versions are in an intro card. Control persistence keeps its storage keys.
- `examples-shared-toast.js` is loaded as a module, so the built site includes it (the
  toasts 404'd there).
- Removed `examples-chapter-nav.js`, `examples-shared.css`, `plausible-snippet.html` and
  `vite.examples.config.ts`. `Dockerfile`, `nginx.conf`, `Makefile` and `.dockerignore`
  are generated by `kmwc sync`. The two-package targets (`package`, `publish`,
  `publish-rc` …) are in `Makefile.local`.

### Changed (dependencies, 2026-11-01)

- Depends on the published `@keenmate/web-components-core@^1.0.0-rc15` (was the local `file:` link).

### Added (responsive rules, 2026-10-30)

- **Responsive rules** (web-components-core SPEC §6.7): `responsive` (map with two axes —
  `{ device: { mobile|tablet|desktop: partial }, breakpoint: { mobile|tablet|desktop: partial } }`;
  device = touch capability / short side, breakpoint = window width, device wins on the same key;
  property or JSON attribute) and `responsiveCallback` on the element, per tag on
  `window.components['web-dropzone']`, and page-wide on `window.components`. Precedence: page →
  per-tag → instance attributes/properties → instance rules; overrides never reflect. Typed aliases
  **`DropzoneResponsiveMap`** / **`DropzoneResponsiveCallback`** (over the new exported
  **`DropzoneElementConfig`** = `DropzoneConfig` + the element-only `shouldKeepAliveWhenRemoved` /
  `renderLoadingCallback`).
- The `window.components['web-dropzone']` entry is now published through core
  `registerComponent()` — a pre-existing entry object (e.g. per-tag `responsive` set before the
  script loaded) is adopted instead of overwritten, and assigning the per-tag rules re-evaluates the
  live instances. Entry members unchanged.

### Added (armed drop target, 2026-10-30)

- **`highlight-on-page-drag`** (`el.shouldHighlightOnPageDrag`, default `false` — nothing changes
  unless you opt in): while FILES are dragged anywhere over the page, the dropzone is **armed** —
  the host gets the `armed` attribute + `:state(armed)` (`el.isArmed`) and the card takes the new
  token **`--dz-dropzone-bg-armed`** (chains `--base-drop-target-bg`, success 10% light / 20% dark
  standalone); the card under the pointer keeps `--dz-dropzone-bg-active`. Cleared on a drop
  anywhere, when the drag leaves the window (enter/leave counter), on Escape / `dragend`, after a
  silent drag (no `dragover` pulse — Esc on an external drag), and on disconnect. Never armed while
  disabled / read-only; text, link and other non-file drags never arm. One shared page listener set
  for every instance (added with the first opted-in instance, removed with the last).
- **`<web-dropzone-picker>`** takes the same `highlight-on-page-drag` attribute (its own wins, else
  the bound store's setting — so the picker a bulk-mode store mounts follows the store) and the same
  `armed` attribute / `:state(armed)` / `isArmed`.

### Changed — BREAKING (shared loader, 2026-10-29)

- **Upload loaders follow the shared loader contract.** The indicator chip's upload loader is drawn
  by core `renderLoader()` into a `role="status"` container (`aria-label` = `labels.statusUploading`):
  the new store input **`renderLoadingCallback`** (property; `ctx.context` = `'upload'`; may return a
  cleanup, run when the upload run ends), else the page-wide `window.components.renderLoaderCallback`,
  else the default `<span class="dz-loader">`. It replaces the WAAPI `createDropzoneSpinner()` spinner
  in the chip.
- **Removed `createDropzoneSpinner()`** from `@keenmate/web-dropzone-core` and the `@keenmate/web-dropzone`
  re-exports (entry + indicator module). Nothing used it any more; for a loader in a custom render
  callback return the shared CSS loader `<span class="dz-loader">` (`--dz-loader-*` tokens), cached
  outside the callback.
- **Changed (visual):** the card dragged over takes the contract's drop-target look (base rc06,
  success role, told apart from the primary-tinted selection): `--dz-dropzone-bg-active` chains
  `--base-drop-target-bg-active` (success 15% light / 30% dark standalone; was a flat accent 5%) and
  `--dz-dropzone-border-active` is `2px solid var(--base-drop-target-border-color, --dz-success-color)`
  (was the accent).
- **Per-row and summary loaders are CSS only:** the uploading status glyph in list / detailed / grid /
  badges / popover rows and the summary icon is now `<span class="dz-loader dz-loader--inline">`
  (no hook, no `role="status"`); the row gets `aria-busy="true"` while its file uploads.
- **CSS — BREAKING:** new tokens `--dz-loader-icon` / `-rotate` / `-duration` / `-size` (chained to
  `--base-loader-*`) and `--dz-loader-inline-size` (0.75×). **Removed** `--dz-status-spin-duration`
  (→ `--dz-loader-duration`), the `dz-status-spin` keyframe (→ `dz-loader-spin`) and the
  `.dz__indicator__spinner` class (→ `.dz__indicator__loader`). Under reduced motion the uploading-row
  pulse stops (`--dz-uploading-pulse-duration: 0s`), the loader slows (contract: 1.5s).
- `LoaderRenderContext` / `RenderLoaderCallback` types re-exported.
- **Dependency:** requires `@keenmate/base-css-variables` `^2.0.0-rc06`.

### Changed — BREAKING (leftover decisions, round 2)

- **BREAKING** label key `empty` → `noData` (default "No files selected"; `<web-dropzone>` and
  `<web-dropzone-list>`). `labels.noData: ''` now renders no empty-state element at all — `''` = deliberately
  empty, a missing key = English default (every label).
- **BREAKING** `getFile(id)` → `getFileById(id)`, returning `FileState | null` (was `undefined` when
  missing) — element, `controller`, headless `DropzoneEngine`.

### Added (round 2)

- `hasActiveUploads` (element getter + `controller` + headless engine): `true` while any file is pending /
  uploading / paused / cancelling — the app decides about leaving (no built-in prompt); stays accurate while a
  `keep-alive-when-removed` element is detached.
- README "Leaving the page / the view": an app-level `beforeunload` listener, graceful exit
  (`await cancelAll(); destroy()`), an SPA router guard, removal without keep-alive.

### Fixed (round 2)

- The row / popover progress text ("Cancelling…") is inserted escaped like every other label.

### Changed — BREAKING (suite-wide naming unification, v2)

The KeenMate components now share one public-API vocabulary (BlissFramework rulebook D-NC-13..27).
No compatibility aliases. Where an entry further down names an old spelling (`should-sink-completed`,
`files-reject`, `beforeFileCancelCallback`, …), the table below has the final name.

**Lifecycle (web-components-core `BlissElement`)**

| Old | New |
|---|---|
| `ready` fired on every store build (first connect, mode-flip rebuild, re-add after removal) | core `ready`: fired **once**, after the first build (+ `whenReady()`, `isReady`) |
| `data-ready` host attribute (set a frame after connect) | core `ready` attribute + `:state(ready)` (FOUC guard: `web-dropzone:not([ready])`) |
| — | core `defer` attribute / `shouldDefer` + `release()`: hold the first build |
| own `el.destroy()` (destroyed the store; the element rebuilt on reconnect) | core `el.destroy()`: final — aborts uploads, clears the form value, the element stays inert (`isDestroyed`) |
| hand-written `formDisabledCallback` | core `isEffectivelyDisabled` + `disabledChanged()` (same behaviour) |

**Attributes / properties**

| Old | New |
|---|---|
| `el.multiple` / config `isMultipleEnabled` | `el.isMultiple` (attribute `multiple` unchanged) |
| `el.disabled` | `el.isDisabled` (attribute `disabled` — now a plain boolean attribute, reflected; `disabled="false"` means disabled) |
| `el.showThumbnails` / `isShowThumbnailsEnabled` | `el.isThumbnailsShown` (attribute `show-thumbnails` unchanged) |
| `el.filesInside` / `isFilesInsideEnabled` | `el.isFilesInside` (attribute `files-inside` unchanged) |
| `el.autoUpload` / `isAutoUploadEnabled` | `el.shouldAutoUpload` (attribute `auto-upload` unchanged) |
| `uploaded-deletable` / `el.uploadedDeletable` / `isUploadedFileDeletable` | `allow-uploaded-file-removal` / `el.isUploadedFileRemovalAllowed` |
| `should-sink-completed` | `sink-completed` (`el.shouldSinkCompleted`) |
| `reorder-completed-delay` / `reorderCompletedDelay` | `sink-completed-delay` / `sinkCompletedDelay` |
| `should-keep-alive-when-removed` | `keep-alive-when-removed` (`el.shouldKeepAliveWhenRemoved`) |
| `max-visible-files` / `maxVisibleFiles` | `max-visible-file-count` / `maxVisibleFileCount` |
| `mode` / `el.mode` / type `DropzoneMode` | `render-mode` / `el.renderMode` / `DropzoneRenderMode` (bulk / structural / headless — who renders; now also settable as a property) |
| `empty-message` / `emptyMessage` | `labels.noData` |
| `summary-template` / `summaryTemplate` | `labels.summary` |
| `<web-dropzone-picker label hint no-file-chosen-text>` | the picker's own `labels` (`prompt` / `selectFiles`, `hint`, `noFileChosen`) |
| `<web-dropzone-list empty-message>` | the list's own `labels.noData` |
| `<web-dropzone-indicator label>` | the indicator's own `labels.indicatorTitle` / `labels.indicatorIdle` |

**Events / callbacks**

| Old | New |
|---|---|
| `file-upload-complete` / `onFileUploadComplete` / `FileUploadCompleteEventDetail` | `file-upload` / `onFileUpload` / `FileUploadEventDetail` |
| `files-reject` / `onFilesReject` / `FilesRejectEventDetail` | `file-reject` / `onFileReject` / `FileRejectEventDetail` |
| `file-status-change` detail `prevStatus` / `nextStatus` | `oldStatus` / `newStatus` |
| `renderFileItemCallback` ctx `index` | `fileIndex` |
| `beforeFileCancelCallback` / `BeforeFileCancelContext` | `beforeFilesCancelCallback` / `BeforeFilesCancelContext` (batch hooks with `ctx.files` are plural, like `beforeFilesAddCallback` / `beforeFilesRemoveCallback`) |
| validation code `rejected` message "Add rejected by beforeFilesAddCallback" | `labels.errorRejected` ("File rejected") |

`file-remove` = the file left the list locally (row ✕, `removeFile(s)`, Clear all, single-file
replace, mode flip); `file-delete` additionally fires when that file had **server** state (upload
completed, or metadata stashed) — wire the server DELETE there.

### Added (naming unification)

- **`readonly` / `el.isReadonly`** — like a native read-only control: the user can't change the
  selection (no add via click / drop / overlay / Add more, no row Remove, no Clear all), the files
  stay visible and ARE submitted with the form; uploads keep running. Reflected boolean attribute;
  surface modifier `dz__dropzone--readonly`.
- **Every UI string is a `labels` key** (built-in English, `{count}` / `{name}` / `{size}` placeholders):
  `noData`, `summary`, `viewFiles`, `filesChosen`, `fileCount` / `fileCountOne`, `addMore`, `clearAll`,
  `showMore`, `showLess`, `showQueue`, `unknownType`, the popover limits line (`limit*`), the progress
  strip (`progressCounts`, `progressPaused`, `progressFailed`), the indicator (`indicator*`, `close`),
  the validation messages (`errorMaxFileSize`, `errorMinFileSize`, `errorFileType`, `errorRejected`,
  `errorMaxFileCount(One)`, `errorDuplicate`, `errorMaxTotalSize`, `errorUpload`) and the form
  validity message (`errorMinFileCount(One)`). `countLabel()` picks the `…One` variant.
- **Satellite `labels`** — every satellite takes its own `labels` (property or JSON attribute),
  merged per key over its store's `labels`. `resolveLabel()` accepts several sources;
  `parseLabelsAttribute()` exported.

### Fixed (naming unification)

- **`multiple="false"`: a new file replaced the current one silently** — its upload kept running and
  no `file-remove` fired. The replaced file now leaves like a removal: the cancel rule for a running
  upload (signal + `cancel-timeout`, `file-cancel`), then `file-remove` (+ `file-delete`) and
  `change`; an idle one leaves synchronously before the new file's `file-add`. A single-mode batch
  keeps only its first file; the rest are rejected (code `count`) instead of firing `file-add` for
  files that were never added.

### Changed — BREAKING (motion and disabled dimming follow `@keenmate/base-css-variables`)

- **BREAKING** motion uses only the contract's four speeds and easings:
  `--dz-transition-fast|normal|medium|slow` = `var(--base-duration-*, 0.1s|0.15s|0.25s|0.3s)`,
  `--dz-easing-snappy` = `var(--base-ease-standard)`, new `--dz-easing-out` (`--base-ease-out`).
  `--dz-transition-fast` is now 0.1s (was 150ms) and `--dz-transition-normal` 0.15s (was 200ms); the
  150ms hovers / fades read `--dz-transition-normal`, so they keep their timing. If you set
  `--dz-transition-fast` to slow the hovers, set `--dz-transition-normal` instead.
- **Snapped to a speed (toward faster):** progress-fill width 0.2s ease-out → 0.15s (ease-out);
  rolling rotation `--dz-rolling-animation-duration` 0.35s → 0.3s (`--dz-transition-slow`); indicator
  chip 160ms → 0.15s; indicator drawer 240ms slide / 200ms fade → 0.15s; drag-overlay hover 140ms →
  0.1s; overall progress 0.3s (unchanged, now `--dz-transition-slow`). `ease` → the standard easing.
- **Drag overlay on `<body>`:** its fade-in and hover timing come from the host's
  `--dz-transition-normal` / `-fast` and easings (was fixed 150ms / 140ms), so motion off and reduced
  motion reach it.
- **Reduced motion:** `prefers-reduced-motion: reduce` sets `--dz-transition-*` and the uploading-row
  pulse (new `--dz-uploading-pulse-duration`, 1.5s) to `0s`. The status spinners
  (`--dz-status-spin-duration`, 1s; the indicator's 1.1s spinner) keep turning — they show that an
  upload is running. Motion off is CSS only: `--dz-transition-*: 0s`, or `--base-duration-*: 0s`
  page-wide (THEMING.md → Motion).
- **BREAKING** `--dz-disabled-opacity` = `var(--base-disabled-opacity, 0.65)` (was `0.5`). The
  disabled card no longer dims its content a second time (was 0.5 × 0.5).
- **Demo:** `examples-theming.html` used removed contract tokens (`--base-primary-bg[-hover]`,
  `--base-input-background`) — now `--base-elevated-bg` / `--base-hover-bg` / `--base-main-bg`; the
  playground pickers start at the contract defaults.

### Changed — standalone colors follow `@keenmate/base-css-variables`

Without the contract on the page the fallbacks had drifted from it (a `light-dark()` accent with a
lighter `#60a5fa` dark branch, fixed `#2563eb` / `#1d4ed8` hover / pressed, gray-scale text and a
`#1a1a1a` dark surface, `#ef4444` danger, four different shadow alphas). Inputs now fall back to
the contract defaults and derived colors to the contract's formula on the `--dz-*` input, so the
dropzone looks the same with and without the contract, and `--dz-accent-color` alone re-colors its
hover, pressed, tint and text.

- **Accent:** `--dz-accent-color` `#3b82f6` in both modes; hover / active = 15% / 30% toward black
  (light) or white (dark); tint `--dz-accent-color-light(-hover)` 10% / 15% light, 20% / 30% dark
  (was 15% / 22%); `--dz-text-on-accent` black or white by APCA (was always white).
- **Surfaces and text:** new `--dz-main-bg` (`#ffffff` / `#1e293b`); `--dz-background` reads it.
  Text levels 2–4 are mixes of `--dz-text-color-1` (`#334155` / `#f1f5f9`) into it;
  `--dz-text-color-4` now reads `--base-text-color-4`. Elevated surface, hover overlay and border
  are the contract's OKLCH steps from `--dz-main-bg`.
- **Status:** `--dz-error-color` `#dc2626`, success / warning single values (the contract's), no
  separate dark branch.
- **Shadows:** new `--dz-shadow-color` (`rgba(0, 0, 0, 0.15)` / `0.4`) for the popover, drag
  indicator and the overlay hover (resolved from the host, the overlay lives on `<body>`).
- **Tooling:** `check:contract` (`base-contract-check`) runs in the package build
  (`packages/web-dropzone/contract-check.json` allows the inherited font); `e2e/contract-parity.spec.ts`
  compares every color token standalone vs. with the contract (light, dark, custom accent).
  devDependency `@keenmate/base-css-variables` `^2.0.0-rc05`.

### Changed — BREAKING (naming glossary)

Verbs follow the shared glossary: *cancel* stops a running operation, *abort* is only the
`AbortSignal`, *remove* takes a file out of the list locally, *delete* is a destructive
server-side command, *clear* empties a set, *destroy* is the only teardown verb.

| Old | New |
|---|---|
| `reorder-completed` attribute / `isReorderCompletedEnabled` config / `el.reorderCompleted` | `should-sink-completed` / `shouldSinkCompleted` (core-installed `el.shouldSinkCompleted`) — auto-moves completed files to the end |
| `files-reject` validation code `cancelled` (a `beforeFilesAddCallback` veto) | `rejected` |

### Added

- **`beforeFileCancelCallback(ctx)`** — gate before a cancel (core `runBeforeCallback` contract:
  one ctx `{ files, allFiles }`, may be async, `false` vetoes). `cancelFile(id)` and the row
  Cancel button ask with `[file]`; `cancelAll()` / "Cancel all" ask **once** with every file.
  Internal cancels (removing a running file, the element leaving the page) don't ask.
- **`file-cancel` event** (+ `onFileCancel` twin) after a cancel finished:
  `{ file, result: 'cancelled' | 'timeout-error' | 'timeout-remove', uploadedBytes, metadata }`.
  Cleaning a partial upload up server-side is the app's job — `metadata` carries what the handler
  stashed via `ctx.setMetadata` (e.g. a tus.io upload URL).
- **`cancelAll(): Promise<void>`** (element + `DropzoneController`) — cancels every `uploading` /
  `pending` / `paused` file (complete files untouched), asking `beforeFileCancelCallback` once;
  resolves when every cancel finished. A **"Cancel all"** button joins Pause all in
  `<web-dropzone-progress>` (and the in-element strip), shown only while something is
  uploading / queued / paused.
- **Removing the element from the page tears it down** (web-components-core `removedCallback()`:
  still detached one frame after `disconnect()`, so a DOM move never triggers it): every upload is
  cancelled by the cancel rule (handlers get their signal and `cancel-timeout`; `file-cancel`
  fires; no `beforeFileCancelCallback`), then the store is destroyed. Re-adding the element later
  builds a fresh, empty store. Opt out with **`should-keep-alive-when-removed`** (uploads keep
  running while detached).
- **`removeFiles(ids, opts?)`** on the element and `DropzoneController` — the pair of
  `addFiles`. With `{ confirm: true }` the `beforeFilesRemoveCallback` gate runs **once** for the
  batch. `removeFile(id)` and `clear()` are now thin wrappers over it (one `change` per batch).

### Changed — BREAKING (cancel rule)

- **`cancelFile(id)` returns `Promise<void>`** (element + `DropzoneController`) and follows one
  rule: `uploading` / `pending` / `paused` files only (a `cancelling` one joins the running
  cancel). Nothing running (pending, paused, between retry attempts) → `cancelled` at once. A
  running handler → new status **`cancelling`** (`FileStatus` gains it), its `signal` aborts and
  the cancel waits up to **`cancel-timeout`** ms (new input, default 2000) for the handler to
  settle. Settles in time — reject **or resolve** — → `cancelled` (the user asked to cancel). Times
  out → **`cancel-timeout-behavior`** (new input): `error` (default — status `error`,
  `file.error = 'cancel-timeout'`, retryable) or `remove` (the file is removed). Results that
  arrive after the timeout are ignored; the concurrency slot frees when the handler settles or the
  timeout fires. The row shows "Cancelling…" with its buttons disabled.
- **Removing a running file cancels it first** (same rule, no cancel gate), then removes it —
  `removeFile` / `removeFiles` / `clear` resolve after that.
- `OverallProgress` gains `pendingCount` and `cancellingCount`.
- **Row buttons split** — every row (list / detailed / grid / badges / popover, the in-element
  list and `<web-dropzone-list>`) has **⊘ Cancel** (`aria-label="Cancel <name>"`; uploading /
  paused files, and queued ones when an upload handler will run them; asks
  `beforeFileCancelCallback`; the row stays as `cancelled` with Retry) and **✕ Remove**
  (`aria-label="Remove <name>"`; always; a running upload is cancelled first, then removed;
  confirmed through `beforeFilesRemoveCallback`). Before, ✕ on an uploading row cancelled it and a
  second ✕ removed it. New `item-controls` token `cancel`; the glyphs are configurable as HTML via
  **`cancel-icon`** / **`remove-icon`** (`CANCEL_ICON` exported).

### Changed — BREAKING (`labels`: one UI-string input)

UI strings follow the cross-component i18n model: one **`labels`** input — a partial object merged
**per key** over built-in English defaults, with `{name}` / `{count}` / `{status}` placeholders.
Set it as a property (`el.labels = { cancelFile: 'Zrušit {name}' }`) or a JSON attribute
(`labels='{"prompt":"Přetáhněte soubory"}'`); changes re-render live (satellites included). A
malformed attribute warns and keeps the previous value. Every lookup goes through
`resolveLabel(overrides, key, vars)` (exported with `DEFAULT_LABELS`, `createLabelFn`,
`DropzoneLabels`) — the seam where page-wide localisation (core `/locale`) will slot in.

| Removed | Use |
|---|---|
| `prompt-text` / `promptText` | `labels.prompt` |
| `hint-text` / `hintText` | `labels.hint` |
| `drag-active-text` / `dragActiveText` | `labels.dragActive` |
| `no-file-chosen-text` / `noFileChosenText` | `labels.noFileChosen` |
| `overlay-text` / `overlayText` | `labels.overlay` |
| `select-files-text` / `selectFilesText` | `labels.selectFiles` |
| `STATUS_LABELS` (export) | `labels.statusPending` … `statusCancelled` (+ `statusCancelling`, `statusAria: 'Status: {status}'`) |
| `ACTION_LABELS` (export) | `labels.pauseFile` / `resumeFile` / `retryFile` (`'Pause {name}'` …) |

New keys: `cancelFile`, `removeFile`, `cancelAll`, `pauseAll`, `resumeAll`, `retryAll`,
`cancelling`, `cancelTimeout`. (`empty-message` / `summary-template` and the picker satellite's
own `label` / `hint` / `no-file-chosen-text` attributes are unchanged.)

### Fixed — upload lifecycle

- **Cancel during the auto-retry backoff** was ignored (the wake-up only checked pause /
  removal, and the finished attempt's controller lingered) — the file now goes `cancelled`
  at once, the backoff wakes and the slot frees; pause during the backoff frees it too.
- **`destroy()` kept uploading queued files** (workers looped on `files`) — it now stops the
  queue, wakes sleeping retries and clears the reorder timers.
- **Late events after teardown** — a handler settling after `destroy()`, after its file was
  removed, or after a newer attempt replaced it, no longer emits anything; previews and
  reorder timers resolving late are dropped too.
- **The mode-flip rebuild dropped every file silently** — it now reports them
  (`file-remove` per file + `change`) and aborts their uploads before rebuilding. (Files can't
  move to the new store: in-flight handlers are bound to the old one.)
- **`file-progress` after a cancel** — `cancelFile` drops the held progress-throttle tick.
- **Retry vs resume on a cancelled file** — both restart from 0 now (`retryFile` used to keep
  the old progress); the server-side state of a cancelled upload is assumed gone.

### Changed — BREAKING (interaction model, web-components-core rc15)

Events and callbacks follow the shared KeenMate interaction model (web-components-core
SPEC §12.5). No aliases — rename on upgrade.

**Every callback takes ONE `ctx` argument; every ctx and every event detail carries
`controller` (the public `DropzoneController`, also `el.controller`) and `element` (the
`<web-dropzone>` host)** — both non-enumerable, so `JSON.stringify` / `Object.keys` / logs see
only the data (a spread `{ ...detail }` drops them).

**Store access**

| Old | New |
|---|---|
| `el.getStore()` → the internal `WebDropzone` (`DropzoneStoreAPI`) | `el.controller` — the `DropzoneController` facade, built once, delegating to the live store (survives a rebuild); `controller.isReady` tells whether the store is built |
| `DropzoneStoreAPI` (type) | `DropzoneController` (+ `createDropzoneController(getTarget)`) |
| `DropzoneCore` (headless class) | `DropzoneEngine` — still exported for standalone use (`engine.controller` is its facade); `<web-dropzone>` never exposes it |
| satellite `getStore()` | satellite `controller` (the bound store's controller, `null` until bound) |
| `StatusSurfaceArgs.store` | `StatusSurfaceArgs.controller` (+ `element`) |
| `dispatchComposedEvent` (export) | removed — events go through `emit()` / core `dispatch()` |

**Events** — present tense, bubble, **not composed** (they no longer cross shadow roots; a
listener on the element or any light-DOM ancestor still gets them), declared in the element's
event table, each with a camelCase `on*` twin property that receives the same detail first
(`el.onFileAdd = ({ file }) => …`).

| Old | New | Detail |
|---|---|---|
| `file-added` | `file-add` / `onFileAdd` | `{ file }` |
| `file-removed` | `file-remove` / `onFileRemove` | `{ file }` |
| `files-changed` | `files-change` / `onFilesChange` | `{ changedIds, files }` |
| `change` (no detail) | `change` / `onChange` | `{ files }` |
| `files-rejected` | `files-reject` / `onFilesReject` | `{ rejectedFiles }` |
| `file-retry` | `file-retry` / `onFileRetry` | `{ file }` |
| `file-uploaded` | `file-upload-complete` / `onFileUploadComplete` | `{ file }` |
| `file-deleted` | `file-delete` / `onFileDelete` | `{ file }` |
| `file-progress` | `file-progress` / `onFileProgress` | `{ id, progress, status, file }` |
| `file-status-changed` | `file-status-change` / `onFileStatusChange` | `{ id, prevStatus, nextStatus, file }` |
| `file-updated` | `file-update` / `onFileUpdate` | `{ file }` |
| `overlay-enter` / `overlay-leave` | same + `onOverlayEnter` / `onOverlayLeave` | `{ overlayElement }` |
| `store-ready` | `ready` / `onReady` (the `data-ready` attribute stays) | context only |
| `<web-dropzone-list>` `dz-summary-click` | `summary-activate` | context of the bound store |
| `<web-dropzone-list>` `dz-queue-open` | `queue-open` | context of the bound store |
| `file-row-update` (composed) | `file-row-update` — bubbles on the row element, not composed; listen on the row a `renderFileItemCallback` returned | `{ file }` + context |
| `dz-config-changed` | internal re-render signal (non-bubbling) — not public API | — |

**Callbacks**

| Old | New |
|---|---|
| `beforeFilesAddedCallback(files, existingFiles)` → `boolean` | `beforeFilesAddCallback({ files, existingFiles })` — `false` cancels (files reported in `files-reject`, code `cancelled`), a `File[]` replaces the batch (validated again; the documented-but-ignored replacement now works), nothing continues; async OK |
| `beforeFilesRemovedCallback(files, allFiles)` → `boolean` | `beforeFilesRemoveCallback({ files, allFiles })` — `false` cancels (only `false`: a falsy `undefined` used to cancel, now continues); async OK |
| `validateCallback(file, existingFiles)` | `validateCallback({ file, existingFiles })` |
| `fileIconCallback(file)` | `getFileIconCallback({ file })` |
| `uploadFileCallback(file, onProgress, signal, context)` | `uploadFileCallback({ file, signal, setProgress, startBytes, startPercent, metadata, setMetadata, uploadMetadata })` |
| picker `uploadCallback` / `FileState.uploadCallback` / `addFiles(files, { uploadCallback })` | `uploadFileCallback` (same ctx) |
| `persistStateCallback(key, state)` / `loadStateCallback(key)` | `persistStateCallback({ key, state })` / `loadStateCallback({ key })` |
| `renderFileItemCallback(file, { index, displayMode, isInPopover })` | `renderFileItemCallback({ file, index, displayMode, isInPopover })` |
| `renderListWrapperCallback(rowsHtml, files)` | `renderListWrapperCallback({ rowsHtml, files })` |
| `renderPromptCallback()` / `renderSummaryCallback(files)` | `renderPromptCallback(ctx)` / `renderSummaryCallback({ files })` |
| `renderRolling{Body,FileInfo,Progress}Callback(args)` — config only | same ctx (`args.controller` replaces `args.store`), now settable `<web-dropzone>` inputs |
| indicator `render{Body,FileInfo,Progress}Callback(args)` | names unchanged (the indicator has one surface; the store's `Rolling` prefix names its surface); `args.controller` replaces `args.store` |
| `customStylesCallback()` | `getCustomStylesCallback(ctx)` |

**Internal controls** — the built-in row / list / popover buttons use `data-dz-action`
(`remove`, `row-action`, `toggle-visible`, `add-more`, `clear`, `pause-all`, `resume-all`,
`retry-all`, `open-queue`) instead of `data-action` (reserved for action items). Structural-mode
rows that relied on auto-wired remove / row-action buttons rename
`data-action="remove"` → `data-dz-action="remove"` and `data-action="row-action"` →
`data-dz-action="row-action"`.

Types renamed with the events: `FileAddedEventDetail` → `FileAddEventDetail`, `FileRemovedEventDetail`
→ `FileRemoveEventDetail`, `FilesRejectedEventDetail` → `FilesRejectEventDetail`,
`FileUploadedEventDetail` → `FileUploadCompleteEventDetail`, `FileDeletedEventDetail` →
`FileDeleteEventDetail`, `FileStatusChangedEventDetail` → `FileStatusChangeEventDetail`,
`FileUpdatedEventDetail` → `FileUpdateEventDetail`, `FilesChangedEventDetail` →
`FilesChangeEventDetail`; `DropzoneEventDetail` → `DropzoneEventMap`. New: `DropzoneContext`, one
`*Context` type per callback, `OverlayEventDetail`, `ReadyEventDetail`,
`SummaryActivateEventDetail`, `QueueOpenEventDetail`, `DropzoneListEventMap`.

### Fixed

- **A `"` in an attribute value broke out of the attribute** (e.g. `accept`, `prompt-text`):
  `escapeHtml` didn't escape quotes, and the structural renderer didn't escape `accept` at all.
  `escapeHtml` (also exported) now escapes `& < > " '`.
- **`uploaded-deletable="false"` was ignored** — completed rows kept a working remove button.
  They now hide it (layout kept, out of the tab order).
- **`reorder-completed` never moved completed rows** in the file list (and the popover), with or
  without `reorder-completed-delay`. Completed rows now slide to the bottom once the delay
  elapses; a `max-visible-files` cap windows the reordered list.
- **Accessibility: the card announced as "Choose File"** — its keyboard control (the hidden file
  input) had no name. It is now named after the prompt text.
- **Accessibility: button / minimal / native selectors had two tab stops** — an invisible file
  input before the visible button. The input is now out of the tab order.
- **A cancelled row offered no Retry.** ✕ on an uploading row cancels it and keeps the row "for
  the user to recover", but the row's action slot stayed empty — only the strip's "Retry all"
  could restart it. Cancelled rows now show the Retry action (`actionForStatus('cancelled')` →
  `'retry'`).
- **A disabled `<fieldset>` did not disable the dropzone** (it matched `:disabled` but still
  accepted drops and clicks). It now does, and re-enables with the fieldset; `el.disabled` keeps
  reporting the element's own `disabled` value, like a native input.
- **Auto-retry printed every attempt to the console** (`[dz auto-retry] …` via `console.log`),
  regardless of the logging level. Those messages are now `DROPZONE:FILE` debug logs — silent
  unless logging is enabled.
- **`overlay-target="#id"` silently did nothing.** The attribute is documented as a selector,
  but only a bare element id resolved. Both now work — an id first, then a CSS selector.
- **Moving `<web-dropzone>` in the DOM lost every file and aborted uploads.** Re-parenting or
  reordering the element destroyed and rebuilt the store (and fired `ready` again). The store is
  now built once; a move only stops and restarts the page-level wiring (drag-overlay listeners,
  popover positioning and outside-click / Escape handling). Files, in-flight uploads and an open
  popover survive, and `ready` fires once. Removing the element no longer aborts uploads on its
  own — call `el.destroy()` to tear the store down.
- **Popover "Add more" did nothing.** It clicked a file input that no longer exists since the
  selector moved into the `<web-dropzone-picker>` satellite. It now opens the picker's file
  dialog and the popover stays open. New `openFileDialog()` method on `<web-dropzone-picker>`.
- **"Retry all" ignored `concurrency` — failed files re-ran one by one.** The upload worker pool
  never refilled: workers that found nothing to do exited, and a later `uploadAll()` during a
  running drain returned early. A call made mid-drain now tops the pool back up to `concurrency`,
  so bulk retries and files added while uploads run use every free slot.
- **Satellites bound with `for=` kept a dead store after the store rebuilt** (a mode flip, or
  a DOM move of `<web-dropzone>`) — they held the old engine instance. They now hold the
  store's controller, which always reaches the live store.
- **Docs listed wrong event details** (`file-added` `{ file, files }`, `files-rejected`
  `{ files, errors }`, `change` `{ files }` while it had none). README / ARCHITECTURE now match.

### Changed

- **Dark / light follows the page in every browser, and no longer from the OS alone.** The
  page signal (`data-theme`, `data-bs-theme`, `.dark` / `.light` on `<html>` / `<body>`) comes
  from `@keenmate/web-components-core` as `data-context-theme` — on `<web-dropzone>` and on the
  satellites — instead of `:host-context()` (no Firefox support, partial Safari). The
  `prefers-color-scheme` rule is gone, so on an unsignalled page the dropzone matches the page
  (to follow the OS, declare `html { color-scheme: light dark }`). Dark mode now flips
  `color-scheme` instead of redeclaring every `--dz-*` color, so a page's `--base-*` theme is
  no longer overwritten in dark mode. A themed wrapper needs `theme-source="closest"`.
- **Built on `@keenmate/web-components-core` 1.0.0-rc15** — the input table uses its renamed
  `shouldReflect` flag (that rename alone changes nothing public).
- **Shadows share one tone with pure-admin: `--base-shadow-color`.** Popover, drag indicator and
  overlay hover keep their sizes but take their colour from `--base-shadow-color` (falls back to the
  previous black when the base layer is absent). Status-icon drop shadows over previews unchanged.

### Added

- **Consumer file-icon overrides — `fileIcons` map + `fileIconCallback`** (JS-only config properties, no HTML attribute). Each file row's icon resolves from the file's *category* by default; these hooks let you override per **extension** or per **category**, or take full control:
  - `fileIcons` — a `Record<string, string>` keyed by **extension** (`psd`, `.fig` — leading dot optional, case-insensitive) **or** by **category** name (`image`, `archive`, `default`, …). Extension keys win over category keys.
  - `fileIconCallback: (file: File) => string | null | undefined` — consulted first; return HTML to use it, or `null`/`undefined` to fall through.
  - **Resolution order** (first hit wins): `fileIconCallback` → `fileIcons[extension]` → `fileIcons[category]` → built-in category icon. Honoured by the convenience form, the popover, and the `<web-dropzone-list>` satellite alike. Values are **raw HTML** (SVG / `<img>` / emoji) inserted via `innerHTML` and are **not sanitized** — see the new HTML Injection (XSS) notice in the README.
- **`UI_ICONS` export** from `@keenmate/web-dropzone-core` (and re-exported from `@keenmate/web-dropzone`, next to the existing `FILE_TYPE_ICONS` category glyphs) — the chrome glyphs (`cloudUpload`, `upload`, `paperclip`), plus a `FileIconOverrides` type for typing the two new hooks.
- **Static examples container image** (dev-only tooling; not part of the published packages). Mirrors the sibling `web-multiselect` setup: a two-stage `Dockerfile` (Vite builds `dist-examples/` → **nginx** serves it) with a hardened `nginx.conf` that silently `444`-drops vulnerability-scanner traffic (bad User-Agents, exploit-probe extensions/paths) and sends `no-cache` for the un-hashed HTML. Driven by `make image-build` / `image-run` / `image-stop` / `image-clean` with a per-developer `.makefile.env` (runner/name/port), plus a `docker-compose.yml`.

### Changed

- **Reads `--base-primary-*` (was `--base-accent-*`)**, following `@keenmate/base-css-variables`
  2.0.0, which drops the `accent` names: `--base-primary-color[-hover|-active]`,
  `--base-primary-bg-subtle[-hover]` (was `-color-light[-hover]`) and `--base-on-primary-text-color`
  (was `--base-text-color-on-accent`). The component's own `--*-accent-*` tokens keep their names.
  Docs, examples and manifest updated.
- **Reads the 2.0.0 type-stating names:** `--base-outline-width` / `--base-focused-outline` /
  `--base-highlighted-outline` (were `-ring`), `--base-*-text-color` (was `-text`),
  `--base-on-<role>-text-color` (was `--base-text-on-<role>`), `--base-input-text-color` (was
  `--base-input-color`), `--base-input-icon-color` / `-icon-bg-hover` (were `--base-input-clear-*`),
  `--base-tooltip-text-color` (the `--base-tooltip-color` duplicate is gone) — whichever of these
  the component uses.
- **All icons reworked to Lucide.** The remaining emoji glyphs are gone: the 10 file-type category icons (🖼️🎬🎵📄📝📊📦💻📃📁), the drop-zone / minimal prompt icon (📤 → `cloud-upload`), the drag-overlay icon (📎 → `upload`), and the popover / rolling-list idle summary (📎 → `paperclip`). All are now inline Lucide SVG (24/24, `currentColor`, stroke-2) sized to `1em` so they inherit the container's `--dz-rem`-derived font-size — matching the visual language and sizing model of `web-multiselect`. The two identical file-icon maps were deduped into a single source in `icons.ts`.
- **`--dz-icon-remove` aligned to Lucide `x`.** The per-row remove button and the indicator drawer's close button now use the same 24/24 Lucide `x` mask as `web-multiselect`'s `--ms-icon-remove` (was a bespoke 12/12 X path).
- **Examples image serve stage switched from Caddy to nginx** (see Added) — the old `Caddyfile` is removed.
- **Example suite normalized to a shared vocabulary + chapter navigation** (dev-only; not part of the published packages). Mirrors the refactor already applied to the sibling `web-multiselect` examples:
  - **`examples-shared.css` upgraded to the authoritative superset.** Was a stale subset (still titled "for multiselect", still carried the `web-multiselect option` FOAC rule). Now owns the full shared vocabulary — `.demo-card`, `.log-panel(--dark)`, `.reference-table`, `.note.warning`, `.btn-primary/secondary/outline` (+ `button:disabled`), `.dark-output`, `.badge(.new)`, `.controls`, grid presets via `--grid-min`, and the `.chapter-nav*` block — while keeping the dropzone-specific `.demo-toggle` / `.theme-card`. Each page's inline `<style>` was normalized down to genuinely page-specific rules.
  - **Floating "on this page" chapter navigator** (`examples-chapter-nav.js`) added to every example page and to the index (fed a cross-page jump list from the page registry). Self-initializing, scroll-spied, positioned with Floating UI.
  - **Section headings numbered** with the shared `PREFIX0N ·` convention (e.g. `AR01 ·`, `DC01 ·`) — stable per-page codes that double as chapter-nav labels.
  - **Theme Gallery merged** into `examples-theming.html` (as a `#theme-gallery` section) and its standalone page removed; **Structural Rendering** page retitled to match its filename/registry (was "Custom Rendering").

### Fixed

- **`<web-dropzone-indicator>` edge chip now hides while its drawer is open.** The chip sits at a higher `z-index` than the drawer, so the status badge ("N failed", percent, …) floated on top of the open panel. It now fades out when a non-inline (`position="right|left|top|bottom"`) drawer opens and returns when it closes. Inline mode is exempt (its drawer is anchored to the chip).
- **`<web-dropzone-indicator>` drawer close button uses the standard X icon.** Was a raw `×` text glyph (heavier and inconsistent with the rest of the set); now the shared `--dz-icon-remove` Lucide `x`, matching the file-row remove buttons.

## [1.0.0-rc02] - 2026-08-14 [PUBLISHED]

### Added

- **Plyr-style composable `controls` / `item-controls` allowlists** (comma-separated): `controls` picks which top-level surfaces render (picker / list / overall-progress); `item-controls` picks which per-row parts render (icon / name / size / type / progress / status / action / remove). When an attribute is absent, everything renders (the default). Count- or state-based progress rules become external recipes over these primitives plus the `change` event, rather than dedicated attributes.
- **`grid-layout` axis for `list-appearance="grid"`** — `uniform` (default, responsive equal-size tiles) or `natural` (a justified photo gallery: rows share one height via `--dz-preview-row-height` and each tile keeps its image's own aspect ratio, so mixed portrait/landscape photos sit together with nothing cropped or stretched).
- **`grid-status` axis** — `badge` (default, small corner glyph) or `overlay` (a light veil over the finished tile with a big centred check/error glyph, like a photo-upload confirmation). Themeable via `--dz-preview-status-overlay-bg` and `--dz-preview-status-overlay-icon-size`. Only terminal states trigger it; uploading keeps its corner spinner, and the veil is click-through.
- **`--dz-preview-item-object-fit` token** — choose crop (`cover`, default) vs fit (`contain`) for uniform grid thumbnails.
- **`show-thumbnails` support for the badges and detailed appearances** (previously grid-only) — the icon slot shows the real image preview instead of a file-type glyph.
- **`dz-config-changed` event** — dispatched by `updateConfig()` so satellites re-render on config changes without firing the public `change` event (prevents a feedback loop when a consumer mutates config from a `change` handler).

### Fixed

- **`--dz-*` custom properties set on `<web-dropzone>` now reach the internal satellites.** In the default (bulk) render path the list/picker/progress mount as satellite elements, each with its own shadow root that re-injects `variables.css`. That stylesheet declared every token in a `:host` block, and a `:host` declaration outranks a value inherited from an outer ancestor — so `--dz-*` set on `<web-dropzone>` silently never reached the grid/badges/detailed inside the satellite. The `:host` block is now split: host-layout properties stay unconditional, the token defaults move to `:host(:not([managed]))`, and auto-mounted satellites are tagged `managed` so they declare nothing and inherit straight from the store host. Standalone satellites still self-theme. (Same technique already used for `--dz-rem` / `--dz-file-list-max-height`, generalised to the whole token set.)
- **Badge/detailed thumbnails with `show-thumbnails`** rendered the file-type icon instead of the image. The preview URL arrives asynchronously (FileReader → data URL); the row now repaints via a `file-updated` store subscription once the thumbnail is ready.

### Changed

- **`@keenmate/web-components-core` bumped to `^1.0.0-rc04`** (vendored logger) — drops the transitive `loglevel` dependency and the CJS/ESM interop crash it caused under Node's native ESM loader, which had been breaking the unit-test run.

## [1.0.0-rc01] - 2026-08-05 [PUBLISHED]

### Changed

- **Built on `@keenmate/web-components-core` (`BlissElement`).** `<web-dropzone>` now extends core's `BlissElement`: the hand-rolled `ATTRIBUTE_TABLE`, `parseAttrValue`, `observedAttributes`, `attributeChangedCallback`, the pre-upgrade property rescue, and ~40 property/callback accessors collapse into one `static inputs` table (`web-component.ts` 1107 → 649 LOC). Parsing, validation, reactivity coalescing, reflection, and form association now come from core. The public attributes, events, and imperative method API are unchanged; three behaviours shift, as in the sibling `web-multiselect` / `web-daterangepicker` migrations:
  - **Property writes coalesce on a microtask.** Setting a property (e.g. `el.maxFileCount = 3`) applies on a microtask — `await el.whenSettled()` before reading derived state back (the imperative methods flush internally, so `el.prop = x; el.method()` still works).
  - **`el.setAttributes({ … })` takes typed values by camelCase config key**, and flushes synchronously (as does `el.batch(fn)`).
  - **Optional-string getters return `null` when unset** (e.g. `el.icon`, `el.promptText`) instead of `''`.
- **Form association via core's `el.form`.** The element drops its own `attachInternals()` for core's lazily-attached `internals` + public `el.form` getter, so host frameworks that delegate by reading `target.form` (e.g. Phoenix LiveView `phx-change`) resolve the owning `<form>` again. Files still submit as real `FormData` blobs via `setFormValue`.
- **Compact-mode popover positioned via core's `/positioning`.** The popover now uses core's `anchor()` (offset → flip → shift + `autoUpdate`, with `maxHeight`/`maxWidth` viewport caps) instead of a direct `@floating-ui/dom` dependency; the renderer no longer declares `@floating-ui/dom` (it resolves transitively through core). Requires `@keenmate/web-components-core` ≥ 1.0.0-rc03 (for the new `anchor({ maxWidth })` option).
- **Categorized logging via core's `/logging`.** `@keenmate/web-dropzone-core`'s loggers (`DROPZONE:INIT/FILE/UI/INTERACTION`) are now built on core's `createLoggers()`; the vendored `loglevel` + prefix-plugin copy and its `%c`-ordering workaround are removed. The logging API (`initLogger`/`fileLogger`/…, `LOGGING_CATEGORIES`, `enable`/`disable`/`setLogLevel`/`setCategoryLevel`) is unchanged. **Consequence:** `@keenmate/web-dropzone-core` gains one runtime dependency, `@keenmate/web-components-core` — it is no longer zero-dependency (correcting the split-out note below).
- **Satellites unchanged.** The four satellites (`<web-dropzone-picker/list/indicator/progress>`) stay on plain `HTMLElement` — they are config-light (a `for=` id + a couple of enum attributes + store-event subscription), so the input-table model buys them little.

### Breaking Changes

- **BlissFramework component guidelines alignment** — the renderer package was brought in line with `BlissFramework/guidelines/web-components/`. Several public theming hooks were renamed or removed:
  - **`--base-*` taxonomy migration to canonical names.** The internal `--dz-*` declarations now read the canonical cross-component vocabulary documented in `guidelines/web-components/base-variables.md`. Consumers who set the previous non-canonical names will see fallbacks kick in:
    - `--base-input-background` → **`--base-main-bg`**
    - `--base-primary-bg` → **`--base-elevated-bg`**
    - `--base-primary-bg-hover` → **`--base-hover-bg`** (now an adaptive `color-mix` chain — derived from text + main-bg if not overridden)
    - `--base-text-on-accent` → **`--base-text-color-on-accent`**
    - `--base-accent-color-light-hover` removed; now derived from `--dz-accent-color` via `color-mix`
    - `--base-text-color-4`, `--base-font-size-lg`, `--base-font-weight-medium`, `--base-line-height-tight` removed — these were component-only extensions never part of the canonical taxonomy. The corresponding `--dz-*` locals still exist and remain themable, just no longer read a `--base-*` lookup.
  - **CSS file renames.** Every `_*.css` partial dropped its underscore prefix (SASS convention has no meaning in plain CSS). Consumers who imported `@keenmate/web-dropzone/src/css/_variables.css` etc. must drop the underscore. The compiled bundle path (`@keenmate/web-dropzone/style.css`) is unchanged.
  - **`@layer variables, component, overrides` cascade.** `main.css` now declares the three-layer cascade. Consumers' unlayered overrides still win — *but* a consumer-side global universal reset (Bootstrap reboot, Tailwind preflight, hand-rolled `* { margin: 0 }`) is itself unlayered and will beat the component's `@layer component` rules. README's new Theming section spells out the wrap-in-a-layer fix.

### Added

- **Dark-mode support** — `light-dark()` fallbacks throughout `variables.css` plus a four-signal `dark-mode.css`: `@media (prefers-color-scheme: dark)`, `:host-context()` framework-class hooks (`data-theme`, `data-bs-theme`, `.dark` / `.light`), and per-instance `:host([data-theme="dark"|"light"])`. Symmetric light overrides included so a dark page can force one instance back to light. No `color-scheme` declaration on `:host` (that would block page inheritance — see `guidelines/web-components/color-scheme.md`).
- **`component-variables.manifest.json`** — at the package root and exported as `@keenmate/web-dropzone/manifest`. Enumerates the 25 canonical `--base-*` variables consumed and the 257 `--dz-*` variables exposed (categorized by feature: accent / text / surface / dropzone / file-list / file-item / badges / popover / preview-grid / progress / rolling / overlay / …). Theme designers and tooling can read it for discoverability.
- **`:host` theme-container completion** — added `position: relative` (offsetParent for absolutely-positioned descendants), `box-sizing: border-box`, and an explicit default `color: var(--dz-text-color-1)` on `:host`. Default `background` is intentionally omitted — the host is a frame, not a surface (documented exception to `guidelines/web-components/theme-container.md`).
- **Canonical Tier-2 CSS file set** — `controls.css`, `floating.css`, `states.css`, `animations.css` created (some as stubs with explanatory comments). `_modifiers.css` content split into `states.css` (disabled / focus / file-status tinting), `animations.css` (the `dz-overlay-fade-in` keyframes), and a new feature file `overlay.css` (the drag-overlay `position:fixed` chrome). `_input-dropdown.css` and `_debug.css` — both copy-pasted from web-multiselect, never imported — were deleted.

### Breaking Changes

- **`@keenmate/web-dropzone-core` split out as a separate package** — the repository is now a workspaces monorepo. `@keenmate/web-dropzone-core` (≈53KB minified / ≈16KB gzipped) is the headless store: `DropzoneCore` class, file-validation pipeline, upload worker pool, event substrate, all domain types, and the public `DropzoneStoreAPI` contract. It has no CSS and no custom-element classes (later in this cycle it took one runtime dependency, `@keenmate/web-components-core`, for the shared `/logging` — see Changed above). `@keenmate/web-dropzone` (the renderer package, same name and on-disk size as before) keeps the `<web-dropzone>` element + the four satellites (`<web-dropzone-picker>`, `<web-dropzone-list>`, `<web-dropzone-indicator>`, `<web-dropzone-progress>`) and the CSS bundle, and positions the popover through core's `/positioning`; it now declares `@keenmate/web-dropzone-core: ^1.0.0` as a hard dependency. End-to-end consumers who already do `import '@keenmate/web-dropzone'` see **no API change** — the renderer transparently bundles core into the same single-file `dropzone.js` so installs are still self-contained at runtime. The dependency exists for the TypeScript type re-exports that survive into `dist/index.d.ts`.
  - **For headless consumers** (React / Vue / Lit / Svelte / Solid wrappers that render the file list themselves): depend on `@keenmate/web-dropzone-core` directly, instantiate `new DropzoneCore(host, config)` against any HTMLElement, and read state via `DropzoneStoreAPI` (`getFiles()`, `getOverallProgress()`, `addFiles(...)`, `removeFile(...)`, etc.) + subscribe to the DOM CustomEvents listed below. You don't pay the cost of the renderer or Floating UI.
  - **Cross-package contract** — the renderer talks to the core through exactly two surfaces: (1) the `DropzoneStoreAPI` TypeScript interface in `packages/web-dropzone-core/src/store-api.ts` covering read + mutate methods; (2) DOM CustomEvents dispatched with `bubbles: true, composed: true` so they cross shadow boundaries: `file-added`, `file-removed`, `files-rejected`, `change`, `files-changed`, `file-progress`, `file-status-changed`, `file-updated`, `file-retry`, `file-uploaded`, `file-deleted`, `store-ready`, `overlay-enter`, `overlay-leave`. No private API access either direction — satellites in particular only know about `DropzoneStoreAPI`, never about `WebDropzone` or `DropzoneCore` concretely.
  - **Migration for existing consumers**: drop-in replacement — version `1.0.0` of `@keenmate/web-dropzone` exports the same symbols at the same paths as `0.x`. The only user-visible new wire is the `file-updated` event (see Added) that handlers can now subscribe to. Existing apps that ignore it keep working unchanged.

- **Async user-confirmation gates + removal of vestigial notification callbacks** — two new callbacks let consumers veto adds and removes with a confirmation dialog (or any async check), and seven post-hoc notification callbacks have been dropped because every one of them was strictly redundant with its event equivalent.
  - **Added:** `beforeFilesAddedCallback(files, existingFiles) → boolean | Promise<boolean>` runs ONCE per add batch after the sync validation gates (`accept`, size, count, `validateCallback`). Files don't appear in `dz.files`, don't fire `file-added`, and don't exist anywhere visible until the promise resolves. Resolving `false` emits `files-rejected` with a new `code: 'cancelled'` (distinct from `'size' | 'type' | 'count' | 'duplicate' | 'custom'`) so consumers can distinguish user-cancel from validator-reject.
  - **Added:** `beforeFilesRemovedCallback(files, allFiles) → boolean | Promise<boolean>` runs on user-initiated removals (row X button, popover Clear button). Programmatic `removeFile(id)` and `clear()` calls SKIP the gate by default — pass `{ confirm: true }` to opt in.
  - **Signature change:** `removeFile(id, opts?: { confirm?: boolean }): Promise<void>` and `clear(opts?: { confirm?: boolean }): Promise<void>` now return Promises. `addFiles(...)` also returns `Promise<void>` because `processFiles` is now async to thread the add gate. Existing sync callers that ignore the return value continue to work.
  - **Removed:** `addCallback`, `removeCallback`, `changeCallback`, `rejectCallback`, `retryCallback`, `uploadedCallback`, `deleteCallback`. All were post-hoc notification with a `void` return and zero consumers in the codebase — the matching events (`file-added`, `file-removed`, `change`, `files-rejected`, `file-retry`, `file-uploaded`, `file-deleted`) cover every use case with strictly more flexibility (multi-subscriber). The framework's internal form-value sync that used to ride on `removeCallback` / `changeCallback` wrappers now hooks the host's own composed `change` event listener.
  - **Kept:** `validateCallback` (sync technical-validation gate — different role from the new async gates), `uploadFileCallback`, `retryPolicy`, the render callbacks, `customStylesCallback`, `persistStateCallback` / `loadStateCallback`. These do work events can't.

- **Event detail payloads tightened to a single contract** — the host element is on `e.target`, the full snapshot is on `e.target.files`, and `detail` carries only what can't be recovered from those. Per-file events (`file-added`, `file-removed`, `file-retry`, `file-uploaded`, `file-deleted`) now dispatch with `detail: { file }`. `change` matches the native `<input type="file">` convention with an empty detail — read `e.target.files` for the snapshot. `overlay-enter` / `overlay-leave` drop the redundant `files` field but still carry `overlayElement` (which the consumer can't get otherwise). Listeners that want the rAF-coalesced batch diff should subscribe to `files-changed` (`{ changedIds, files }`); batch events (`files-rejected`, `files-changed`) and substrate events (`file-progress`, `file-status-changed`) were already on this shape and are unchanged. The duplicate `files` field encouraged listeners to mix per-file and snapshot semantics interchangeably and inflated detail payloads on what should be tight dispatches.

- **Internal config keys renamed to KM house-style `is*` prefix** — `multiple` → `isMultipleEnabled`, `disabled` → `isDisabled`, `filesInside` → `isFilesInsideEnabled`. HTML attributes (`multiple`, `disabled`, `files-inside`) are unchanged, so declarative usage continues to work. JavaScript property setters on the element (`.multiple`, `.disabled`, `.filesInside`) also continue to work — only the internal `DropzoneConfig` keys passed to the core `WebDropzone` class changed.

- **`updateConfig(partial)` signature** — now returns `boolean` (matches the KM family convention where `false` would signal a structural change needing reinit; dropzone applies every change in-place so it always returns `true`).

- **Filename-string hidden inputs removed** — the previous form integration appended hidden `<input type="hidden">` elements carrying filename strings (controlled by `valueFormat="json"|"csv"|"array"`). These conflicted with the new `FormData` mechanism described below. Forms now submit real `File` blobs under the configured `name` attribute. The `value-format` attribute is preserved for future use but no longer drives hidden inputs.

- **`.dz__dropzone` no longer carries card-specific visual styling** — padding, border, background, hover, active and `:focus-within` states moved to `.dz__dropzone--card`. The base `.dz__dropzone` class is now just a positioning context for the hidden `<input>` and a bubble-up event target. This was needed so the new `button` and `minimal` selectors don't inherit drop-zone chrome (border, hover bg, focus ring) they have no business showing.

- **`list-appearance="chips"` renamed to `list-appearance="badges"`** — class names and CSS variables follow web-multiselect's badge surface so themes carry across the two components:
  - `.dz__chip` → `.dz__badge`, `.dz__chip__text` → `.dz__badge-text`, `.dz__chip__icon` → `.dz__badge-icon`, `.dz__chip__name` → `.dz__badge-name`, `.dz__chip__remove` → `.dz__badge-remove`
  - Status modifiers `.dz__chip--{complete,error,uploading}` → `.dz__badge--{…}`
  - Container class `.dz__file-list--chips` → `.dz__file-list--badges`
  - All `--dz-chip-*` and `--dz-chips-gap` variables renamed to `--dz-badge-*` / `--dz-badges-gap`. The badge surface uses multiselect's hyphen sub-element convention (`badge-text` not `badge__text`) for theme portability — this differs from the rest of web-dropzone's BEM `__` style.

- **Size / count attributes renamed for parallelism** — to make the size and count clusters read consistently with their `min-*` / `max-*` / `max-total-*` siblings:
  - `max-size` → `max-file-size` (config key `maxSize` → `maxFileSize`)
  - `max-files` → `max-file-count` (config key `maxFiles` → `maxFileCount`)
  - JS reflection getters / setters renamed to match (`.maxFileSize`, `.maxFileCount`)
  - All example pages and README references updated

### Added

- **`selector-appearance="native"` — mimics the browser's native `<input type="file">`** — button + plain text label on one inline row. Empty state shows "No file chosen" (or whatever you set via the new `no-file-chosen-text` attribute / `noFileChosenText` property), single-file state shows the filename, multi-file state shows "N files chosen". Reuses `select-files-text` for the button label. Works as a drop-in replacement for native file inputs in tight forms; pairs with `list-appearance="none"` for the truest native look, or with any other list-appearance to show the full file list below the inline summary. The new attribute is i18n-friendly. Wired through both the in-class bulk renderer (`dropzone.ts`) and the satellite picker (`web-component-picker.ts`).

- **`overlay-enter` / `overlay-leave` events + hover styling on the drag overlay** — when the cursor crosses into a drop overlay during a drag, the overlay's host dispatches `overlay-enter` (`{ files, overlayElement }`, bubbles + composed); crossing back out dispatches `overlay-leave`. Lets consumers surface contextual info per-zone (remaining quota, hint text, per-target instructions) without polling. The hovered overlay also gets a solid border, a `brightness(1.12) saturate(1.05)` filter, a soft drop shadow, and the `dz__overlay--hover` class hook for downstream CSS. All four are themable via `--dz-overlay-hover-border` / `--dz-overlay-hover-filter` / `--dz-overlay-hover-shadow`. The hover state engages on first `dragenter` (or first `dragover` as a fallback when the overlay is inserted under an existing drag) and reverts on the matching `dragleave`.

- **`examples-split-overlay.html` — Outlook-style split-overlay demo** — two hidden `<web-dropzone>` instances each pointing at one half of an invisible `position:absolute; inset:0; display:grid; grid-template-columns:1fr 1fr` shell that overlays a contenteditable WYSIWYG editor. Left half is blue "Attach as file" (with `max-file-count="5"`), right half is teal "Share as OneDrive link"; each one uses the new `overlay-enter` / `overlay-leave` events to mutate its overlay's text into a quota hint while hovered. Demonstrates that two drop targets can share screen space without colliding because their `overlay-target` rects don't overlap. Linked from the examples index. The page also includes a "Stress test: two editors on one page" card with two independent editor shells (Draft A blue/teal, Draft B indigo/amber) and a verification checklist for non-interference (no event stealing, no boundary-crossing flicker, drop-isolation per pair).

- **`examples-sharepoint-collisions.html` — SharePoint-style pre-upload name-collision demo** — drops a file → page asks the (fake) server whether that name already exists → per-row Overwrite / Rename / Skip decision before any bytes leave the browser. Pure new-demo application of existing public API: `mode="structural"` + element-returning `renderFileItemCallback` (each row owns its DOM + listeners across decision changes), `renderListWrapperCallback` for a custom flex column, `auto-upload="false"` to stage instead of upload-on-add, `files-changed` to trigger the batched collision check, `removeFile(id)` for the Skip path, and a closure-captured `Map<fileId, decision>` read by both the row renderer and the `uploadFileCallback`. The Rename path returns `{ name }` from the handler so the renamed file reflects in the list on success. The collision-check handler marks `seenIds` before its `await` to avoid re-checking files when a second drop arrives while the first check is in flight. Each "server inventory" pill carries a `⬇` download button that generates a placeholder `Blob` with the matching name (and a sensible MIME by extension), so the demo can be exercised end-to-end without creating test files manually. The renamed-on-upload name is added to the live inventory and gets a green "is-new" pill. Linked from the examples index.

- **Three-mode hard switch (`mode="bulk|structural|headless"`)** — explicit attribute that decides who renders the file list. `bulk` (default) keeps existing behaviour: the component owns rendering and theming via CSS variables. `structural` activates the render callbacks (`renderFileItemCallback`, `renderListWrapperCallback`, `renderPromptCallback`, `renderSummaryCallback`) — your HTML, library's lifecycle. `headless` switches off internal rendering entirely so `<web-dropzone>` is purely a store; satellites or BYO renderers handle the UI. Mode is exported as the `DropzoneMode` TypeScript union and reaches `WebDropzone` via `DropzoneConfig.mode`. The previous `isHeadless` toggle is now derived (`mode === 'headless'`) — apps that set the attribute via `mode="headless"` keep working unchanged.

- **`renderListWrapperCallback(rowsHtml, files)`** — structural-mode escape hatch for `<table>` layouts and other custom list containers. Receives the rows HTML the library would have rendered plus the `FileState[]`; return a string or `HTMLElement` and the library wraps the rendered rows in your structure. Pairs with element-returning `renderFileItemCallback` to drive `<table>` / `<tbody>` / `<tr>` layouts. The internal `htmlToElement` parser now context-detects bare `<tr>` / `<td>` / `<th>` / `<tbody>` / `<thead>` / `<tfoot>` fragments so callbacks can return table-content directly without the browser's "in body" insertion mode rewriting them.

- **Element-returning row callbacks + `file-row-update` event** — `renderFileItemCallback` can now return an `HTMLElement` in addition to a string. The library caches the returned node by file id; subsequent state ticks dispatch a `file-row-update` CustomEvent on the cached element (`detail: { file }`, bubbles + composed) instead of re-rendering. Lets consumers patch their own DOM imperatively (or trigger their own framework's update path) without the library throwing away their node. Click handlers attached via `data-dz-bound-*` markers survive ticks. String-returning callbacks unchanged. New `FileRowUpdateEventDetail` type exported.

- **`files-changed` event (rAF-coalesced)** — substrate event for BYO renderers and framework adapters. Fires once per animation frame with `{ changedIds, files }` whenever any file is added, removed, or has a status / progress change in that frame. The granular events (`file-progress`, `file-status-changed`) still fire if you want per-tick fidelity; `files-changed` is the "give me the latest snapshot" channel for React/Vue/Lit-style reactive consumers that diff against their own last-seen list. Bubbles + composed. New `FilesChangedEventDetail` type exported.

- **`progress-throttle` attribute** — int milliseconds, default 0 (no throttling). When non-zero, `updateFileProgress` enforces a trailing-edge throttle per file id: the leading tick fires immediately, subsequent ticks within the window stash the latest value, and a single trailing-edge timer flushes the most recent stash. Useful when the upload handler reports progress faster than the UI needs to react (e.g. row-per-row table renderers).

- **Framework integration example pages** — three single-file demos covering the headless-mode story for popular frameworks. Each uses `<web-dropzone mode="headless">` as the store, reuses the native `<web-dropzone-picker>` for drag/drop, and renders the file list with the framework's own reactivity. No build step — CDN imports via `esm.sh`.
  - `examples-lit.html` — `LitElement` wrapper in light DOM (`createRenderRoot() { return this }`), `@state() files`, subscribed via `firstUpdated`.
  - `examples-react.html` — React 18 + htm tagged-template JSX, `useRef` + `useEffect` + `useState`. Documents the `class → className` gotcha (htm passes attribute names verbatim) and explains why a CSS `transition: width Xms` on the bar fill creates visible lag against 60 Hz updates — width is driven by a `--rx-progress` CSS custom property on the row instead.
  - `examples-vue.html` — Vue 3 `setup()` with `app.config.compilerOptions.isCustomElement` opt-in, refs, and a `computed` stats grid.

- **`<web-dropzone-picker for="<store-id>">` satellite element** — independent picker that contributes files to a separate `<web-dropzone>` store via `addFiles`. Supports `selector-appearance="card|button|minimal"`, `card-size`, `label`, `icon`, `hint`, `accept`, `multiple`, `disabled` attributes (any unset attribute falls back to the bound store's config). JS-only `uploadCallback` / `uploadMetadata` properties enable Mode B per-picker upload routing (see below). Uses the same CSS classes (`.dz__dropzone--card`, `.dz__button`, `.dz__minimal`) as the convenience-form picker so visuals stay consistent across both code paths. Self-registers as `web-dropzone-picker` on import.

- **`<web-dropzone-list for="<store-id>">` satellite element** — read-mostly projection of a store's `FileState[]`. Subscribes to `file-added` / `file-removed` / `change` (full re-render) and `file-progress` / `file-status-changed` (in-place row patching) so 50ms progress ticks across many files don't churn DOM. Supports `list-appearance="list|detailed|grid|badges"` plus `empty-message`. Action buttons (pause / resume / retry / remove) delegate to the bound store's public API; clicks on action buttons are handled by a single delegated listener that survives row patches. Rolling and popover appearances are deferred to a follow-up — the convenience-form `<web-dropzone>` still renders both via its own code path. Self-registers as `web-dropzone-list`.

- **`<web-dropzone-indicator for="<store-id>">` satellite element** — status chip that aggregates the bound store's queue (`error > uploading > paused > pending > complete` priority, same as the inline overall-progress strip). Three flexibility hooks make one element cover a range of UX:
  - `position="right|left|top|bottom|inline"` (default `right`). The first four float the chip against a viewport edge via `position: fixed`. `inline` drops the fixed positioning and lets the chip flow with surrounding content.
  - `drawer="auto|off"` (default `auto`). `auto` → chip is a button that toggles a slide-out drawer rendered via an embedded `<web-dropzone-list>` (inline-position variant anchors the drawer below the chip popover-style). `off` → non-interactive `<div role="status">`, no drawer DOM.
  - **Structural render callbacks** (`renderBodyCallback`, `renderFileInfoCallback`, `renderProgressCallback`), all sharing the universal `StatusSurfaceCallback` shape (see below). Replace any of the three default parts piecemeal; `null` returns yield to the library's polished default; `false` from body hides the surface entirely; string and element returns are memoized so progress-tick frequency is safe.
  - Polished out-of-the-box rendering: Lucide SVG status glyphs + a WAAPI-driven spinner for active uploads + a thin progress percent — all reachable as defaults through the same callback contract a consumer would override. Self-registers as `web-dropzone-indicator`.

- **Universal `StatusSurfaceCallback` contract** — shared by the indicator satellite AND the rolling list appearance on `<web-dropzone>`, so templates port between surfaces unchanged. Every surface exposes three structural callbacks:
  - `body` — the outer wrapper. Decides visibility (`return false` to hide), composes its own DOM, or yields to the library default (`null`).
  - `fileInfo` — current file identity (name / icon / status). No-op when there's no focal file.
  - `progress` — per-file + overall progress. `args` carries `{ currentFile, currentFilePercent, currentFileStatus, overallPercent, overallStatus, aggregate, files }` so templates like *"xyz.zip 47% — 3 / 10 done"* are one callback away.
  - Memoization is consistent across all three: string returns skip the DOM write when equal to the previous string; element returns skip when the returned node is already the slot's only child. Cache your spinner / element outside the callback and return the same instance each tick — surface skips the swap, WAAPI animations don't restart, focus / transitions in flight survive.
  - New module `src/status-surface.ts` exports the types (`StatusSurfaceArgs`, `StatusSurfaceCallback`, `StatusSurfaceResult`, `StatusAggregate`) and the helpers (`buildStatusSurfaceArgs`, `applyStatusSurfaceResult`, `computeStatusAggregate`, `pickCurrentFile`).

- **`createDropzoneSpinner(opts?)` helper** — exported from the package entry. Returns a polished `HTMLElement` with a Web Animations API rotation pre-attached, so any user callback can drop in a library-grade spinner without redoing the SVG. The element is safe to cache and re-mount many times; under identity-checked memoization the rotation never restarts. Customizable `durationMs`, `className`, `ariaLabel`. Sized to `1em` so it inherits the surrounding font-size.

- **Rolling list appearance gains the same three callbacks** — new `DropzoneConfig` keys `renderRollingBodyCallback`, `renderRollingFileInfoCallback`, `renderRollingProgressCallback`. Body callback wraps (or hides) the rolling container; the other two slot into the current row's file-info and progress areas. Default rendering unchanged — these only kick in when a callback is set.

- **Shared icon module `src/icons.ts`** — `STATUS_ICONS`, `STATUS_LABELS`, `ACTION_ICONS`, `ACTION_LABELS`, `actionForStatus`, and `createDropzoneSpinner` live in one place. `dropzone.ts` and the list/indicator satellites import from here so the Lucide visual language is enforced by construction — no more silent drift between renderers. Re-exported from the package entry so consumers writing custom callbacks reach the same icons the library uses internally.

- **`<web-dropzone>` store-readiness signal** — the store dispatches a `store-ready` CustomEvent (bubbles + composed) at the end of `initializeDropzone()`, and `DropzoneElement` exposes a `getStore()` accessor returning the underlying `WebDropzone`. Together these let satellites resolve their `for="<store-id>"` reference at any upgrade order: if the store is already ready when the satellite connects, `getStore()` returns immediately; otherwise the satellite listens for `store-ready` and completes wiring there. The race is centralized in a new `satellite-base.ts` helper (`resolveStoreElement`, `whenStoreReady`, `subscribeStoreEvents`) so all three satellites share the resolution + subscription plumbing.

- **`AddFilesOptions` + Mode B per-file upload routing on `FileState`** — `addFiles(files, opts?)` now accepts `{ uploadCallback?, uploadMetadata? }`. Each accepted file is stamped with both fields and they survive through pause / resume / retry. The upload loop picks `file.uploadCallback ?? config.uploadFileCallback` per file, so two pickers bound to the same store can route to different endpoints / buckets / tenants without ever exposing routing logic to the store itself. `uploadMetadata` is also exposed via `FileUploadContext.uploadMetadata` so handlers can read it inline. Mode A (single shared handler, no opts) is byte-for-byte unchanged.

- **`examples-architecture.html` — live demo page** — covers use cases A (convenience form), C (decoupled picker + list), Mode A (independent contexts), Mode B (shared queue with per-picker routing, including a live event log showing what the store dispatches), and the flagship E (floating indicator + slide-out drawer). Linked from the new ARCHITECTURE.md doc.

- **`file-progress` and `file-status-changed` events** — store-level substrate events for the satellite-renderer architecture (see ARCHITECTURE.md). `file-progress` (`{ id, progress, status, file }`) fires whenever a file's progress value changes; `file-status-changed` (`{ id, prevStatus, nextStatus, file }`) fires on every status transition. Both `bubbles: true, composed: true` so listeners in other shadow roots (future `<web-dropzone-list for=>`, `<web-dropzone-indicator for=>`, …) pick them up without polling. All status / progress mutations inside `WebDropzone` now route through a private `mutateFileState` helper, so the events fire consistently at every transition (manual `setFileStatus`/`updateFileProgress`, pause/resume/cancel/retry, the worker-pool upload loop, auto-retry snap-back). No rendering changes — this is plumbing for stages 2–4.

- **`file-updated` event** — catch-all post-mutation signal for any `FileState` field other than `progress` / `status` (which have their own dedicated events). Detail is `{ file }`, bubbles + composed. Fires from two places: (1) the preview-generation path when `previewUrl` lands on a file via `FileReader → data URL`; (2) the upload-success path when the handler-returned `FileUploadResult` merges `metadata` / `downloadUrl` / `previewUrl` / `name` onto the file. Internally gated by a `didMerge` flag so no-op writes don't dispatch. Was added as the architectural prep for the package split: with the core / renderer boundary now real, the renderer can't reach into core methods even by inheritance — it subscribes to `file-updated` to know when to re-render a row that's had a server-id stamped on it. BYO renderers (React / Vue / Lit) consume the same event for the same reason. New `FileUpdatedEventDetail` type exported from `@keenmate/web-dropzone-core`.

- **`progress-mode` attribute (optimistic / pessimistic)** — new `progress-mode` HTML attribute / `progressMode` JS property + `ProgressMode` type on `DropzoneConfig`, default `'optimistic'`. Establishes a contract between the handler and the component about what `onProgress(p)` means and what happens on failure:
  - **optimistic** — handler is free to call `onProgress` BEFORE bytes are server-acknowledged (e.g. as `XMLHttpRequest.upload.progress` ticks). On failure the component snaps `file.progress` back to the value it had at the start of the attempt — those unconfirmed bytes never landed, so the bar drops back to the last known-good offset. Resume-aware handlers then see that offset via `context.startBytes` on the next attempt.
  - **pessimistic** — handler is contracted to only call `onProgress` AFTER a chunk is server-acknowledged. On failure the component leaves `file.progress` alone — the bar moves forward only, or stops. Best when the handler can distinguish sent vs. acknowledged bytes.
  - Same `onProgress` wire in both modes; the difference is just whether the catch path snaps back. Wired through `ATTRIBUTE_TABLE` + pre-upgrade rescue + playground control (radio + persisted under `dz-upload-progress`); the playground's simulated handler is mode-aware and omits the speculative `onProgress(failAt)` call in pessimistic mode so the bar actually behaves forward-only.

- **State-driven button-selector count badge** — `.dz__button__badge` now carries `data-status` derived from `getOverallProgress().aggregateStatus` (same `error > uploading > paused > complete` priority as the overall bar). CSS attribute selectors flip its background to accent / warning / error / success colours, so a hidden errored file surfaces as a red badge even on a closed button-mode selector. Also:
  - **Shape is themeable**: `border-radius` switched from hard-coded `999px` to `var(--dz-button-badge-border-radius)`, defaulting to `var(--dz-border-radius-sm)` (rectangular, matches the parent button's corner). Set the variable to `999px` to bring back the pill.
  - **X/Y count format during uploads**: text reads `${completedCount}/${total}` while `hasActivity && aggregateStatus !== 'complete'` (uploading / paused / error). Collapses back to a single count when everything's pending (nothing started) or fully complete (X==Y would be redundant). `font-variant-numeric: tabular-nums` keeps the slash from jittering as the counter ticks.
  - Refresh is wired into `updateOverallProgress` (not just `updateSummary`), so the badge tracks per-tick state changes rather than only file-add/remove events.

- **Auto-retry diagnostics** — added `console.log` instrumentation around the auto-retry path (`runUpload`): handler-rejected entry, scheduled next attempt with computed `startBytes`, abort-during-delay, recursive attempt start, and exhausted-attempts. All tagged `[dz auto-retry]` so they're easy to grep / filter when diagnosing resume / pause / retry interactions.

- **Persisted UI state with custom-storage callback** — user-driven UI state (currently popover dimensions; `DropzoneState` interface is extensible) now survives page reloads when the new `storage-key` HTML attribute is set. Two callbacks let the app override the storage sink:
  - `persistStateCallback(key, state) => void | Promise<void>` — write to DB / server / wherever.
  - `loadStateCallback(key) => DropzoneState | null | Promise<…>` — corresponding read.
  - When callbacks are unset, the component reads/writes `localStorage` under the key `dz-state:${storageKey}`. Failures (callback throws, localStorage quota, private mode) are swallowed — the UI keeps working with in-memory state. Empty / unset `storage-key` disables persistence entirely.

- **Resizable popover (compact mode)** — `.dz__popover` now exposes the native CSS `resize: both` handle in the bottom-right corner. Floating UI's `autoUpdate` wraps `computePosition` so the box stays anchored to its trigger as it grows, and the new `size` middleware clamps `maxWidth` / `maxHeight` to `availableWidth/Height - 8px` so the user can't drag the popover past the viewport edge. `--dz-popover-min-width` / `--dz-popover-min-height` / `--dz-popover-resize` make the handle's behaviour themeable. Paired with the persistence flow above, the dimensions stick across reopens when `storage-key` is set — a `ResizeObserver` on the popover saves dimensions (debounced 250ms) and `openPopover` restores them before `autoUpdate` runs its first positioning pass.

- **Per-row pause/resume/retry button in popover compact mode** — `renderCompactItem` was missing the per-row action button (only the X was rendered), so a failed file inside the popover had no in-row recovery — the user had to close the popover, find the file in the inline list (if visible at all), retry it there, and reopen. The popover row now emits a dedicated `<td class="dz__popover__cell--action">` between progress and status, hosting the same `renderRowActionButton` used by list / detailed / grid. Class is `.dz__popover__row-action` (not `.dz__popover__action`) to avoid colliding with the existing header text-button. `patchPopoverRowInPlace` patches it per tick; `bindPopoverRemoveHandlers` also binds `[data-action="row-action"]` so clicks reach `handleUserActionClick`.

- **Aggregate-state icon on the popover summary line** — when the selection has any upload activity, the static paperclip 📎 in the `compact`-mode summary line is replaced by the same Lucide status icon used per-row, coloured by the overall `aggregateStatus` (priority `error > uploading > paused > complete`). So a closed popover sitting at "📎 9 files, 170 MB" now reads at a glance as "loader-circle 9 files…" while uploading, "circle-check (green) 9 files…" when all done, "circle-alert (red) 9 files…" when any failed. Patched live via `patchSummaryIcon` from `updateOverallProgress` so the icon swaps without rebuilding the click target. Falls back to paperclip when nothing has started yet.

- **Reorder-completed honoured live inside the popover** — the popover table couldn't use flex `order` (no effect on `<tr>`), so completed rows previously stayed put until the next full body rebuild. `patchPopoverRowInPlace` now tracks `row.dataset.status`; when a row crosses the complete ↔ incomplete boundary (and `isReorderCompletedEnabled` is on), `reorderPopoverRows()` walks `getOrderedFiles()` and re-`appendChild`s each `<tr>` — a real DOM move that fires once per transition (not per progress tick) and preserves click handlers.

- **Lucide status icons replace text status pills** — across list / detailed / grid / popover modes the per-row status surface is now an inline Lucide outline SVG: `clock` (pending), `loader-circle` (uploading — spins via `@keyframes dz-status-spin`), `circle-pause` (paused), `circle-check` (complete), `circle-alert` (error), `circle-x` (cancelled). Status colour is carried by `currentColor` on the SVG stroke so the existing six-tone palette (accent / success / error / warning / muted) applies unchanged. Width reservations dropped accordingly: `--dz-item-status-width` shrank from `8 × rem` to `2 × rem` and the popover status column from `7 × rem` to `2.4 × rem`. New CSS vars: `--dz-status-icon-size`, `--dz-status-spin-duration`. Each icon carries `title` + `aria-label` so the meaning is still discoverable on hover and to screen readers. Patchers gate on `data-status` so the SVG only re-injects when the status actually transitions (no per-tick churn).

- **Per-row pause / resume / retry action button** — Lucide `pause` / `play` / `rotate-cw` glyph that maps to `pauseFile(id)` / `resumeFile(id)` / `retryFile(id)` based on the file's current status. Rendered in list mode between filename and progress, in detailed mode as a sibling column between info and status, and in grid mode as one of the two big centred controls inside the hover scrim. Always emitted at the same DOM slot so column widths don't shift across status transitions; the `--hidden` modifier (visibility: hidden in list / detailed, display: none in grid) covers pending / complete / cancelled where no action applies. Wired through `data-action="row-action"` so the same delegation path as the X handles clicks; `actionForStatus(status)` is the single source of truth for the status → action mapping. New CSS vars: `--dz-item-action-*` (list / detailed slot) and `--dz-preview-action-*` (grid centered controls).

- **State-coloured progress bars** — `data-status` attribute on the row element (`.dz__file-item--list`, `.dz__file-item--detailed`, `.dz__preview-item`) drives a CSS-only progress-fill colour: `complete` → success, `paused` → warning, `cancelled` → muted, `error` → error. The error case also tints the bar's track (`color-mix … 18%` for list / detailed, `35%` for grid where the bar sits over a thumbnail and needs more weight) so a 0%-progress failure — e.g. an immediate HTTP 500 from the upload handler — reads as "tried and failed" instead of "nothing happened". `uploading` and `pending` keep the default accent. Inline patcher syncs `row.dataset.status` on every transition.

- **Grid full-cover hover scrim** — `.dz__preview-item__scrim` element (position: absolute, inset 0) fades from opacity 0 to `--dz-preview-scrim-bg` (default `rgba(0, 0, 0, 0.72)`) on tile hover. Rendered before the filename overlay / status / buttons in the DOM so document order stacks it behind them. Lets the action and remove buttons drop their per-button rgba pill backdrops — they read against a clean dark canvas instead of fighting variegated thumbnail content underneath.

- **Grid hover actions are large and centered** — `.dz__preview-item__hover-actions` flex-center container holds the pause/resume/retry button and the X side by side over the scrim. Buttons are now 44×44 px (`--dz-preview-action-button-size`) with 22 px icons (up from the 24 px corner pill). Border-radius defaults to `--dz-preview-action-button-border-radius` = `var(--dz-preview-item-border-radius)` so the controls read as rounded squares matching the cell's geometry — override to `50%` to bring back circles. When only one button is applicable (e.g. completed file → only X), the hidden slot collapses via `display: none` so the remaining control stays perfectly centred. New CSS vars: `--dz-preview-scrim-bg`, `--dz-preview-action-button-size`, `--dz-preview-action-icon-size`, `--dz-preview-action-gap`, `--dz-preview-action-bg-hover`, `--dz-preview-action-button-border-radius`.

- **Progress bar + status indicator in list / detailed / grid modes** — previously only the popover row carried the bar fill / progress text / status badge; the three inline list appearances showed only filename + remove button. Added a `.dz__file-item__progress` block (bar + reserved-width percent) to list and detailed renderers (plus inline patcher), and the grid tile now shows a bottom-edge `.dz__preview-item__progress-bar` plus a top-left `.dz__preview-item__status` corner icon. All three modes participate in the same in-place patching pipeline as the popover so upload activity is visible at a glance without opening the popover. New CSS vars: `--dz-item-progress-width`, `--dz-item-progress-text-width`.

- **Overall progress indicator** — aggregate upload progress strip modelled on FluentUI InputFile's `overallFooter`. Shows a single progress bar fed by `uploadedBytes / totalBytes` (completed files count for their full size, uploading files contribute `size × progress%`) plus a stats line: `"X of Y · uploadedBytes / totalBytes · Z failed · NN%"`. Rendered in three places:
  - Inline under the file list (`list` / `detailed` / `grid` / `badges` modes) via the new `.dz__overall-progress` strip — collapses via `:empty` when no upload activity.
  - Under the summary line for card+popover combinations so the bar is visible without opening the popover.
  - Inside the popover footer above the existing count/total-size totals row.
  - Refreshes on every `updateFileProgress` / `setFileStatus` tick so the bar tracks per-file progress live. Themable via `--dz-overall-progress-*` variables (bar height, stats font-size, percent color, etc.).

- **Retry-all support** — when any file is in the `error` or `cancelled` state, a "Retry all" button appears inside the overall progress stats line. Clicking it (or calling `retryAll()` / `retryFile(id)` programmatically) resets each errored file's status to `pending` and progress to `0`, then fires a new `file-retry` event per file (`detail: { file, files }`). Apps with an upload handler wired to `file-added` can wire the same handler to `file-retry` for bulk retry. New `retryCallback` config option mirrors the event.

- **Server-side file identity + delete hook** — modelled on svelte-fluentui's `FileUploadResult` / `metadata` flow. The `uploadFileCallback` handler can now return `Promise<void | FileUploadResult>` where `FileUploadResult` is a restricted partial (`metadata`, `downloadUrl`, `previewUrl`, `name`). The component merges those fields into the `FileState` atomically with the `status: 'complete'` flip — handlers cannot accidentally overwrite internal lifecycle fields. Apps stash server-assigned ids in `metadata` and read them back when the user removes the file.
  - New event: `file-deleted` (`detail: { file, files }`) — fires in addition to `file-removed` whenever the removed file had `status === 'complete'`. App wires it to a `DELETE /api/files/${file.metadata.serverGuid}` (or equivalent).
  - New config option: `deleteCallback` mirrors the event.
  - `clear()` and the popover's "Clear all" button also fire `file-deleted` for each completed file in the snapshot.

- **Per-row remove button is now layout-stable** — previously the X on a popover row only rendered when `status === 'pending'`, so it disappeared the moment an upload started and never came back. The button is now always in the DOM regardless of status, so adjacent column content stays aligned across the pending → uploading → complete transition.
  - New config option: `uploaded-deletable` HTML attribute (default `true`) / `isUploadedFileDeletable` config key. When `false`, the remove button on completed rows is hidden via `visibility: hidden` so the slot stays reserved but the button is inert. `removeFile(id)` still works programmatically — the flag only affects user-driven removal.

- **Resumable upload support** — pause now preserves `file.progress` instead of resetting it, and the upload handler receives a 4th `context` argument carrying `{ startBytes, startPercent, metadata, setMetadata(patch) }`. Handlers backed by HTTP `Content-Range` / tus.io / S3 multipart can read `context.startBytes` and `file.slice(context.startBytes)` to resume mid-stream after a pause. `context.setMetadata(patch)` lets the handler stash session URLs / upload-ids mid-stream so the next attempt (after pause or retry) can recover them via `context.metadata`. Behavior matrix:
  - **Pause → Resume**: progress preserved, handler sees `startBytes > 0` (mid-stream resume).
  - **Cancel → Resume**: progress reset, handler sees `startBytes = 0` (cancel is treated as fresh-start).
  - **Retry from error**: progress preserved, handler sees `startBytes > 0` (handler decides whether to continue via tus.io HEAD or restart at `onProgress(0)`).
  - Single-shot handlers can simply ignore the `context` arg — pause then becomes "abort + restart from 0" as before. See the new "Resume-aware upload" snippet on `examples-upload.html` for a tus.io-style handler.

- **Component-driven upload pipeline** — when `uploadFileCallback` is set, the component takes ownership of the upload lifecycle (modelled on svelte-fluentui's InputFile). Handler signature `(file, onProgress, signal) => Promise<void>` — the component runs a worker pool of size `concurrency` (default 1), awaits each handler, drives `file.status` from the Promise outcome, and exposes Pause / Resume / Cancel as first-class operations:
  - New attributes: `concurrency` (int, default 1) and `auto-upload` (bool, default true; when false, files stay pending until `uploadAll()`).
  - New JS-only props: `uploadFileCallback`, `uploadedCallback`, `retryPolicy` (`{ attempts, delayMs, backoff }` — defaults to a single attempt).
  - New public methods on the element: `uploadAll()`, `uploadFile(id)`, `pauseFile(id)`, `resumeFile(id)`, `cancelFile(id)`, `pauseAll()`, `resumeAll()`, `retryFile(id)`, `retryAll()`.
  - New file statuses: `paused` (resumable) and `cancelled` (manual retry needed). Both surface in the overall progress strip with dedicated colors and bulk action buttons (Pause all / Resume all) that gate on current state.
  - New event: `file-uploaded` (`detail: { file, files }`) — fires after the handler resolves successfully.
  - The legacy fire-and-forget pattern (`file-added` event + `updateFileProgress` / `setFileStatus`) still works when `uploadFileCallback` is unset — apps with their own upload manager keep full control.
  - Solves the "all toasts arrive at once" footgun where firing 10 parallel setIntervals from `file-added` made every upload finish within milliseconds of each other.

- **Orthogonal display-axis attributes** — file selection UI is now split into three independent axes:
  - `selector-appearance` — `card` (default, drop-zone) | `button` | `minimal` (icon)
  - `list-appearance` — `list` (default) | `detailed` | `grid` | `badges` | `popover` | `none`
  - `card-size` — `minimal` | `compact` (default) | `big`
  - The legacy `display-mode` attribute is still supported as a single-axis shorthand. When both are set, the explicit orthogonal attribute wins.

- **Button selector family** — `selector-appearance="button"` renders an accent-styled "Select files" button instead of a drop zone. No drag-and-drop on the button itself (file picker only).
  - New attribute `select-files-text` (default: "Select files") for the button label.

- **Minimal selector family** — `selector-appearance="minimal"` renders an icon-only button with an optional file-count badge. Click opens the picker; when paired with `list-appearance="popover"` and files exist, click toggles the popover.

- **Badges list appearance** — `list-appearance="badges"` displays picked files as composite removable badges. Class names (`.dz__badge`, `.dz__badge-text`, `.dz__badge-remove`) and CSS variables (`--dz-badge-*`) mirror web-multiselect's badge surface so a theme written against multiselect carries over. Useful for inline attachment UIs (Slack/Gmail patterns).

- **`show-thumbnails` attribute** — three-state image-preview flag for the file-list placeholder slot:
  - omitted → "auto" (on for `list-appearance="grid"`, off elsewhere — preserves prior grid behavior)
  - present / `="true"` → image files render their data-URL thumbnail in the slot, non-images fall back to the file-type icon
  - `="false"` → always icon, never thumbnail (even in grid)
  - Each list appearance has a single fixed-size placeholder slot driven by one CSS variable (`--dz-badge-icon-size`, `--dz-item-icon-size`, `--dz-popover-icon-size`). Setting the size to `0` collapses the slot entirely — no icon, no thumbnail.

- **`none` list appearance** — `list-appearance="none"` renders only the selector; the caller is responsible for displaying picked files (via the `.files` getter and `change` event).

- **Card density variants** — `card-size="minimal"` (single thin row), `card-size="compact"` (default), `card-size="big"` (tall showcase with explicit Browse button). Big card exposes a dedicated Browse button styled with the accent color.

- **Form-associated custom element** — `static formAssociated = true` + `ElementInternals.setFormValue()`. The element now participates in standard form lifecycle:
  - Submitting the surrounding `<form>` sends each selected file as a real `File` blob under the configured `name` attribute (same wire format as a native `<input type="file" multiple>`)
  - `formResetCallback()` calls `clear()` so `form.reset()` empties the selection
  - The element is visible in `form.elements` for programmatic access

- **`ATTRIBUTE_TABLE` pattern** — single source of truth for HTML attribute → config option mapping. Drives `observedAttributes`, initial parse, and `attributeChangedCallback`. Matches web-multiselect / web-daterangepicker conventions, so adding a new attribute is a one-line change to the table.

- **In-place attribute updates** — `attributeChangedCallback` now calls `updateConfig(partial)` to apply changes without destroying and recreating the underlying dropzone instance. Selection, drag state, and popover state survive attribute mutations.

- **DOM-row patching for progress / status updates** — `updateFileProgress(id, n)` and `setFileStatus(id, status, error?)` now patch only the affected file's row (in both the inline list and the open popover, if any) instead of rebuilding the entire list. Critical for upload pipelines that emit progress events at sub-100ms intervals across many files.

- **`customStylesCallback` injection at the top of the shadow root** — previously appended at the bottom, which broke `@import` and `@font-face` (both must appear at the top of a stylesheet). Now prepended, replacing any previously injected sheet on update.

- **`--dz-overlay-*` CSS variables** — drag-overlay colors / borders / sizes are now themed via:
  - `--dz-overlay-bg` (defaults to `color-mix(in srgb, var(--dz-accent-color) 92%, transparent)`)
  - `--dz-overlay-border`, `--dz-overlay-border-radius`, `--dz-overlay-color`
  - `--dz-overlay-icon-size`, `--dz-overlay-text-font-size`, `--dz-overlay-text-font-weight`
  - `--dz-overlay-gap`, `--dz-overlay-z-index`

- **New CSS variables for orthogonal display axes** — `--dz-button-padding`, `--dz-button-font-size`, `--dz-minimal-size`, `--dz-minimal-icon-size`, `--dz-badge-*` (height, border-radius, text/remove half splits, icon-size — mirrors `--ms-badge-*`), card-size variants (`--dz-dropzone-card-{minimal,big}-{min-height,padding,icon-size,text-font-size}`).

- **Size attributes accept human-readable units** — `max-file-size`, `min-file-size`, and `max-total-size` now parse both raw byte counts and human-readable forms with case-insensitive suffixes and optional whitespace: `"5MB"`, `"300kB"`, `"1.5GB"`, `"1024B"`, `"5 MB"`. Binary (1024-based) units, matching `formatFileSize()` on the display side. Aliases: `K`/`KB`, `M`/`MB`, `G`/`GB`, `T`/`TB`. Implemented via a new `'bytes'` parser type in the `ATTRIBUTE_TABLE` and exported as `parseBytes(raw)` for programmatic use. The JS getters (`.maxFileSize`, `.minFileSize`, `.maxTotalSize`) parse the attribute through the same helper, so `<web-dropzone max-file-size="5MB">` and `el.maxFileSize` agree.

- **Size / count validation cluster aligned with FluentUI's `InputFile`**:
  - **`min-file-size` / `minFileSize`** — reject files below N bytes (e.g. empty / corrupt zero-byte uploads). `code: 'size'`.
  - **`max-total-size` / `maxTotalSize`** — aggregate cap across the entire selection. processFiles() seeds a running total from existing files and increments per accepted file, so two files that each fit individually can't both squeak in past a cap that only one satisfies. `code: 'size'`. Mirrors svelte-fluentui's `InputFile.totalMaxSize`.
  - **`min-file-count` / `minFileCount`** — form-validity floor (not an add-time rejection). When `files.length < N`, the custom element calls `ElementInternals.setValidity({ valueMissing: true }, 'At least N files required')` so the surrounding form refuses to submit until met. Mirrors svelte-fluentui's `InputFile.minFiles`. Validity is re-synced on every files change and on `min-file-count` attribute change.
  - Limits hint in the popover now composes all caps + **dynamic "X left"** for `max-total-size` (e.g. `up to 5 MB total · 2.3 MB left`) and `max-file-count` (e.g. `up to 10 files · 7 left`) once files exist. The hint surface also picks up `min-file-size` (`min 1 KB each`) and `min-file-count` (`at least 3 files`).

- **`max-visible-files` attribute + "Show N more" toggle** — caps the rendered file rows and reveals the rest behind an end-of-list toggle. Mirrors svelte-fluentui's `InputFile.maxVisible`.
  - Attribute `max-visible-files` / config key `maxVisibleFiles` (int, default `7`; set to `0` to disable the cap and render every file)
  - Applies to inline list appearances (list/detailed/grid) — full-width "Show 5 more" / "Show less" button at the bottom (`.dz__show-more`); badges mode renders a compact "+5" / "−" counter pill (`.dz__badge--more`) that flows with the badge row
  - The popover is intentionally exempt — it already has an internal scroll container (`overflow-y: auto` on `.dz__popover__body` between fixed header + footer), so capping rows there would just add a redundant click. The popover renders every file.
  - Toggle state (`showAllList`) persists across add/remove and resets on `clear()`
  - New CSS vars: `--dz-show-more-{padding,margin-top,font-size,font-weight,color,bg,bg-hover,border,border-radius}`, `--dz-badge-more-{bg,color,bg-hover}`

- **`--dz-file-list-max-height` CSS variable** — caps the inline file-list container height with internal scroll. Default `none` (grow with content). Set to a length (e.g. `30rem`) to enable. Intentionally CSS-only (no companion HTML attribute) so there's a single mechanism for sizing. The popover keeps its own `--dz-popover-max-height` knob.

- **Filename dedupe on add** — `processFiles()` now rejects files whose name already exists in the selection (or appears twice within the same incoming batch). Without this, a repeat drop or "Add more" pick of `report.pdf` would queue two copies and upload it twice. Controlled by:
  - New attribute `dedupe-mode` / config key `dedupeMode`:
    - `'name'` (default) — reject if filename matches an existing file
    - `'name-size'` — reject only if both name AND size match (safer for distinct files that happen to share a name)
    - `'none'` — opt out, matches native `<input type="file">` behavior
  - Duplicates surface through the existing `files-rejected` event with `code: 'duplicate'` so existing rejection-handling UI still works
  - `ValidationResult.code` union extended with `'duplicate'`

- **Unified × remove-button glyph** — `.dz__file-item__remove`, `.dz__preview-item__remove`, and `.dz__popover__remove` now paint their × via the same `--dz-icon-remove` SVG mask used by `.dz__badge-remove` (and `.ms__badge-remove` in web-multiselect). The literal `×` text character is gone — the glyph is a CSS-mask `::before` that inherits the button's current color, so theming a single SVG re-skins every remove icon across the component family. New per-context size vars: `--dz-item-remove-icon-size`, `--dz-preview-remove-icon-size`, `--dz-popover-remove-size`/`-icon-size`/`-bg`/`-bg-hover`/`-color`/`-color-hover`. The old `--dz-item-remove-font-size` was renamed to `--dz-item-remove-icon-size`.

- **FluentUI-aligned popover shell** — `list-appearance="popover"` now matches the structure of svelte-fluentui's `InputFile` popover:
  - Header shows a live file-count label (`3 files`) instead of the static `Selected Files` title
  - `Add more` text button in the header opens the picker without dismissing the popover (the outside-click handler now also excludes the hidden `<input type="file">` so the synthesised click from `inputEl.click()` doesn't race the dismiss)
  - `Clear all` no longer rendered in destructive red — both header buttons share a flat text-button style (`--dz-popover-action-*`)
  - One-line limits hint under the header restates `accept` / `max-size` / `max-files` (falls back to `hintText` if set). Auto-hidden when there's nothing to show
  - Sticky-style overall-totals footer at the bottom: file count + total bytes. Auto-hidden when empty
  - Popover layout is a flex column with `header (auto) | body (flex:1, overflow:auto) | footer (auto)` — short lists size to content, long lists scroll between fixed header and footer
  - `updatePopoverContent()` now refreshes the count label and totals footer alongside the rows, and `processFiles()` calls it when the popover is open so adding files via "Add more" updates immediately

- **New popover CSS variables** — `--dz-popover-header-gap`, `--dz-popover-limits-padding/font-size/color/line-height`, `--dz-popover-action-padding/font-size/font-weight/color/bg-hover/border-radius`, `--dz-popover-actions-gap`, `--dz-popover-footer-padding/bg/border-top/font-size/color`.

- **Hub-style example pages** — restructured the demo site to match the web-multiselect family layout:
  - `index.html` rebuilt as a landing hub with a topic-card registry
  - `examples-shared.css` provides the shared visual shell (gradient header, `.card` panels, form groups, code blocks, notes, responsive grids)
  - Ten dedicated topic pages: `examples-{classic,validation,form-integration,templating,drag-overlay,compact,sizes,base-variables,theming,logging}.html`

### Changed

- **Add-files pipeline split into pure helpers** — `validateFile`, `dedupeKeyFor`, `isFileTypeAccepted`, and `createFileState` moved out of `WebDropzone` into a new `src/file-pipeline.ts` module as standalone functions. Everything in the module is stateless: no `this`, no DOM, no event dispatch. `processFiles` still orchestrates the stateful bits (running totals, dedupe set seed, emit events, re-render) but each per-file decision is now a one-shot function call you can test by handing in a config + a file and asserting the result.
  - `validateFile(file, config, existingFiles): ValidationResult` — the old in-class version pulled `this.config` and `this.files` implicitly; now both arrive as arguments. `ValidationConfig` is declared structurally so callers can pass the full `DropzoneConfig` or a minimal stub.
  - `dedupeKeyFor(file, mode): string` — was a `private` method that didn't read `this`. Lifted unchanged.
  - `isFileTypeAccepted(file, accept): boolean` — was `private` and read `this.config.accept!`. Takes the accept string as an argument.
  - `createFileState(file, id, opts): FileState` — `id` injected so tests can pin a deterministic value. The store still uses its own `generateFileId()` at the call site (`createFileState(file, generateFileId(), opts)`); behaviour identical.
  - No public API changes — `WebDropzone.addFiles` / `processFiles` keep their existing shape. The helpers are exported for direct use, but no consumer is expected to import them; the value is unit-testability for the trickiest paths in the core.

- **Satellite lifecycle unified via a `SatelliteElement` base class** — `<web-dropzone-picker>`, `<web-dropzone-list>`, `<web-dropzone-indicator>`, and `<web-dropzone-progress>` all extend a new abstract base in `satellite-base.ts` that owns the connection lifecycle: `connectedCallback` → resolve `for=` → `whenStoreReady` → `attachStoreSubscriptions` → `onStoreReady`, plus `disconnectedCallback`, `bindToStore`, and `teardownStoreBinding`. The race-resolution logic — which has been incrementally hardened (store-not-yet-upgraded, store-not-yet-connected, programmatic mount inside another shadow root) — now lives in exactly one place and can be tested once. Subclasses provide only what's genuinely satellite-specific:
  - `protected readonly satelliteTagName: string` — drives the "store not found" diagnostic.
  - `protected attachStoreSubscriptions(storeEl, store): () => void` — registers event listeners and returns the cleanup. Base manages the teardown.
  - `protected onStoreReady(storeEl, store): void` — first render + any one-time bind work (e.g. mounting the indicator's embedded list).
  - `protected setupBeforeBind(): void` — optional pre-bind DOM mutation, used by the indicator to push `data-position` / `data-drawer` before the store resolves.
  - `getStore(): WebDropzone | null` — promoted to the base class so all satellites expose it consistently. The indicator's bespoke copy is gone.
  - Picker still overrides `disconnectedCallback` (calls `super()`) to tear down its document-level drag listeners. Indicator no longer overrides — `setupBeforeBind` covers what `connectedCallback` used to do before resolution.
  - Internal naming aligned: the indicator's `attachSubscriptions` renamed to `attachStoreSubscriptions` to match the other three. The `programmaticStoreEl` field, the two cleanup-callback fields, and the four lifecycle methods all moved into the base, so each satellite shed ~50 lines of boilerplate. Public API surface unchanged — every method that was on each satellite still is (and any consumer that called `bindToStore` / `getStore` keeps working unchanged).

- **Five small TS helpers extracted to dedicated modules** — consolidation pass with no public API changes; all five removals were verified-identical duplicates.
  - **`escapeHtml`** consolidated into a new `src/dom-utils.ts` (and re-exported from `row-templates.ts` for any consumer that already pointed there). Was duplicated identically in `dropzone.ts`, `row-templates.ts`, `web-component-picker.ts`, `web-component-list.ts`, `web-component-indicator.ts`, `web-component-progress.ts` — six copies of the same `document.createElement('div').textContent → innerHTML` trick.
  - **`dispatchComposedEvent(target, type, detail?)`** in `dom-utils.ts` — every `new CustomEvent(type, { detail, bubbles: true, composed: true }); el.dispatchEvent(event)` pair (15+ in `dropzone.ts`, 2 in `web-component-list.ts`, 1 in `web-component.ts`) now routes through the helper. Both the `bubbles: true, composed: true` flags and the dispatch are encoded in one call.
  - **`createMicrotaskScheduler(fn)`** in `satellite-base.ts` — three satellites (`list`, `indicator`, `progress`) previously had identical `private scheduled = false; queueMicrotask(() => { scheduled = false; fn() })` blocks. The factory returns a closed-over deduped scheduler so each satellite declares one field initializer instead of a flag + method pair.
  - **`resolveEnumAttribute<T>(el, attr, allowed, fallback)`** in `satellite-base.ts` — generic attribute-to-typed-enum reader used by `selector-appearance` / `card-size` / `list-appearance` / `position` / `drawer`. Removes six private `resolve*` methods that all followed the same shape (`getAttribute → check against const tuple → cast or default`).
  - **`warnStoreMissing(elementName, forId)`** in `satellite-base.ts` — standard "store not found" `console.warn` for satellites. Four near-identical warns (with one variation in the indicator's wording) collapsed into one helper with consistent diagnostic text.
  - Net effect: ~140 lines of duplicated boilerplate removed, three new test-able units (`dispatchComposedEvent`, `createMicrotaskScheduler`, `resolveEnumAttribute`) extracted from class internals.

- **Popover arrow removed** — `.dz__popover__arrow` element, Floating UI `arrow` middleware wiring, and `--dz-popover-arrow-{size,bg}` CSS vars all gone. The popover now sits as a clean floating panel with no pointer back at the trigger; the trigger's own hover/active states are sufficient for the relationship to read.

- **`examples-upload.html` — single consolidated Playground** — replaces the prior six-scenario layout (and the subsequent Playground + Resume split) with one card that covers every flow the component supports: a control panel for selector / list / mode / success rate / concurrency / per-file duration / **resume support**, the dropzone, and a handler-invocation log panel underneath. Every control persists to `localStorage` under `dz-upload-*`. The handler is resume-aware and rolls the success / failure outcome at the start of each attempt, choosing a random failure point ahead of the current progress so failures land mid-stream instead of always at 100% (a 10% success rate now reads as a series of "fail at 30%, retry from 30%, fail at 60%, …" attempts rather than "fail at 95% forever"). Log tags distinguish `[Start]` (fresh), `[Resume]` (mid-stream after pause, honored `startBytes`), `[Retry]` (fresh after failure / resume disabled), `[Done]`, `[Fail]`. The "Resume support" toggle lets you compare resume-aware vs. single-shot handler behaviour without writing two demos. Bottom of the page still includes copy-pasteable real-upload snippets — single-shot `XMLHttpRequest` and a tus.io / Content-Range resume-aware sketch. Wired into the demo hub.

- **`examples-shared-toast.js` — minimal in-page toast service for the demo pages** — vanilla JS, no deps, one file. `toast.info / success / warn / error (message, { title?, timeout? })`. Wired into `examples-classic.html` so every dropzone's `files-rejected` event surfaces as a grouped toast (one per rejection code, with "+N more" when several files share a reason). Useful for seeing `max-file-count` overflow, dedupe, and per-file validation in action.

- **Badge typography + dimensions aligned with web-multiselect** — the badge surface now reads as part of the same component family rather than a heavier dropzone-specific variant:
  - `--dz-badge-font-size`: `base-font-size-sm` (1.4) → `base-font-size-xs` (1.2) — tighter, control-style glyphs
  - `--dz-badge-font-weight`: `medium` (500) → `semibold` (600) — matches `--ms-badge-font-weight`
  - `--dz-badge-remove-width`: `2.4 × rem` → `2.7 × rem` — square pill end equal to badge height (matches `--ms-badge-remove-width`)
  - `--dz-badge-icon-size`: `1.8 × rem` → `1.4 × rem`, `--dz-badge-icon-font-size`: `1.4 × rem` → `1.2 × rem` — proportionate to the new font
  - `--dz-badge-text-bg-hover`: `--dz-primary-bg-hover` (grey) → `--dz-accent-color-light-hover` (on-brand tint)

- **Badge default radius now tracks the dropzone card** — `--dz-badge-border-radius` defaulted to `999px` (pill); now defaults to `var(--dz-dropzone-border-radius)` so the badge and card surfaces share one rounded language. Override `--dz-badge-border-radius: 999px;` to restore the pill shape, or set `0` for square. Multiselect parity is preserved on the variable surface — only the default value differs (multiselect uses `--ms-border-radius-sm`).

- **Drag-overlay positioning uses CSS variables** — `_modifiers.css` owns the overlay layout (`position: fixed`, `z-index`, colors, padding, gap); only the rect-derived inline positions (`top`, `left`, `width`, `height`) are set inline from `getBoundingClientRect`.

- **CLAUDE.md rewritten** — reflects actual current state (no dead `<T>` generic claims, no references to deleted `multiselect.ts` / `virtual-scroll.ts`, no stale `previewCache` mention, accurate CSS file list, ATTRIBUTE_TABLE flow documented).

### Fixed

- **Multiple `<web-dropzone-picker>`s all highlighted at once during a drag (per-picker highlight was page-global).** The card picker's `dragActive` highlight was driven by **document-level** `dragenter`/`dragleave` events (a shared depth counter wired in `wireDragOverlayTarget`), so any drag anywhere on the page toggled *every* picker's `dz__dropzone--active` together. In a multi-picker layout (e.g. Mode B: Picker A + Picker B side by side) dragging over one bucket did not distinctly highlight it, and moving the cursor between buckets lit up both. The highlight is now scoped to each picker's own surface via an enter/leave counter on its `.dz__dropzone` element; document-level listeners are reduced to a `drop`/`dragend` reset safety net (they no longer *activate* the highlight). `setDragActive` also toggles the live card's class + prompt text in place instead of re-rendering, so the drop target isn't destroyed mid-drag. The `examples-architecture.html` "topology in one diagram" was also cleaned up (2-column grid instead of hand-counted space alignment, which overlapped).
- **Indicator CSS variables not actually overridable** — `_indicator.css` referenced seven `--dz-*` variables that were never declared in `_variables.css` (only as inline fallbacks at each call site). Theme overrides targeting `:host { --dz-accent-bg: … }` had no effect because the cascade resolution found the inline fallback before any `:host` declaration. The fallbacks had also drifted to different concrete colors than the rest of the dropzone palette (`#dc2626` for error vs. the canonical `#ef4444`, `#1a1a1a` for text vs. `#111827`, etc.), so the chip read as a slightly different visual language from the rest of the component. Now declared on `:host` in `_variables.css`: `--dz-accent-bg` / `--dz-error-bg` / `--dz-warning-bg` / `--dz-success-bg` as `color-mix(in srgb, var(--dz-{semantic}-color) 10%, transparent)` so they re-derive automatically from a single accent override; `--dz-surface-color` and `--dz-hover-bg` as semantic aliases of the existing `--dz-background` and `--dz-primary-bg`. All thirteen inline fallbacks stripped from `_indicator.css` per the documented "no fallback outside `:host`" discipline. Also corrected the indicator's `--dz-text-color` references to use the canonical `--dz-text-color-1` (one of the existing FluentUI-style `--dz-text-color-{1,2,3,4}` levels). A theme written against the multiselect's semantic palette now ports onto the dropzone indicator without per-component re-declaration.

- **Sibling drop overlay lingered ~350ms after a drop on its neighbour** — in a split-overlay layout (two `<web-dropzone>` instances each targeting one half of a shared region), dropping a file on one half left the other half visible until its own dragover-pulse heartbeat timed out — the dropped half cleaned up immediately, the sibling looked frozen. `removeOverlay()` now dispatches a `dz:overlay-drag-ended` event on `document` after its own cleanup; every alive overlay registers a listener for that signal in `createOverlay` and tears itself down on receipt. The cascade is bounded because the listener is removed before the broadcast fires (self-receipt impossible) and each subsequent `removeOverlay` early-bails when `dragOverlay` is already null. Works for drop, Esc, heartbeat-timeout, and `window.dragend` paths uniformly.

- **Cursor slowly crossing between sibling drop overlays made the one being left disappear too early** — the overlay's own `dragleave` handler only bailed when `relatedTarget` was inside the same overlay's children. Crossing the seam between two split overlays made `relatedTarget` point into the *neighbour* — not contained — so the leaving side called `removeOverlay()` immediately, leaving a ~half-second gap with only one overlay visible until the cursor was firmly inside the other. The handler now also bails when `relatedTarget.closest('.dz__overlay')` matches — the cursor is over a sibling overlay, the drag is clearly continuing, the heartbeat is enough to close us if it actually ends. Visible symptom in `examples-split-overlay.html`: the left half blinked out while the cursor was still near the centreline.

- **Multi-pair drag flicker (two split-overlay layouts on one page)** — follow-up to the cursor-crossing fix above. With two editor shells on a page (four overlays total), dragging from pair A → through the gap between editors → into pair B made `dragleave` fire with `relatedTarget` *outside* any overlay (it pointed at the page background). The `relatedTarget.closest('.dz__overlay')` guard didn't match, so the leaving overlay called `removeOverlay()` → which dispatched `dz:overlay-drag-ended` → which tore down all four overlays mid-drag. The drag was still very much alive; the next `dragenter` rebuilt the overlays in pair B, producing a visible flash on every editor-to-editor crossing. Removed the trailing `removeOverlay()` call from the `dragleave` handler entirely — `dragleave` now only emits `overlay-leave` and reverts hover styles, never tears down. Termination is owned by the dragover-pulse heartbeat (already canonical for "drag is still alive"), `drop`, `window.dragend`, Esc, and the sibling-broadcast signal. Verifiable in the new "Stress test: two editors on one page" card in `examples-split-overlay.html`.

- **Drag overlay rendered without any styling** — `createOverlay` appended its `.dz__overlay` div to `document.body` (light DOM) so the overlay could cover targets anywhere on the page, but the `.dz__overlay*` rules in `_modifiers.css` are scoped to the dropzone's shadow root. Result: `position: fixed`, background, border, z-index, layout — none of them applied; only the inline `top/left/width/height` were present, and without `position: fixed` those are inert. The overlay's text just flowed into the document body in normal flow, visually mixed with the target. `createOverlay` now reads themable values from the host's `--dz-overlay-*` custom properties (with fallbacks) and inlines `position: fixed`, layout, background, border, color, z-index, and pointer-events directly on the overlay element + content. Fade-in is driven by WAAPI (`element.animate(...)`) so no global `@keyframes` is needed either. The `.dz__overlay*` CSS rules in `_modifiers.css` are retained as escape hatches for consumers who want to globally re-style the overlay.

- **Overlay never closed on Esc during external file drags** — `createOverlay` registered a `document.addEventListener('keydown', ...)` to close on Esc, but during a native OS file drag (file dragged in from the desktop) browsers route Esc to drag-cancel at the OS level and never dispatch a `keydown` to the page. Keydown only works for in-page-initiated drags. Added a dragover-pulse heartbeat: while the overlay is open, every `dragover` (on the overlay and on `window` in capture phase) stamps `overlayLastDragoverAt`. A 150 ms `setInterval` checks the gap; if no pulse arrives for >350 ms the drag is gone (Esc, dropped on nothing, dragged outside the window) and `removeOverlay()` runs. Added `window.dragend` as belt-and-braces for in-page drag sources. The keydown listener is kept so in-page drags still close instantly on Esc instead of waiting the 350 ms timeout. All four listeners + the interval are torn down in `removeOverlay()`.

- **`el.overlayTarget = HTMLElement` stringified the assignment** — the property setter on `DropzoneElement` was typed `set overlayTarget(value: string)` and routed straight through `this.setAttribute('overlay-target', value)`. When the JS property was assigned an `HTMLElement` (e.g. `el.overlayTarget = document.body`), `setAttribute` coerced it to `"[object HTMLBodyElement]"`; `setupOverlayTarget` then resolved that via `document.getElementById(...)` → `null` → no dragenter listener registered, no overlay ever showed. The setter now branches on type: `HTMLElement` is stored on a new private `_overlayTargetEl` field, the stale `overlay-target` attribute is removed, and `dropzone.updateConfig({ overlayTarget: value })` is called directly. `string` keeps the existing attribute path. `null` / `""` clears both the attribute and the field. The getter prefers the element when set programmatically.

- **HTMLElement overlay target assignments before initializeDropzone() were lost** — even with the property setter fix above, the `dropzone?.updateConfig(...)` call was optional-chained because the underlying store may not exist yet (custom-element upgrade order is not deterministic; the script-block assignment could fire before the inner `WebDropzone` was constructed). When that happened, the element was preserved on `_overlayTargetEl` but `buildConfig()` only read from attributes (`parseAttributesFromTable`) — so the eventual `initializeDropzone()` built a config with `overlayTarget: undefined`, `setupOverlayTarget()` bailed, and no dragenter listener was registered. `buildConfig()` now layers `_overlayTargetEl` on top of the attribute-derived config so a programmatic assignment survives the initial init (and any later reinit). Visible symptom in `examples-drag-overlay.html`: the full-page demo behaved like a normal compact dropzone instead of covering `document.body` on drag.

- **ESM evaluation order in `src/index.ts`** — satellite element modules were imported via side-effect at the bottom of `index.ts`, but the named imports at the top from `./web-component` had already triggered evaluation of the store module first. Result: a satellite element on the page could upgrade before its sibling `<web-dropzone>` store, hit its `for=""` lookup, find nothing, and log "store not found". Fixed by reordering the top-of-file named imports so `./web-component-picker`, `./web-component-list`, and `./web-component-indicator` are pulled in before `./web-component`. The redundant side-effect imports at the bottom are removed.

- **Satellite store resolution tolerates un-upgraded hosts** — `satellite-base.ts` used a `'getStore' in storeEl` duck-type to detect a `<web-dropzone>` store. That check fails for an un-upgraded custom element (the method lives on the prototype, not the instance), so satellites that connected before the store's `customElements.define` call logged a false-positive "store not found". Switched to a tag-name check (`tagName === 'WEB-DROPZONE'`) plus a `typeof storeEl.getStore === 'function'` guard inside the rAF-driven wait loop.

- **`<web-dropzone-indicator>` embedded drawer list connected before its store binding was set** — the indicator's drawer populated its body via `innerHTML`, which spawned the embedded `<web-dropzone-list>` satellite with `for=""` empty. The list logged "store not found" on every drawer open. The embedded list is now constructed imperatively (`createElement` + `bindToStore(storeEl)` + `appendChild`) so the binding is in place before `connectedCallback` fires.

- **`htmlToElement` lost `<tr>` / `<td>` fragments** — the helper used `<template>.innerHTML = html` to turn a callback's HTML string into a DOM node. That works for `<div>` / `<span>` but for `<tr>` / `<td>` / `<th>` / `<tbody>` / `<thead>` / `<tfoot>` the HTML parser's "in body" insertion mode strips or rearranges the tags, leaving `firstElementChild` null. The visible symptom in structural-mode table demos: `patchFileRow`'s per-tick row swap silently no-op'd, so pause / resume / retry icons never updated and the row's progress visually froze. Added context-aware parsing — bare table-content fragments are now parsed inside the appropriate parent element.

- **Stale attribute names in `examples-validation.html` prose** — body copy referenced `max-size` / `max-files`, which were renamed to `max-file-size` / `max-file-count` earlier in this cycle. Demos themselves were correct; just the surrounding text was out of date.

- **`<web-dropzone-indicator>` `renderBodyCallback` returning `false` didn't actually hide the chip** — the body callback's `false` return runs `chipEl.hidden = true`, which should let the UA `[hidden] { display: none }` rule kick in. But the chip's class rule (`.dz__indicator__chip { display: inline-flex }`) has the same specificity as `[hidden]` and won on source order — so the attribute was set but the box stayed visible. Visible symptom: scenarios B and C in `examples-architecture.html` left a stale chip (last-uploading filename, or a frozen spinner) hanging around after the queue drained. Added explicit `.dz__indicator__chip[hidden] { display: none }` plus `:host([hidden]) { display: none }` as belt-and-braces in `_indicator.css`. Same return values now actually hide.

- **Default chip label leaked between custom `fileInfo` and `progress` slots** — the indicator's polished OOB body has three slots (file-info / label / progress); the middle label renders the aggregate summary ("1 uploading", "3 done", …). When a consumer set `renderFileInfoCallback` and `renderProgressCallback` but left `renderBodyCallback` alone, the default label kept showing — sandwiched between the user's custom slots — so a template that wanted `[xyz.zip] [@ 12.6 MB/s]` actually rendered `[xyz.zip] [1 uploading] [@ 12.6 MB/s]`. Once you're customizing structural slots, the OOB aggregate is visual noise. `refreshProgressSlot` now hides the default label whenever either slot callback is set; consumers who want a description alongside custom slots can either bake it into their slot returns or own the whole chip via `renderBodyCallback`.

- **Optimistic snap-back to baseline on upload failure** — previously the handler's `onProgress(p)` callbacks during an attempt updated `file.progress` in place, and a failed attempt left those speculative bytes "committed" — so the bar visibly peaked at the failure point (e.g. 94%) and a manual retry would see `context.startBytes` reflecting that inflated offset, even though the server hadn't acknowledged anything past the previous baseline. `runUpload` now snapshots `baselineProgress = file.progress` at the start of every attempt; the catch path (when not aborted) snaps `file.progress` back to that baseline before the retry / error decision runs. Resume-aware handlers therefore continue from the last known-good offset on the next attempt, not from the over-reported failure point. Behaviour gated on `progressMode === 'optimistic'` — pessimistic mode never reports speculative bytes in the first place, so there's nothing to snap back.

- **Auto-retry preserves `file.progress` between attempts** — the auto-retry path in `runUpload` previously hardwired `file.progress = 0` before re-queueing, so the second attempt always started from scratch even with `Resume support: On`. This was inconsistent with manual `retryFile` (which already preserved progress) and meant a resume-aware handler couldn't continue from a partial offset across an auto-retry boundary. Auto-retry now preserves `file.progress` to match the manual retry path: the COMPONENT keeps the offset, the HANDLER decides whether to continue (resume-aware) or restart (`onProgress(0)` on its first tick). Pairs with the snap-back fix above — the baseline that auto-retry hands to the next attempt is always the last known-good offset.

- **Pause during auto-retry delay leaves file stuck "uploading"** — when the user clicked pause during the `await new Promise(setTimeout(delay))` between auto-retry attempts, `pauseFile` took the `if (ctrl)` branch (the previous attempt's controller was still in the `controllers` map; the outer `runUpload` hadn't reached `finally` yet) and called `ctrl.abort()` — but never updated `file.status`. The retry path's delay-wakeup then saw `pausedIds.has(id)` and bailed out with `return`, leaving the row visibly "uploading" forever even though no handler was running. `pauseFile` now always flips `file.status` to `'paused'` synchronously when applicable, regardless of whether a live controller exists. Idempotent with the catch-path flip — if a handler IS in flight, its rejection-handler runs after `pauseFile` returns and the re-flip is a no-op.

- **Reorder + max-visible cap: completed file slid only to end of visible window** — the inline-list reorder uses CSS `order: 1` on completed rows, which reorders within the rendered DOM only. With `max-visible-files="N"` active, the rendered DOM is just the first N files — so a file completing while there were still hidden files behind the "Show more" toggle would slide to the bottom of the visible bucket, not past the toggle to the actual bottom of the full list. `patchFileRow` now captures the pre-patch `data-status` and, when a row crosses the complete ↔ incomplete boundary AND `isReorderCompletedEnabled` is on AND a `maxVisibleFiles` cap is active AND the user hasn't already expanded via "Show more", calls `renderFileList()` to re-slice the visible window. The completed file drops out of view and the next unresolved file from the hidden pool slides up. Cheap because it only triggers on the rare status transition, not per progress tick.

- **Pending status icon hidden in manual upload mode** — when `auto-upload="false"` the file just sits in `pending` until the consumer triggers `uploadAll()`, so the per-row clock icon read as "stuck" rather than "waiting to upload". A `.dz__container--manual-upload` modifier (mirror class on the detached popover, `.dz__popover--manual-upload`) now hides every per-row `pending` status surface via `visibility: hidden` so the slot stays reserved and the icon swaps in the moment the file actually starts uploading. Affects all list appearances (list / detailed / grid / badges) and the popover row.

- **Popover row icons vertically misaligned** — the row height in the popover is dominated by `.dz__popover__placeholder` (24-32px square depending on `--dz-popover-icon-size`), but the right-side inline-flex spans (`.dz__popover__status`, the new `.dz__popover__row-action`, `.dz__popover__remove`) were sitting on the text baseline and reading a few pixels above the placeholder's vertical centre. Each icon container now has an explicit `height` matching the placeholder plus `vertical-align: middle`, so all five row-icons share one centerline.

- **CSS class collision: `.dz__popover__action` (header text-button vs. per-row icon button)** — the new per-row pause/retry button was named `.dz__popover__action`, the same class used by the existing header `Add more` / `Clear all` text-buttons. The two rule blocks cascade-merged, breaking sizing on both. Per-row class renamed to `.dz__popover__row-action` (both CSS and the TS `renderRowActionButton(file, 'dz__popover__row-action')` / `patchActionButton` callsites).

- **Retry from error no longer hardwires `file.progress = 0`** — `retryFile()` previously reset progress to 0 before re-queueing, so a resume-aware handler couldn't continue from the partial offset even when the server had valid state. The behaviour was inconsistent with pause/resume (which preserves progress and lets the handler decide). Now retry behaves the same way: the component flips status to `pending` and re-queues, but leaves `file.progress` alone — handlers see `context.startBytes > 0` and can choose to HEAD the upload URL and continue (tus.io / Content-Range) or call `onProgress(0)` to restart. Cancel→Resume still resets to 0, matching the explicit-restart intent of cancellation.

- **Grid action button visible for files with no applicable action** — `.dz__preview-item__action--hidden { display: none }` was defined earlier in the cascade than `.dz__preview-item__action { display: flex }`; the two rules have identical specificity (0,1,0) so the later one won and the action button stayed visible on completed / pending / cancelled files (where `actionForStatus` returns `null`). Moved the grid `--hidden` rule to immediately after the action/remove button definition so `display: none` wins the cascade. Affected only grid; list / detailed use `visibility: hidden` (separate rule, no cascade collision).

- **Popover X click was lost on rows that survived a body rebuild** — `openPopover` bound a click handler that called `removeFile` *and* `updatePopoverContent`, but `bindPopoverRemoveHandlers` (used for body rebuilds and per-tick re-binds) only called `removeFile`. As soon as anything triggered a body rebuild (e.g. adding more files via "Add more"), subsequent X clicks updated `this.files` but never refreshed the popover — the row stayed visible until the popover was reopened. The bug surfaced as "X on cancelled item doesn't delete it" but applied to every status after the first body rebuild. Unified: `bindPopoverRemoveHandlers` is now the single source of truth and `openPopover` calls it instead of its inline duplicate.

- **Per-row remove button rebuilt on every progress tick** — `patchFileRow` did `existingRow.replaceWith(next)` on every `updateFileProgress` / `setFileStatus` call, so the X button was destroyed and recreated 20+ times per second during an upload. Clicks were swallowed when they landed during a rebuild. Replaced with in-place patchers (`patchPopoverRowInPlace`, `patchInlineRowInPlace`) that surgically update the bar fill, progress text, status pill text + modifier class, uploading-animation class, and remove button hidden state. The row's DOM (including the remove button) is preserved across the entire upload lifecycle. Custom `renderFileItemCallback` still gets the full `replaceWith` since we can't introspect its DOM shape.

- **Overall progress strip's action buttons rebuilt on every tick** — `patchFileRow` did `footerEl.innerHTML = getFooterContent()` per tick, which threw away and re-created Pause all / Resume all / Retry all on every progress update. Clicks were dropped when they landed during a rebuild. New `refreshOverallProgress` patches the bar fill, counts span, percent text in place every tick and only rebuilds the actions group when its visible button set crosses a threshold (signature stashed in `container.dataset.dzButtonsSig`). New `refreshPopoverFooter` does the same for the popover footer — totals row spans get span-by-span text patches.

- **Overall progress strip layout shifted as buttons appeared / disappeared** — counts span had no `flex: 1`, so the three siblings (counts / actions / percent) redistributed space via `justify-content: space-between` whenever the button set changed, sliding the percent left/right. Adopted FluentUI's pattern: `flex: 1 1 auto` on counts (pushes everything else to the right edge), `min-width: 3.6 × rem` + `text-align: right` on the percent (reserved width for "100%"), `font-variant-numeric: tabular-nums` on the stats line (digits don't jitter as the percent rolls over), and `flex: 0 0 auto` on the actions wrapper.

- **Overall progress bar jumped back during resume** — during Resume all, files briefly transitioned `paused → pending → uploading`. `getOverallProgress()` only counted partial bytes for `uploading` and `paused`, so the `pending` window dropped each file's bytes from `uploadedBytes` for a microsecond — but the bar's CSS `transition: width 0.3s ease` made the drop visible as a 300ms visual jump down then back up. Now every non-complete file with reported progress contributes `f.size × f.progress/100` regardless of status, so the overall percent stays stable across the transition. Also covers `error` / `cancelled` so retries don't lose the headroom either.

- **`resumeAll()` reset progress to 0** — I fixed `resumeFile()` to preserve progress for paused files (so handlers see `context.startBytes > 0` and can resume mid-stream), but missed the bulk version. `resumeAll()` still did `file.progress = 0` per file, so handlers always saw `startBytes = 0` and restarted. Removed the reset — bulk resume now preserves progress just like the per-file version.

- **Paused files' partial bytes missing from the overall readout** — `getOverallProgress()`'s `paused` branch only incremented `pausedCount`, never added `f.size × f.progress/100` to `uploadedBytes`. So pausing five files mid-upload made the overall bar drop to 0% even though the server had real partial state. Now paused contributes to bytes just like uploading. (Subsequently expanded to cover every non-complete state — see the jump-back fix above.)

- **`file-deleted` only fired for completed files** — apps using tus.io / Content-Range / S3 multipart need to clean up partial server state too (DELETE the session URL stashed via `context.setMetadata({ uploadUrl })` during a paused-then-removed upload). New helper `hasServerSideState(file)` returns `true` when `status === 'complete'` OR `file.metadata` is non-empty, and `file-deleted` now fires whenever it does. `clear()` and the popover's "Clear all" also use the same rule.

- **Custom element pre-upgrade property trap** — `<script type="module" src="/src/index.ts">` registers the custom element, but examples-upload.html's inline wiring module ran *first* in document order (modules execute deferred but in-order). Setting `dz.uploadFileCallback = handler` on an un-upgraded `<web-dropzone>` installed it as an own property on the element instance. When the element later upgraded, its prototype setter was shadowed by the own property forever — the setter never fired, `_uploadFileCallback` stayed `null`, and no upload pipeline activated. Two fixes:
  - Standard upgrade rescue pattern in `DropzoneElement` constructor — iterates `UPGRADEABLE_PROPS`, snapshots any own-property value, `delete`s the shadow, and reassigns so the prototype setter runs. Defensive for any consumer of the npm package.
  - Demo wiring gated on `customElements.whenDefined('web-dropzone')` for belt-and-suspenders.

- **Floating-point progress displayed in popover row** — `${file.progress}%` printed raw, so handlers that incremented by non-divisors of 100 (e.g. `100/30 = 3.333…`) showed `50.000000000001%`. Formatted with `.toFixed(1)` so the row always reads `xx.x%`. Underlying `file.progress` stays as a float for smooth bar fill.

- **CSS specificity leaks onto button / minimal selectors**:
  - `.dz__host button` base reset (`background: none; border: none; padding: 0`) had specificity (0,1,1), beating the new `.dz__button` / `.dz__minimal` class rules (0,1,0) — leaving the accent button invisible and the minimal selector borderless. Wrapped the reset in `:where()` so its specificity drops to (0,0,0) and any class-targeted rule trivially wins.
  - `.dz__dropzone:hover:not(.dz__dropzone--disabled)` from the card base painted a hover background on the button / minimal wrappers. Moved to `.dz__dropzone--card:hover:not(...)` so it only applies to the card family.
  - `.dz__dropzone:focus-within` outlined the entire button / minimal wrapper on keyboard focus, doubling up with the button's own `:focus-visible` ring. Scoped to `.dz__dropzone--card:focus-within`.

- **Button / minimal wrapper full-width stretching** — the wrapper is `display: inline-block` but was being stretched to the full width of the parent `.dz__container` because flex containers default to `align-items: stretch`. Added `align-self: start` to both `.dz__dropzone--button` and `.dz__dropzone--minimal` so they take their natural content width.

- **Popover limits hint stuck on stale "X left"** — the limits hint's `X left` segments for `max-total-size` and `max-file-count` are computed from `files.length`, but `updatePopoverContent()` was only refreshing the count label, body, and footer (the inline comment incorrectly described the hint as "static"). Opening the popover at 2 files and growing the selection to 6 via "Add more" left the hint claiming "8 left" — the value frozen at popover-open time. Now refreshed alongside the other dynamic surfaces.

- **Minimal selector count badge never appeared** — `.dz__minimal__badge` was rendered conditionally inside `renderSelector()` (only when `files.length > 0` at build time) and the selector was only built once, so the badge was always absent. Added an in-place `updateSelectorBadge()` patcher hooked into the `updateSummary()` post-change reflection so adding files now updates the top-right corner badge in real time. Patch (rather than re-render) so the hidden `<input type="file">` and its `change` listener survive.
  - The same patcher also wires a new `.dz__button__badge` on the button selector (renders only when files exist), so inline-attachment patterns like `selector-appearance="button" list-appearance="badges"` show the picked count on the trigger. Uses `--dz-accent-color-active` (darker accent) so it stays visible against the button's accent background — the minimal badge's same-accent fill would blend in.

- **Popover "Add more" picked files but didn't add them** — the popover's `Add more` handler called `inputEl.click()` to open the native picker. The resulting synthetic click bubbled back through the dropzone (where the input is mounted) and hit `handleClick`, which called `inputEl.click()` *again*. The second call within the same user-activation tick replaced the in-flight file dialog, so when the user finished picking files the `change` event arrived with an empty FileList. Added a `e.target === this.inputEl` short-circuit at the top of `handleClick` so the synthetic click is acknowledged once and not re-fired. Also fixes the same latent recursion on the standard card-click → browse flow.

- **`max-file-count` overflow rejected the entire batch instead of just the overflow** — `validateFile()` returned `code: 'count'` as soon as `files.length >= maxFiles`, so dropping 5 files into a zone with 3 free slots rejected ALL 5 instead of accepting the first 3 and rejecting the 2 overflow files. The count check moved into `processFiles()` and now tracks a `runningCount` that accepts what fits and rejects only the remainder. Matches FluentUI's `addFiles()` semantics.

- **`accept="*/*"` rejected every file** — `isFileTypeAccepted()` matched `*/*` against the generic MIME-wildcard branch (`endsWith('/*')`), stripping the suffix to produce the bogus prefix `*/` and then comparing it against `file.type.startsWith('*/')` — always false. Every file was silently rejected via `files-rejected`, leaving the file list permanently on the "No files selected" empty state. Added a universal-wildcard short-circuit so `*` and `*/*` both mean "accept anything", and a no-op early return when the trimmed accept list is empty.

- **Grid mode thumbnails never refreshed** — `generatePreview()` only re-rendered the list when the legacy `displayMode === 'grid'`, so setting only the new `list-appearance="grid"` (without `display-mode="grid"`) left each tile permanently on the placeholder icon. Switched to `patchFileRow(file)` — single-row patch via the existing diff path that works for any axis configuration and any list appearance.

- **Popover closed itself on the opening click** — `handleDocumentClick` checked `summaryEl.contains(e.target)`, but the document-level event is re-targeted to the shadow host so `target` is `<web-dropzone>`, never the summary line inside the shadow root. The check always failed and the very click that opened the popover closed it on the same tick. Switched to `e.composedPath()` (walks through the shadow tree) and used the resolved popover anchor as the trigger element, so the same fix works for `card+popover`, `button+popover`, and `minimal+popover`.

### Removed

- **Hidden-input form-integration mechanism** — `updateHiddenInputs()` and the `hiddenInputs: HTMLInputElement[]` field are gone (~45 lines). Filename strings were never a valid replacement for File blobs — the new form-associated `setFormValue(formData)` carries the actual files. The `value-format` attribute / `valueFormat` config key are preserved for future use but no longer wire up any hidden inputs.

- **`isInitialized` field on `DropzoneElement`** — `this.dropzone` is the canonical "initialized" check; the parallel boolean drifted out of sync in edge cases (re-init from a property setter, etc.).

- **Per-attribute manual `attributeChangedCallback` branches** — replaced by the table-driven flow. Adding or removing an attribute is now a single-line change to `ATTRIBUTE_TABLE`.
