# Usage — `@keenmate/web-dropzone`

The full API of `<web-dropzone>` (the store, plus its built-in picker / list) and the four satellite
elements. Theming lives in [theming.md](./theming.md), worked examples in [examples.md](./examples.md),
keyboard / ARIA in [accessibility.md](./accessibility.md). The attribute and property tables below are
generated from the package's Custom Elements Manifest (`custom-elements.json`), which is built from the
components' input tables — the same source the runtime uses.

## Contents

- [Basic usage](#basic-usage)
- [Attributes](#attributes)
- [JS-only properties](#js-only-properties)
- [Display modes](#display-modes)
- [Events](#events)
- [Callbacks](#callbacks)
- [File-type icons](#file-type-icons)
- [HTML injection (XSS) notice](#html-injection-xss-notice)
- [Methods](#methods)
- [Cancelling uploads](#cancelling-uploads)
- [Labels (i18n)](#labels-i18n)
- [Responsive rules](#responsive-rules)
- [File state](#file-state)
- [Form integration](#form-integration)
- [Required and validation](#required-and-validation)
- [RTL](#rtl)
- [Satellites](#satellites)
- [Logging](#logging)
- [Lifecycle](#lifecycle)

## Basic usage

```html
<!-- Simple dropzone -->
<web-dropzone></web-dropzone>

<!-- With options -->
<web-dropzone
  accept="image/*,.pdf"
  multiple
  max-file-size="5MB"
  max-file-count="10"
  display-mode="detailed">
</web-dropzone>
```

### With JavaScript

```typescript
// Import the component (includes styles)
import '@keenmate/web-dropzone';

// Or import styles separately if needed
import '@keenmate/web-dropzone/style.css';

const dropzone = document.querySelector('web-dropzone');

// Listen for events (or assign the camelCase twin: dropzone.onFileAdd = (detail) => …)
dropzone.addEventListener('file-add', (e) => {
  console.log('File added:', e.detail.file);
});

dropzone.addEventListener('file-reject', (e) => {
  for (const { file, validation } of e.detail.rejectedFiles) {
    console.log(`Rejected ${file.name}: ${validation.error} (${validation.code})`);
  }
});

dropzone.addEventListener('change', (e) => {
  console.log('Files now:', e.detail.files);
});

// Get current files
const files = dropzone.files;

// The public facade — the same object every event detail / callback ctx carries
dropzone.controller.clear();
```

## Attributes

Attributes of `<web-dropzone>`. Every attribute has a property (the **Property** column); boolean
attributes are short (`multiple`, `disabled`, `auto-upload`, …) and their properties carry the
`is` / `should` name (`el.isMultiple`, `el.isDisabled`, `el.shouldAutoUpload`). Removing an attribute
(or assigning `undefined`) resets the input to its default; an invalid value is refused with a warning
and the core `input-rejected` event, keeping the previous value. That covers: an unknown enum value, a
size that isn't one (`max-file-size`, `min-file-size`, `max-total-size` take bytes or `5MB`, `1.5GB`,
`300 kB`, `2MiB` — binary units, core `toBytes()`), a negative count (`concurrency` must be ≥ 1), and a
`controls` / `item-controls` list with an unknown token (the whole value is refused). Extra CSS for the
shadow root (`custom-styles` / `getCustomStylesCallback`, page-wide per tag) is described in
[theming.md](./theming.md#extra-css-for-the-shadow-root).

| Attribute | Property | Type | Default | Description |
|---|---|---|---|---|
| `accept` | `accept` |  |  | Accepted file types (MIME types / extensions), comma-separated. |
| `multiple` | `isMultiple` | `boolean` | `true` | Allow selecting multiple files. |
| `max-file-size` | `maxFileSize` | `number` | `0` | Maximum size per file in bytes (the attribute takes a size: "5MB", "1.5GB", "300 kB", "2MiB" — binary units). 0 = unlimited. |
| `min-file-size` | `minFileSize` | `number` | `0` | Minimum size per file in bytes. 0 = no minimum. |
| `max-total-size` | `maxTotalSize` | `number` | `0` | Maximum combined size of all files in bytes. 0 = unlimited. |
| `max-file-count` | `maxFileCount` | `number` | `0` | Maximum number of files. 0 = unlimited. Adds past it are rejected (code `count`); when more files than this are selected anyway (the limit lowered after files were added), the form validity is `rangeOverflow` (message `errors.maxFileCount`). |
| `min-file-count` | `minFileCount` | `number` | `0` | Minimum number of files; reflected into the form validity as `rangeUnderflow` (message `errors.minFileCount`) while at least one file but fewer than this are selected. An empty selection is not checked — that is `required` (`valueMissing`). Never rejects files on add. 0 = no minimum. |
| `max-visible-file-count` | `maxVisibleFileCount` | `number` | `7` | How many file rows are visible before the list scrolls. |
| `dedupe-mode` | `dedupeMode` | `'name' \| 'name-size' \| 'none'` | `'name'` | How duplicate files are detected: by name, name+size, or not at all. |
| `disabled` | `isDisabled` | `boolean` | `false` | Disable the dropzone (like a native control: no clicks / drops, every button — selector, rows, bulk actions, satellites — disabled and out of the tab order; boolean attribute — present = on). An ancestor `<fieldset disabled>` disables it too (core `isEffectivelyDisabled`); `el.isDisabled` keeps the authored value. |
| `required` | `isRequired` | `boolean` | `false` | Required (like a native control): with no file selected, the form validity is `valueMissing` (message `errors.required`) and the form refuses to submit; the host gets `aria-required` and `:state(required)` (core). Never missing while read-only or disabled. Boolean attribute — present = on. |
| `readonly` | `isReadonly` | `boolean` | `false` | Read-only (like a native control): the user cannot change the selection — no add (click / drop / overlay / Add more), no row Remove, no Clear all — but the files stay visible and ARE submitted with the form. Uploads keep running; the programmatic API is unaffected. |
| `render-mode` | `renderMode` | `'bulk' \| 'structural' \| 'headless' \| null` |  | Render mode — who renders the file list. When absent it is inferred from the presence of renderer-trigger attributes (display-mode / selector-appearance / list-appearance → bulk; none → headless). `structural` is the only way to opt into render callbacks. |
| `progress-throttle` | `progressThrottle` | `number` | `0` | Throttle interval in ms for file-progress events. 0 = every tick. |
| `display-mode` | `displayMode` | `'list' \| 'detailed' \| 'grid' \| 'compact'` | `'list'` | Single-axis display shorthand. |
| `selector-appearance` | `selectorAppearance` | `'card' \| 'button' \| 'minimal' \| 'native' \| null` |  | File-selector appearance (overrides the display shorthand when set). |
| `list-appearance` | `listAppearance` | `'list' \| 'detailed' \| 'grid' \| 'badges' \| 'rolling' \| 'popover' \| 'none' \| null` |  | File-list appearance (overrides the display shorthand when set). |
| `grid-layout` | `gridLayout` | `'uniform' \| 'natural'` | `'uniform'` | Tile layout for list-appearance="grid": uniform equal-size tiles, or natural (equal-height rows that keep each image aspect ratio). |
| `grid-status` | `gridStatus` | `'badge' \| 'overlay'` | `'badge'` | How finished grid files are flagged: badge (corner glyph) or overlay (full-tile veil + big centred check/error glyph). |
| `controls` | `controls` | `DropzoneControl[]` |  | Plyr-style allowlist of top-level surfaces (comma-separated): picker, list, overall-progress. Unset = render all. |
| `item-controls` | `itemControls` | `FileItemPart[]` |  | Plyr-style allowlist of per-row parts (comma-separated): icon, name, size, type, progress, status, action, cancel, remove. Unset = render all. |
| `rolling-rotation` | `rollingRotation` | `'horizontal' \| 'vertical' \| 'slide-in'` | `'slide-in'` | Rotation style for the rolling list appearance. |
| `card-size` | `cardSize` | `'minimal' \| 'compact' \| 'big' \| null` |  | Card size for the card selector appearance. |
| `show-thumbnails` | `isThumbnailsShown` | `boolean` | `null` | Force image thumbnails on/off. Property-only tristate: unset (undefined) means auto (on for grid, icons elsewhere). |
| `files-inside` | `isFilesInside` | `boolean` | `false` | Render the file list inside the drop area. |
| `cancel-icon` | `cancelIcon` |  |  | Row Cancel (⊘) button glyph — markup (starts with `<`, inserted raw — NOT sanitized), an icon name (masked from `--base-icon-<name>`), or text (an emoji). Unset = built-in icon. See [Icons](#icons). |
| `remove-icon` | `removeIcon` |  |  | Row Remove (✕) button glyph — markup (starts with `<`, inserted raw — NOT sanitized), an icon name (masked from `--base-icon-<name>`), or text (an emoji). Unset = built-in icon. See [Icons](#icons). |
| `icon` | `icon` |  |  | Prompt icon (emoji or markup). Unset = the `prompt` [icon name](#icon-names). |
| `icons` | `icons` | `DropzoneIcons` |  | Icon overrides BY NAME — `{ rowRetry: 'fa-solid fa-rotate' }` (JSON attribute or object). See [Icon names](#icon-names). Live. |
| `labels` | `labels` | `DropzoneLabelOverrides` |  | Every UI string (see `DropzoneLabels` / `DEFAULT_LABELS`): flat `<elementType>.<name>` keys (`buttons.selectFiles`, `ariaLabels.cancelFile`; the full `web-dropzone.<key>` works too), merged per key over the built-in English; `{ctx.name}` / `{ctx.count}` / `{ctx.size}` / … placeholders: prompt, hint, empty, summary, status names, row + bulk buttons, popover, limits line, progress strip, validation messages. Satellites inherit them (and take their own `labels` on top). Property (object) or JSON attribute. Live. |
| `locale` | `locale` | `string \| null` |  | BCP-47 locale for the numbers the dropzone formats — file sizes (rows, summary, popover totals, limits line, progress counts, size validation messages; `1,5 MB` in `cs`), the progress percents (`12,5%`) and the `{ctx.count}` numbers in labels — or unset (the page-wide `window.components.locale`, else the browser language; `auto` = unset). Bound satellites follow it. UI strings are `labels`. Live. |
| `popover-placement` | `popoverPlacement` | `'top' \| 'top-start' \| 'top-end' \| 'bottom' \| 'bottom-start' \| 'bottom-end' \| 'left' \| 'left-start' \| 'left-end' \| 'right' \| 'right-start' \| 'right-end'` | `'bottom-start'` | Placement of the compact-mode popover relative to the summary (floating-ui placement). |
| `overlay-target` | `overlayTarget` | `HTMLElement \| string` |  | Element (or selector string) that acts as the full-viewport drag-overlay target. Assign an HTMLElement via the property; a selector string via the `overlay-target` attribute. |
| `overlay-icon` | `overlayIcon` |  |  | Drag-overlay icon — markup (starts with `<`, inserted raw — NOT sanitized), an icon name (masked from `--base-icon-<name>`), or text (an emoji). See [Icons](#icons). |
| `highlight-on-page-drag` | `shouldHighlightOnPageDrag` | `boolean` | `false` | Mark the drop target drop-active while FILES are dragged anywhere over the page: the host gets the `drop-active` attribute + `:state(drop-active)` and the card takes `--dz-dropzone-bg-drop-active` (the card under the pointer keeps `--dz-dropzone-bg-active`). Cleared on drop anywhere, when the drag leaves the window, on Escape / `dragend`, and on disconnect. Never drop-active while disabled / read-only; text and other non-file drags never activate it. One shared page listener for all instances. |
| `name` | `name` |  |  | Form field name. Files submit as real FormData blobs under this name. |
| `concurrency` | `concurrency` | `number` | `1` | Maximum concurrent uploads through the worker pool. |
| `cancel-timeout` | `cancelTimeout` | `number` | `2000` | How long (ms) a cancel waits for the aborted upload handler to settle (the row shows "Cancelling…"). Settles in time → `cancelled`; otherwise `cancel-timeout-behavior` applies and later results are ignored. |
| `cancel-timeout-behavior` | `cancelTimeoutBehavior` | `'error' \| 'remove'` | `'error'` | What a timed-out cancel does: `error` (status error, reason `cancel-timeout`, retryable) or `remove` (the file is removed from the list). |
| `auto-upload` | `shouldAutoUpload` | `boolean` | `true` | Auto-upload newly added files. |
| `allow-uploaded-file-removal` | `isUploadedFileRemovalAllowed` | `boolean` | `true` | Whether already-uploaded files can be removed. |
| `sink-completed` | `shouldSinkCompleted` | `boolean` | `false` | Auto-move completed files to the end of the list (after `sink-completed-delay`). |
| `sink-completed-delay` | `sinkCompletedDelay` | `number` | `1500` | Delay in ms before a completed file reorders. Only meaningful when sink-completed is on. |
| `progress-mode` | `progressMode` | `'optimistic' \| 'pessimistic'` | `'optimistic'` | Progress reporting contract: optimistic (tick before ACK, snap back on failure) or pessimistic (tick only after ACK). |
| `keep-alive-when-removed` | `shouldKeepAliveWhenRemoved` | `boolean` | `false` | Keep the store (files, running uploads) when the element is removed from the page. Default: a removal cancels every upload (handlers get their signal + cancel-timeout) and then destroys the store. A DOM move never tears anything down. |
| `storage-key` | `storageKey` |  |  | Key of the persisted UI state (popover size; core SPEC §12.17). Unset / empty = off; set = localStorage `km-state:web-dropzone:<key>`, or `loadStateCallback` / `saveStateCallback`. |
| `custom-styles` | `customStyles` | `string \| null` |  | Extra CSS for the shadow root (raw CSS — NOT sanitized). Comes after the page-wide `window.components['web-dropzone'].customStyles`, so it overrides it; `getCustomStylesCallback` wins over it. An `@import` (an icon font) is also linked once in the document head (core). |
| `defer` | `shouldDefer` | `boolean` | `false` | Hold the first build (core, SPEC §6.3): while set when the element first connects, nothing is built and every input, callback and listener assigned meanwhile accumulates; `release()` (or removing the attribute) then builds once. Latched after the first build. |
| `theme-source` | `themeSource` | `string` |  | Where this element reads its theme from instead of the page (core, SPEC §12.10): a CSS selector (nearest matching ancestor, else the first match), `'closest'` (the nearest ancestor carrying a theme signal), or (property only) an `Element`. Unset = the page. |
| `motion` | `motion` | `'auto' \| 'none' \| 'snappy' \| 'smooth'` | `'auto'` | Motion level (core, SPEC §12.16): `auto` (default — inherit: the nearest `data-motion` ancestor (a section), else the page level `window.components.motion` / `<html data-motion>`; closest wins), `none` (no transitions, instant scrolling), `snappy` (short) or `smooth` (longer). Sets the shared `--base-duration-*` / `--base-scroll-behavior` tokens on the element through `data-motion`; the OS reduced-motion setting always wins. |
| `responsive` | `responsive` | `ResponsiveMap \| null` |  | Instance responsive rules (core, SPEC §6.7): partial configs on three axes — `breakpoint` (keyed by the window-width bucket), `container` (keyed by the element's OWN width: `narrow` / `medium` / `wide`, or a px key `'<N'` / `'>=N'`) and `device` (keyed by device class `mobile` / `tablet` / `desktop`; a mouse device is `desktop` at any width); applied in that order, a later axis wins on the same key. An object or a JSON attribute, e.g. `{"device":{"tablet":{"selectorAppearance":"button"}},"container":{"narrow":{…}}}`. See [Responsive rules](#responsive-rules). Beats page rules (`window.components.responsive*`) and values set on the element; never reflects. An entry of `null` ignores the page rules while it matches. |

## JS-only properties

Properties with no attribute (objects, callbacks, read-only state). Callbacks are described in [Callbacks](#callbacks); every event also has a camelCase `on*` twin property (see [Events](#events)).

| Property | Type | Description |
|---|---|---|
| `isDropActive` | `boolean` | True while the dropzone is drop-active (`highlight-on-page-drag` + files are dragged over the page + it accepts drops). Mirrors the `drop-active` attribute / `:state(drop-active)`. (read-only) |
| `files` | `FileState[]` | Get all current files. (read-only) |
| `hasActiveUploads` | `boolean` | `true` while any file is pending / uploading / paused / cancelling — work that leaving the page (or removing the element) would lose. Graceful exit: `await el.cancelAll(); el.destroy()`. (read-only) |
| `validateCallback` | `(ctx: ValidateContext) => ValidationResult` | Custom per-file validation, after the built-in size / type checks. `ctx`: `{ file, existingFiles }`. Sync. |
| `beforeFilesAddCallback` | `(ctx: BeforeFilesAddContext) => false \| File[] \| void \| Promise<false \| File[] \| void>` | Gate before a validated batch is added. `ctx`: `{ files, existingFiles }`. `false` cancels (files reported in `file-reject` with code `rejected`); a `File[]` replaces the batch (validated again); may be async. |
| `beforeFilesRemoveCallback` | `(ctx: BeforeFilesRemoveContext) => false \| void \| Promise<false \| void>` | Gate before a user-initiated removal (row ✕, Clear all) or `removeFile` / `clear` with `{ shouldConfirm: true }`. `ctx`: `{ files, allFiles }`. `false` cancels; may be async. |
| `beforeFilesCancelCallback` | `(ctx: BeforeFilesCancelContext) => false \| void \| Promise<false \| void>` | Gate before a cancel: `cancelFile(id)` / the row Cancel button (`files: [file]`) and `cancelAll()` / "Cancel all" (once, every file). `ctx`: `{ files, allFiles }`. `false` vetoes; may be async. Internal cancels (removing a running file, element removal) skip it. |
| `beforeActionCallback` | `(detail: DropzoneActionEventDetail) => false \| void \| Promise<false \| void>` | Runs before any dropzone button activates — row ✕ / Cancel / Pause / Resume / Retry, the progress strip's bulk buttons, the popover's Clear all / Add more; on a bound satellite's buttons too (core `/actions`). `false` cancels the item `onClick`, the built-in and the `action` event; another return value is ignored. May be async. The built-in still asks its own gate (`beforeFilesRemoveCallback`, `beforeFilesCancelCallback`). |
| `uploadFileCallback` | `(ctx: FileUploadContext) => Promise<void \| FileUploadResult>` | Component-driven upload handler; added files run through the worker pool. `ctx`: `{ file, signal, setProgress, startBytes, startPercent, metadata, setMetadata, uploadMetadata }`. |
| `retryPolicy` | `RetryPolicy` | Retry policy applied when uploadFileCallback rejects. Property-only object. |
| `fileIcons` | `Record<string, string>` | Icon overrides keyed by extension or category. A value is markup (starts with `<`, inserted raw — NOT sanitized), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps (ctx `{ file }`), an icon-font class list (`fa-solid fa-file-pdf` → `<i class="dz__icon …">`), or text (an emoji). Property-only object. |
| `getFileIconCallback` | `(ctx: FileIconContext) => string \| null \| undefined` | Full-control file-icon resolver. `ctx`: `{ file }` + `labels`, `isReadonly`, `isDisabled`. Return an icon value — the same forms as `fileIcons` (markup NOT sanitized) — or null to fall back to fileIcons / category. |
| `renderIconCallback` | `(name: string, ctx: IconRenderContext) => string \| null \| undefined` | This element’s icon hook for the icon inputs (`icon`, `cancel-icon`, `remove-icon`, `overlay-icon`; a bound satellite’s `icon` too) — asked after markup and the built-in names (never sent here), before the page-wide `window.components.renderIconCallback`. `ctx`: `{ component, element, prefix }` + `{ file }` on a row button. Return markup (raw — NOT sanitized; empty string = no icon) or `null` / `undefined` = not mine. Live. |
| `translateCallback` | `TranslateCallback` | This element’s translation hook (core `/locale`): `({ component, key, template, params, locale }) => string \| null \| undefined`, asked for every label key this instance’s `labels` did not set, before the page-wide `window.components.locale.translateCallback`; bound satellites use it too. Return the finished text, or `null` / `undefined` = not mine. Live. |
| `renderFileItemCallback` | `(ctx: FileItemRenderContext) => RenderCallbackResult` | Custom render for a single file row (structural mode). `ctx`: `{ file, fileIndex, displayMode, isInPopover }` + `labels`, `isReadonly`, `isDisabled` (re-run in place when they change). Result: string = the row HTML, HTMLElement = the row itself (kept; `file-row-update` fires on it), `null` / `undefined` = the built-in row, `false` = no row. Popover rows run it too, with `isInPopover: true`: the result fills one full-width cell of the popover table row (a `<tr>` result is the row itself; `null` = the built-in compact row). |
| `renderListWrapperCallback` | `(ctx: ListWrapperRenderContext) => RenderCallbackResult` | Custom wrapper around the rendered file rows (structural mode). `ctx`: `{ rowsHtml, files }` + `labels`, `isReadonly`, `isDisabled`. Result: string = HTML, Node = mounted, `null` / `undefined` = the plain rows, `false` = the list hidden. |
| `renderPromptCallback` | `(ctx: PromptRenderContext) => RenderCallbackResult` | Custom render for the drop-area prompt (structural mode). `ctx`: `labels`, `isReadonly`, `isDisabled` (re-run in place when they change). Result: string = HTML, Node = its markup (serialized), `null` / `undefined` = the built-in prompt, `false` = no prompt. |
| `renderSummaryCallback` | `(ctx: SummaryRenderContext) => RenderCallbackResult` | Custom render for the compact-mode summary (structural mode). `ctx`: `{ files }` + `labels`, `isReadonly`, `isDisabled`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in summary line, `false` = hidden. See [Render callback results](#render-callback-results). |
| `renderRollingBodyCallback` | `StatusSurfaceCallback` | Rolling list appearance (structural mode): replace the whole rolling body. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in rolling block, `false` = hidden. See [Render callback results](#render-callback-results). |
| `renderRollingFileInfoCallback` | `StatusSurfaceCallback` | Rolling list appearance (structural mode): the file-info slot of the current row. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in file name, `false` = hidden. See [Render callback results](#render-callback-results). |
| `renderRollingProgressCallback` | `StatusSurfaceCallback` | Rolling list appearance (structural mode): the progress slot of the current row. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in bar + percent, `false` = hidden. See [Render callback results](#render-callback-results). |
| `renderLoadingCallback` | `(ctx: LoaderRenderContext) => void \| (() => void)` | Draw the upload loader of the bound `<web-dropzone-indicator>` chip (`ctx.context` = `upload`): fill `ctx.containerElement`, optionally return a cleanup. Beats the page-wide `window.components.renderLoadingCallback`; unset = that, else the default `.dz__loader` (the shared `--base-loader-*` contract). The tiny per-row / summary loaders are CSS-only (`--dz-loader-*` tokens). Read when a loader is drawn. |
| `getCustomStylesCallback` | `(ctx: CustomStylesContext) => string \| null \| undefined` | Returns extra CSS for the shadow root (raw CSS — NOT sanitized); wins over `customStyles`. Re-run on every build and when `customStyles` / this callback change. `ctx`: context only (`controller`, `element`). |
| `loadStateCallback` | `LoadStateCallback<DropzoneState>` | Persisted UI state source (core SPEC §12.17): `(ctx) => DropzoneState \| null \| Promise<…>`, `ctx`: `{ key }` + context. Set both callbacks; either one alone switches `localStorage` off. Read when the popover first opens. |
| `saveStateCallback` | `SaveStateCallback<DropzoneState>` | Persisted UI state sink (core SPEC §12.17): `ctx`: `{ key, state }` + context, `state` = the WHOLE `DropzoneState` (`{ popoverWidth?, popoverHeight? }`). Set both callbacks; either one alone switches `localStorage` off. Called after the user resizes the popover. |
| `responsiveCallback` | `ResponsiveCallback \| null` | Instance computed responsive rule (core, SPEC §6.7): `(ctx) => partial config \| null \| undefined`, ctx `{ env, deviceClass, breakpoint, container, width, element, component, config }` (`config` = base; `container` / `width` = the element's own size bucket and px width). Runs after `responsive` (wins key by key); re-runs on environment flips, throttled viewport-width changes, rule and config changes. `null` ignores every page rule. |
| `isReady` | `boolean` | The first build is live (core, SPEC §6.3) — the `ready` event has fired. (read-only) |
| `isDestroyed` | `boolean` | `destroy()` ran. (read-only) |
| `form` | `HTMLFormElement \| null` | The owning form (form-associated components). (read-only) |
| `validity` | `ValidityState` | Form validity (SPEC §6.6). (read-only) |
| `validationMessage` | `string` | Form validation message (SPEC §6.6). (read-only) |
| `willValidate` | `boolean` | Whether the element takes part in form validation. (read-only) |

## Display modes

### List Mode (Default)

Simple list of file names with remove buttons.

```html
<web-dropzone display-mode="list"></web-dropzone>
```

### Detailed Mode

Shows file icon, name, size, and type for each file.

```html
<web-dropzone display-mode="detailed"></web-dropzone>
```

### Grid Mode

Image preview grid with thumbnails. Perfect for image uploads.

```html
<web-dropzone display-mode="grid" accept="image/*"></web-dropzone>
```

### Compact Mode

Minimal inline display showing file count and total size. Click to open a popover with the full file list
(on a phone — core's device classification, not a width — a full-screen sheet with a Close button that the
phone Back gesture also closes, like the indicator drawer).
The popover opens only from that summary line (or the indicator chip). A `button` / `minimal` selector
always opens the file dialog — also with `list-appearance="popover"` and files already added.

```html
<web-dropzone display-mode="compact"></web-dropzone>
```

### Ultra-Compact Mode (Drag Overlay)

For minimal form integration, use compact mode with `overlay-target` to enable a drag overlay. When users drag files anywhere over the target element, a full overlay appears for dropping files.

```html
<form id="my-form">
  <input type="text" name="title" placeholder="Title">

  <web-dropzone
    display-mode="compact"
    overlay-target="my-form"
    labels='{"labels.overlay": "Drop files here"}'
    overlay-icon="📎">
  </web-dropzone>

  <button type="submit">Submit</button>
</form>
```

### Files-Inside Mode

Display selected files inside the dropzone area instead of a separate list below:

```html
<web-dropzone files-inside display-mode="list"></web-dropzone>
<web-dropzone files-inside display-mode="grid" accept="image/*"></web-dropzone>
```

## Events

Every event bubbles and is **not composed**, fires on `<web-dropzone>`, and has a camelCase `on*` twin property that receives the **same detail** first (`dropzone.onFileAdd = ({ file }) => …`). Every detail also carries `controller` (= `dropzone.controller`) and `element` (the host) — non-enumerable, so `JSON.stringify(e.detail)` / `Object.keys` see only the data.

| Event | Twin | Detail | Description |
|-------|------|--------|-------------|
| `file-add` | `onFileAdd` | `{ file }` | A file entered the dropzone (one event per file) |
| `file-remove` | `onFileRemove` | `{ file }` | A file left the list — **local** (row ✕, `removeFile(s)`, Clear all, a single-file replace, a mode flip); one per file |
| `change` | `onChange` | `{ files }` | The selection changed (add / remove / clear) |
| `files-change` | `onFilesChange` | `{ changedIds, files }` | Coalesced queue tick, at most once per animation frame |
| `file-reject` | `onFileReject` | `{ rejectedFiles: [{ file, validation: { isValid, error, code } }] }` | Files failed validation, or `beforeFilesAddCallback` vetoed the add (`code: 'rejected'`) |
| `file-progress` | `onFileProgress` | `{ id, progress, status, file }` | A file's progress changed |
| `file-status-change` | `onFileStatusChange` | `{ id, oldStatus, newStatus, file }` | A file's status transitioned |
| `file-update` | `onFileUpdate` | `{ file }` | Another field changed (preview generated, upload result merged) |
| `file-retry` | `onFileRetry` | `{ file }` | A failed / cancelled file was re-queued |
| `file-upload` | `onFileUpload` | `{ file }` | `uploadFileCallback` resolved for a file |
| `file-delete` | `onFileDelete` | `{ file }` | **Server** state: a removed file had been uploaded (or stashed metadata) — fires right after its `file-remove`; wire your server DELETE here |
| `file-cancel` | `onFileCancel` | `{ file, result, uploadedBytes, metadata }` | A cancel finished — `result`: `cancelled` \| `timeout-error` \| `timeout-remove` |
| `action` | `onAction` | `{ action, item, source, file?, files, sourceEvent, triggerElement, dataset }` | A dropzone button was activated — here or on a bound `<web-dropzone-list>` / `<web-dropzone-progress>` (they route through the store). Core `/actions` order: `beforeActionCallback` → item `onClick` → built-in → this event, a notification after the fact (`files` = the state the built-in left). `action`: `remove` \| `cancel` \| `pause` \| `resume` \| `retry` \| `pause-all` \| `resume-all` \| `cancel-all` \| `retry-all` \| `clear` \| `add-more`; `source`: `row-toolbar` (row buttons, `file` set) \| `toolbar` (bulk). The per-purpose events (`file-remove`, `file-cancel`, …) still fire |
| `overlay-enter` / `overlay-leave` | `onOverlayEnter` / `onOverlayLeave` | `{ overlayElement }` | A drag entered / left the drag overlay |
| `ready` | `onReady` | — (context only) | Core: fired once, after the first build (`el.controller` is live). The host gets the `ready` attribute + `:state(ready)`; `await el.whenReady()` is the promise form. A mode-flip rebuild or a DOM move doesn't fire it again |

On `<web-dropzone-list>` (same model: the `on*` twin runs first with the same detail; the detail carries the BOUND STORE's `controller` / `element`, no data of its own):

| Event | Twin | Detail | When |
|---|---|---|---|
| `summary-activate` | `onSummaryActivate` | — (store context only) | Popover appearance: the summary line was activated (click / Enter / Space) |
| `queue-open` | `onQueueOpen` | — (store context only) | Rolling appearance: the queue badge was clicked |

 `file-row-update` (`{ file }`) is dispatched on the element a `renderFileItemCallback` returned (structural mode) — listen on that row.

### Event Examples

```javascript
const dropzone = document.querySelector('web-dropzone');

// Single file added
dropzone.addEventListener('file-add', (e) => {
  const { file, controller } = e.detail;
  console.log(`Added: ${file.name}`);
  console.log(`Total files: ${controller.getFiles().length}`);
});

// Files rejected (validation failed, or beforeFilesAddCallback vetoed the add → code 'rejected')
dropzone.addEventListener('file-reject', (e) => {
  for (const { file, validation } of e.detail.rejectedFiles) {
    console.log(`${file.name}: ${validation.error} (${validation.code})`);
  }
});

// Any change to the selection — the twin gets the same detail
dropzone.onChange = ({ files }) => updateUI(files);

// Any button (row ✕ / ⊘ / pause / resume / retry, Retry all, Clear all, …) — after it ran
dropzone.addEventListener('action', ({ detail }) => {
  console.log(detail.action, detail.source, detail.file?.name);
});
// …and the one place to veto any of them
dropzone.beforeActionCallback = ({ action }) => (action === 'clear' ? false : undefined);
```

## Callbacks

Every callback takes **one** `ctx` object that also carries `controller` / `element`. `before*Callback`s may be async; returning `false` vetoes.

| Callback | `ctx` | Returns |
|----------|-------|---------|
| `validateCallback` | `{ file, existingFiles }` | `ValidationResult` (sync) |
| `beforeFilesAddCallback` | `{ files, existingFiles }` | `false` vetoes (→ `file-reject`, code `rejected`); a `File[]` replaces the batch (validated again) |
| `beforeFilesRemoveCallback` | `{ files, allFiles }` | `false` vetoes (row ✕, Clear all, `removeFile(s)` / `clear` with `{ shouldConfirm: true }`) |
| `beforeFilesCancelCallback` | `{ files, allFiles }` | `false` vetoes (`cancelFile`, row ⊘; `cancelAll` / Cancel all ask once) |
| `beforeActionCallback` | the `action` event detail (`{ action, item, source, file?, files, … }`) | `false` cancels the button (no `onClick`, no built-in, no `action` event); runs before the per-purpose gates above |
| `uploadFileCallback` | `{ file, signal, setProgress, startBytes, startPercent, metadata, setMetadata, uploadMetadata }` | `Promise<void \| { metadata, downloadUrl, previewUrl, name }>` |
| `getFileIconCallback` | `{ file }` + the render ctx | an icon value (markup / name / class list / text — see [File-type icons](#file-type-icons)), or `null` to fall through |
| `renderIconCallback` | `(name, { component, element, prefix, file? })` | icon markup, or `null` = not mine (page hook / icon font next); never asked for a built-in name |
| `translateCallback` | `{ component, key, template, params, locale }` (`key` = the full `web-dropzone.<key>`) | the finished text, or `null` = not mine (the page-wide `translateCallback` next); never asked for a key the instance `labels` set |
| `renderFileItemCallback` | `{ file, fileIndex, displayMode, isInPopover }` + the render ctx | `RenderCallbackResult` (structural mode) |
| `renderListWrapperCallback` | `{ rowsHtml, files }` + the render ctx | `RenderCallbackResult` (structural mode) |
| `renderPromptCallback` | the render ctx | `RenderCallbackResult` (structural mode) |
| `renderSummaryCallback` | `{ files }` + the render ctx | `RenderCallbackResult` (structural mode) |
| `renderRolling{Body,FileInfo,Progress}Callback` | `StatusSurfaceArgs` (`currentFile`, `aggregate`, `overallPercent`, …) + the render ctx | `RenderCallbackResult` (structural mode, rolling list) |
| `getCustomStylesCallback` | context only | CSS string injected into the shadow root |
| `renderLoadingCallback` | `{ component, context: 'upload', containerElement, element, label, labels, isReadonly, isDisabled }` | fill `containerElement`; optional cleanup function — the indicator chip's upload loader (beats `window.components.renderLoadingCallback`) |
| `saveStateCallback` / `loadStateCallback` | `{ key, state }` (the WHOLE state) / `{ key }` | — / `DropzoneState \| null` (may be async) |

### The render ctx

Every render callback's `ctx` (`DropzoneRenderContext` — the same fields every Keenmate component's render ctx
has) carries, on top of `controller` / `element`:

| Field | Value |
|-------|-------|
| `labels` | the UI strings (core `createLabelsView`): `ctx.labels.text('labels.statusPending')`, `ctx.labels.html(key, { ctx })` — instance `labels` → own / page-wide `translateCallback` → page-wide labels → English; on a satellite its own `labels` first |
| `isReadonly` | `read-only` (the store's on a satellite) |
| `isDisabled` | the effective disabled state — `disabled` or a disabled `<fieldset>` (the store's on a satellite) |

The callbacks: `renderFileItemCallback`, `renderListWrapperCallback`, `renderPromptCallback`, `renderSummaryCallback`,
`renderRolling{Body,FileInfo,Progress}Callback`, the indicator's `render{Body,FileInfo,Progress}Callback` and
`getFileIconCallback`. A change of `labels`, `locale`, `translateCallback`, the page-wide `window.components.locale`,
`read-only` or the effective disabled state re-runs them **in place**: the files, their upload progress, running
uploads and an open popover are kept; an element row `renderFileItemCallback` returns again keeps its identity.
An unrelated input doesn't re-run an element row. (`renderLoadingCallback` keeps core's `LoaderRenderContext`;
`getCustomStylesCallback` stays context only.)

The other callbacks' `ctx` (`DropzoneCallbackContext`) carries `labels` too — `validateCallback` (its `error` is
user-facing text), `beforeFilesAddCallback`, `beforeFilesRemoveCallback`, `beforeFilesCancelCallback` and
`uploadFileCallback`: `error: ctx.labels.text('errors.fileType')`. Event details don't.

```js
dz.renderPromptCallback = ({ labels, isReadonly, isDisabled }) =>
    isDisabled || isReadonly ? `<p>${labels.html('labels.prompt')} (locked)</p>` : null;
```

### Render callback results

Every `render*Callback` (the four above, the rolling trio and the indicator's
`render{Body,FileInfo,Progress}Callback`) returns a `RenderCallbackResult`, read by core
`renderSlot` the same way in every Keenmate component:

| Result | Renders as |
|--------|-----------|
| a string | HTML (an unchanged string isn't rewritten) |
| a Node (`HTMLElement`, fragment) | mounted — listeners survive; returned again unchanged, it isn't touched (a cached spinner keeps animating) |
| `null` / `undefined` | the built-in rendering |
| `false` | hidden (the slot emptied + `hidden`; a row: no row) |

Where the result lands inside an HTML string (`renderPromptCallback`, a row in the popover or
under `renderListWrapperCallback`) a Node is serialized — markup only, listeners don't survive.

```javascript
dropzone.beforeFilesAddCallback = async ({ files }) => {
  if (!(await myConfirm(`Add ${files.length} file(s)?`))) return false;
};

dropzone.uploadFileCallback = async ({ file, signal, setProgress }) => {
  const body = new FormData();
  body.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body, signal });
  setProgress(100);
  return { metadata: { serverId: await res.text() } };
};
```

## File-type icons

Each file row shows an icon resolved from the file's **category** (`image`, `video`, `audio`, `pdf`, `doc`, `spreadsheet`, `archive`, `code`, `text`, `default`) — Lucide glyphs out of the box. Override them per **extension** or per **category** with the `fileIcons` map, or take full control with the `getFileIconCallback`. Both are JS-only properties (no HTML attribute).

```javascript
const dropzone = document.querySelector('web-dropzone');

// Map keyed by EXTENSION (leading dot optional, case-insensitive) or CATEGORY.
// Extension keys win over category keys, which win over the built-in icon.
dropzone.fileIcons = {
  psd: '<svg viewBox="0 0 24 24">…</svg>',   // by extension — markup
  fig: '<img src="/icons/figma.svg" alt="">',
  pdf: 'fa-solid fa-file-pdf',               // an icon-font class list → <i class="dz__icon fa-solid fa-file-pdf">
  xlsx: 'my-sheet',                          // a name your renderIconCallback / the page hook maps
  archive: '📦',                             // override a whole category — text
};

// Full-control resolver — consulted BEFORE the map. Return an icon value to use
// it, or null/undefined to fall through to fileIcons → category → default.
dropzone.getFileIconCallback = ({ file }) =>
  file.name.endsWith('.sketch') ? '<svg>…</svg>' : null;
```

**Resolution order** (first hit wins): `getFileIconCallback` → `fileIcons[extension]` → `fileIcons[category]` → the category's
[icon name](#icon-names) (`fileImage`, `filePdf`, … — replaceable through `icons` / `window.components.icons`, else the
built-in Lucide icon).

The picked value is drawn like every [icon input](#icons) (core `renderIcon`): markup (starts with `<`) raw, a
built-in name masked from `--base-icon-<name>`, a name the element's / page-wide `renderIconCallback` maps (ctx
`{ component, element, prefix: 'dz', file }` — `file` is the row's file state), an ASCII class list as an
icon-font `<i class="dz__icon …">`, anything else escaped text. The built-in category icons are inline SVG
(markup). A bound `<web-dropzone-list>` draws them with its store's maps and hook, and changing
`window.components.renderIconCallback` later repaints them in place (thumbnails untouched).

> ⚠️ Markup values are inserted via `innerHTML` and are **NOT sanitized**. Only pass markup you control — never untrusted / user-supplied strings. See the [HTML injection (XSS) notice](#html-injection-xss-notice).

## Icons

The icon inputs — `icon`, `cancel-icon`, `remove-icon`, `overlay-icon` (and the picker satellite's `icon`), the
[file-type icon](#file-type-icons) values (`fileIcons` / `getFileIconCallback`) and the dropzone's own
[icon names](#icon-names) — follow core's one icon rule (`renderIcon`), first match wins:

| Value | Renders as |
|-------|-----------|
| starts with `<` (`<svg …>`, `<img …>`, `<i class="fa …">`) | the markup, inserted raw (NOT sanitized) |
| a name in the element's `icons` map | that map value, read by these same rules |
| a name in the page-wide `window.components.icons` (`'web-dropzone.<name>'`, then `'<name>'`) | that map value, read by these same rules |
| a built-in name (`delete`, `close`, `check`, `download`, … — core `BUILT_IN_ICON_NAMES`) | `<span class="km-icon dz__icon dz__icon--<name>">` — a glyph masked from the `--base-icon-<name>` token, drawn in `currentColor`. Never sent to a hook |
| a name the element's `renderIconCallback(name, ctx)` answers | its markup (`''` = no icon; `null` / `undefined` = not mine → next row) |
| a name the page-wide `window.components.renderIconCallback(name, ctx)` answers | its markup (same contract) |
| one of the dropzone's [icon names](#icon-names) | its built-in Lucide glyph |
| an ASCII class list (`fa-solid fa-trash`, `bi-paperclip`) | `<i class="dz__icon fa-solid fa-trash" aria-hidden="true">` — an icon font |
| anything else (`📎`, `+`) | escaped text |

`ctx` is `{ component, element, prefix: 'dz' }`, plus `{ file }` on a row Cancel / Remove button and a file-type icon. A bound satellite
(`<web-dropzone-picker>`, `<web-dropzone-list>`) draws with its store's `renderIconCallback` (`element` = the
`<web-dropzone>`). The hook's markup is inserted raw — NOT sanitized. Changing
`window.components.renderIconCallback` later repaints the icons (store and bound satellites, in place). An
icon-font `<i>` needs the font's class rules inside the shadow root — pass them through `custom-styles` / the
page-wide `window.components['web-dropzone'].customStyles` (an `@import` is also linked once in the document head).

### Icon names

Every icon the dropzone draws itself has a NAME (`DEFAULT_ICONS`, rulebook C-CA-42). Replace one for an element
with `icons`, or for the page with `window.components.icons` (one flat map; `'web-dropzone.<name>'` before
`'<name>'`); unreplaced, the name draws the built-in Lucide glyph. An explicit `icon` / `cancel-icon` / `remove-icon` /
`overlay-icon` / `fileIcons` value wins over the name. A bound satellite draws with its store's map. A change repaints
the icons in place (rows, focus, an open popover kept).

| Name | Where |
|------|-------|
| `prompt` | the drop-area prompt + the picker (cloud-upload) |
| `close` | the ✕ of the phone sheets (the popover sheet, the indicator drawer) — the built-in `close` glyph (`--dz-sheet-close-icon`) |
| `overlay` | the drag overlay (upload) |
| `summary` | the compact summary line while idle (paperclip) |
| `rowCancel` / `rowRemove` | the row Cancel (⊘) / Remove (✕) buttons — `rowRemove` defaults to `''`: the CSS-masked ✕ (`--dz-icon-remove`) |
| `rowPause` / `rowResume` / `rowRetry` | the row action button |
| `statusPending` / `statusPaused` / `statusComplete` / `statusError` / `statusCancelling` / `statusCancelled` | status glyphs (rows, popover, summary, indicator chip); uploading draws a loader |
| `fileImage` / `fileVideo` / `fileAudio` / `filePdf` / `fileDoc` / `fileSpreadsheet` / `fileArchive` / `fileCode` / `fileText` / `fileDefault` | file-type icons (after `getFileIconCallback` / `fileIcons`) |

```html
<web-dropzone icons='{"rowRetry": "fa-solid fa-rotate", "statusComplete": "check"}'></web-dropzone>
<script>
  window.components.icons = { 'web-dropzone.prompt': '<svg …>…</svg>' };   // every dropzone on the page
</script>
```

None of the names is a core built-in, so a theme's `--base-icon-*` glyphs never stand in for them; map a name to a
built-in (`"statusComplete": "check"`) to use the theme glyph. The hooks (`renderIconCallback`) are asked for these
names too — return `null` for a name that isn't yours.

```html
<style>
  :root { --base-icon-delete: url("data:image/svg+xml,…"); }   /* restyle a built-in through its token */
</style>
<web-dropzone remove-icon="delete" overlay-icon="📎" cancel-icon="lucide-ban"></web-dropzone>
<script>
  const dz = document.querySelector('web-dropzone');
  dz.renderIconCallback = (name) => name.startsWith('lucide-') ? `<svg …>` : null;   // null → page hook / icon font
</script>
```

## HTML injection (XSS) notice

The following properties / callbacks accept **raw HTML** and are intentionally **NOT XSS-safe** — this gives you full control over rendering but means you must sanitize any untrusted data before passing it in:

| Property / callback | Output used in | Risk |
|---------------------|----------------|------|
| `fileIcons` (map values) | File-row icon slot (innerHTML when the value starts with `<`) | HTML injection |
| `getFileIconCallback` | File-row icon slot (innerHTML when the value starts with `<`) | HTML injection |
| `icon` attr / property | Drop-zone + minimal prompt (innerHTML when the value starts with `<`) | HTML injection |
| `overlay-icon` attr / property | Drag overlay (innerHTML when the value starts with `<`) | HTML injection |
| `cancel-icon` / `remove-icon` attr / property | Row Cancel / Remove buttons (innerHTML when the value starts with `<`) | HTML injection |
| `icons` (map values, + the page-wide `window.components.icons`) | Every named icon's slot (innerHTML when the value starts with `<`) | HTML injection |
| `renderIconCallback` (+ the page-wide one) | Every icon input's slot (innerHTML) | HTML injection |
| `renderFileItemCallback` | File rows (innerHTML) | HTML injection |
| `renderListWrapperCallback` | List wrapper (innerHTML) | HTML injection |
| `renderPromptCallback` | Drop-area prompt (innerHTML) | HTML injection |
| `renderSummaryCallback` | Compact-mode summary (innerHTML) | HTML injection |
| `renderRollingBodyCallback` / `renderRollingFileInfoCallback` / `renderRollingProgressCallback` | Rolling list body / file-info / progress slots (innerHTML for a string result) | HTML injection |
| `renderBodyCallback` / `renderFileInfoCallback` / `renderProgressCallback` (`<web-dropzone-indicator>`) | Indicator chip body / file-info / progress slots (innerHTML for a string result) | HTML injection |
| `renderLoadingCallback` (+ the page-wide one) | Indicator upload loader (the callback fills `ctx.containerElement` itself — markup it writes is not sanitized) | HTML injection |
| `getCustomStylesCallback` | Injected `<style>` (textContent) | CSS injection |

**If any of these can contain user-generated content, sanitize it first** (e.g. DOMPurify). Built-in defaults and static markup you author are safe; the risk is only in interpolating untrusted strings.

Everything else the dropzone writes is escaped: file names, MIME types, label texts, `accept`, and the `previewUrl`
an `uploadFileCallback` result returns (an attribute value — a `"` can't break out of the thumbnail's `src`).

## Methods

The same methods (plus `getFiles()`, `getOptions()`, `getOverallProgress()`, `isReady` and `hasActiveUploads`) are on `dropzone.controller` — the `DropzoneController` facade every event detail and callback ctx carries.

| Method | Description |
|--------|-------------|
| `addFiles(files: FileList \| File[])` | Add files programmatically |
| `removeFile(id, opts?)` / `removeFiles(ids, opts?)` | Remove files (a running upload is cancelled first); `{ shouldConfirm: true }` asks `beforeFilesRemoveCallback` (once per batch) |
| `clear(opts?)` | Remove all files |
| `cancelFile(id)` / `cancelAll()` | Cancel uploads (see [Cancelling uploads](#cancelling-uploads)); resolve when finished |
| `pauseFile(id)` / `resumeFile(id)` / `pauseAll()` / `resumeAll()` | Pause / resume (progress kept) |
| `retryFile(id)` / `retryAll()` | Re-queue failed / cancelled files (a cancelled file restarts from 0) |
| `uploadAll()` / `uploadFile(id)` | Drain the queue / upload one file now |
| `destroy()` | Final teardown (core): aborts running uploads at once, clears the form value; the element stays inert |
| `release()` / `whenReady()` | Core: build a `defer`-held element / await the first build |
| `getFileById(id: string)` | The file with this id, or `null` |
| `hasActiveUploads` (getter) | `true` while any file is `pending` / `uploading` / `paused` / `cancelling` |
| `updateFileProgress(id: string, progress: number)` | Update upload progress (0-100) |
| `setFileStatus(id: string, status, error?)` | Set file status (pending/uploading/complete/error) |

### Upload Progress Tracking

Use `updateFileProgress` and `setFileStatus` to track upload progress:

```javascript
const dropzone = document.querySelector('web-dropzone');

// Simulate upload for each file
dropzone.files.forEach(file => {
  let progress = 0;

  const interval = setInterval(() => {
    progress += 10;
    dropzone.updateFileProgress(file.id, progress);

    if (progress >= 100) {
      clearInterval(interval);
      dropzone.setFileStatus(file.id, 'complete');
    }
  }, 200);
});

// Handle upload error
dropzone.setFileStatus(file.id, 'error', 'Upload failed');
```

## Cancelling uploads

Verbs: **cancel** stops a running upload, **remove** takes a file out of the list, **delete** is
your server-side cleanup, **destroy** is the final teardown (`el.destroy()`).

- `cancelFile(id)` (and the row **⊘**) applies to `uploading` / `pending` / `paused` files.
  Nothing running → `cancelled` at once. A running handler gets `ctx.signal` aborted, the file
  shows `cancelling` ("Cancelling…", buttons disabled), and the cancel waits up to
  `cancel-timeout` ms. The handler settles in time (rejects **or** resolves) → `cancelled`.
  It doesn't → `cancel-timeout-behavior`: `error` (`file.error = 'cancel-timeout'`, retryable)
  or `remove`. Anything it reports after the timeout is ignored; the concurrency slot frees as
  soon as it settles or the timeout fires.
- `cancelAll()` / **Cancel all** cancels every uploading / queued / paused file
  (`beforeFilesCancelCallback` is asked once with all of them).
- The row **✕** (and `removeFile`) on a running file cancels it first, then removes it.
- Removing `<web-dropzone>` from the page cancels everything the same way (graceful: handlers
  get their signal + `cancel-timeout`), then destroys the store (a DOM move keeps it). The element
  stays reusable — re-adding it builds a fresh, empty store. `keep-alive-when-removed` opts out.

**Server-side cleanup is the app's job.** A cancelled upload may have left a partial file or an
open session on the server; `file-cancel` tells you what the handler knew:

```javascript
dropzone.uploadFileCallback = async ({ file, signal, setProgress, setMetadata }) => {
  const { uploadUrl } = await (await fetch('/api/uploads', { method: 'POST', signal })).json();
  setMetadata({ uploadUrl });                    // remembered on the file
  await putWithProgress(uploadUrl, file, { signal, onProgress: setProgress });
};

dropzone.addEventListener('file-cancel', ({ detail }) => {
  const { file, result, uploadedBytes, metadata } = detail;
  if (metadata?.uploadUrl) {
    // the partial upload is yours to discard
    fetch(metadata.uploadUrl, { method: 'DELETE' });
  }
  console.log(`${file.name}: ${result} after ${uploadedBytes} bytes`);
});

// Ask first (row ⊘, cancelFile, cancelAll — once for the whole batch)
dropzone.beforeFilesCancelCallback = async ({ files }) =>
  (await myConfirm(`Cancel ${files.length} upload(s)?`)) ? undefined : false;
```

### Leaving the page / the view

`hasActiveUploads` is `true` while any file is pending, uploading, paused or cancelling. The
component never blocks navigation itself — **the app decides** whether and how to ask. The flag
stays accurate while a `keep-alive-when-removed` element is detached (its store keeps uploading).

- **Reload / close the tab** — an app-level `beforeunload` listener:

```javascript
window.addEventListener('beforeunload', (e) => {
  if (!dropzone.hasActiveUploads) return;
  e.preventDefault();      // the browser shows its own leave-page prompt
  e.returnValue = '';      // legacy browsers
});
```

- **Graceful exit** (finish with the cancel rule, then tear down for good):
  `await dropzone.cancelAll(); dropzone.destroy();` — `destroy()` alone aborts at once.
- **SPA navigation** — guard the route yourself:

```javascript
router.beforeEach(async () => {
  if (!dropzone.hasActiveUploads) return true;
  if (!confirm('Uploads are still running. Leave and cancel them?')) return false;
  await dropzone.cancelAll(); // handlers get their signal; resolves when settled
  return true;
});
```

- **Just removing the element** (no `keep-alive-when-removed`) already cancels gracefully and
  leaves an empty, reusable element — no extra code needed.

## Labels (i18n)

All UI strings come from one `labels` input — a partial object merged **per key** over the
built-in English defaults (`DEFAULT_LABELS`). Keys are flat `<elementType>.<name>` — the element
type says where the text is shown: `buttons` (visible caption), `tooltips` (`title`), `ariaLabels`
(screen-reader only: `aria-label`, live announcements), `headers`, `labels` (other visible text),
`messages` (empty state / progress), `errors` (validation / failure). A text shown on two surfaces
has two keys sharing the name (`ariaLabels.cancelFile` + `tooltips.cancelFile`). The full key
prefixes the component name (`web-dropzone.buttons.selectFiles`); `labels` takes the short or the
full key. `{ctx.name}`, `{ctx.count}`, `{ctx.size}`, `{ctx.statusName}` (…) placeholders are filled in. Set it as a
property or a JSON attribute; changes re-render live (satellites too). Every satellite also takes
its **own** `labels` (property or JSON attribute), merged per key on top of its store's.

```html
<web-dropzone labels='{"labels.prompt": "Přetáhněte soubory sem", "buttons.selectFiles": "Vybrat soubory"}'></web-dropzone>
```

```javascript
dropzone.labels = {
  'ariaLabels.cancelFile': 'Zrušit {ctx.name}',
  'tooltips.cancelFile': 'Zrušit {ctx.name}',
  'ariaLabels.removeFile': 'Odebrat {ctx.name}',
  'buttons.cancelAll': 'Zrušit vše',
  'labels.statusUploading': 'Nahrávám',
  'ariaLabels.status': 'Stav: {ctx.statusName}',
};
```

| Surface | Keys |
|---|---|
| Selector | `labels.prompt` (card text; also names the card input), `ariaLabels.prompt` (icon-only minimal button / a custom card prompt; unset = follows `labels.prompt`), `labels.hint`, `labels.dragActive`, `buttons.selectFiles`, `labels.noFileChosen`, `labels.filesChosen` (`FileCountLabelContext`), `labels.overlay` |
| Status names | `labels.statusPending` / `…Uploading` / `…Paused` / `…Cancelling` / `…Complete` / `…Error` / `…Cancelled`, `labels.cancelTimeout`; `ariaLabels.status` (`StatusLabelContext`: `{ctx.statusName}`), `ariaLabels.uploading` (indicator loader), `messages.cancelling` |
| Row buttons (`FileLabelContext`: `{ctx.name}`) | `ariaLabels.pauseFile` / `resumeFile` / `retryFile` / `cancelFile` + the same names under `tooltips.*`; `ariaLabels.removeFile` |
| Bulk / popover buttons | `buttons.pauseAll` / `resumeAll` / `retryAll` / `cancelAll`, `buttons.addMore`, `buttons.clearAll`, `ariaLabels.close` |
| List | `messages.noData`, `labels.summary` (`SummaryLabelContext`: `{ctx.count}`, `{ctx.size}`), `ariaLabels.viewFiles`, `labels.fileCount` (`FileCountLabelContext`), `labels.unknownType`, `buttons.showMore` / `buttons.showLess` (text toggle) + `ariaLabels.showMore` / `ariaLabels.showLess` (`+N` / `−` badge; `showMore`: `FileCountLabelContext`, `ctx.count` = the hidden rows), `ariaLabels.showQueue` + `tooltips.showQueue` (`FileCountLabelContext`) |
| Popover limits line | `labels.limitMaxFileSize` / `limitMinFileSize` / `limitMaxTotalSize(Left)` (`SizeLimitLabelContext`: `{ctx.size}`, `{ctx.left}`), `limitMaxFileCount(Left)` / `limitMinFileCount` (`CountLimitLabelContext`: `{ctx.count}` = the limit, `{ctx.left}`) |
| Progress strip | `messages.progressCounts` (`ProgressCountsLabelContext`: `{ctx.completed}`, `{ctx.total}`, `{ctx.uploadedSize}`, `{ctx.totalSize}`; `ctx.count` = `total`), `messages.progressPaused`, `messages.progressFailed` (`FileCountLabelContext`) |
| Indicator | `headers.indicator` (drawer title + its accessible name), `ariaLabels.indicatorStatus`, `messages.indicatorIdle` / `…Failed` / `…Uploading` / `…Paused` / `…Queued` / `…Done` (`FileCountLabelContext`) |
| Validation | `errors.maxFileSize`, `errors.minFileSize`, `errors.maxTotalSize` (`SizeLimitLabelContext`: `{ctx.size}`), `errors.fileType`, `errors.rejected`, `errors.maxFileCount` (`CountLimitLabelContext`), `errors.duplicate` (`FileLabelContext`), `errors.upload`; form validity `errors.required` (`required`), `errors.minFileCount` (`min-file-count`), `errors.maxFileCount` (`max-file-count`, also the add-rejection message) |
| Screen-reader announcements | `ariaLabels.announceAdded` (`FileCountLabelContext`), `ariaLabels.announceRejected` (`RejectedFileLabelContext`: `{ctx.name}`, `{ctx.reason}`), `ariaLabels.announceUploadDone` (`FileCountLabelContext`), `ariaLabels.announceUploadFailed` (`UploadResultLabelContext`: `{ctx.done}`, `{ctx.failed}`), `ariaLabels.announceRemoved` (`FileLabelContext`) — `''` silences one (see [accessibility.md](./accessibility.md#screen-reader-notes)) |

**Values — the spot's context (`{ctx.*}`, rulebook D-NC-24).** A dynamic text passes its context as `{ ctx }`; a template
reads `{ctx.<path>}` (numbers locale-formatted), a `translateCallback` gets the same object as `params.ctx` (raw numbers).
Each context type (exported, see the table) has `ctx.count` where the text depends on a quantity — the number the
text's noun agrees with, so an i18n library can pick the plural form
(`i18next.t(key, { ...params, count: params.ctx?.count })`). The dropzone never pluralizes: no singular `…One` keys,
and the English defaults put no plural noun right after a number (`Files: {ctx.count}`).

**Page-wide (core `/locale`).** One assignment translates every dropzone on the page, live (the
elements re-render through core's `localeChanged()`). `labels` is ONE flat dictionary of full keys —
the app's whole translation JSON fits:

```javascript
window.components.locale = {
  locale: 'cs-CZ',                       // file sizes: "1,5 MB"
  labels: {
    'web-dropzone.labels.prompt': 'Přetáhněte soubory sem',
    'web-dropzone.ariaLabels.cancelFile': 'Zrušit {ctx.name}',
    'web-dropzone-indicator.headers.indicator': 'Fronta',   // one satellite only
  },
  // optional: the full key; return the text, or null = not mine
  translateCallback: ({ key, params }) => (i18next.exists(key) ? i18next.t(key, params) : null),
};
```

Per key: the element's `labels` → (a satellite) the page-wide `<satellite tag>.<key>` entries → its
store's `labels` → `window.components.locale.labels['web-dropzone.<key>']` → built-in English.
A key none of those set goes to the element's own `translateCallback` property first (same signature;
`null` / `undefined` = not mine → the page-wide one) — one dropzone needs no page setup; bound satellites ask
their store's, and a standalone `DropzoneEngine` takes it as `config.translateCallback`. A `translateCallback`
(either) is never asked for a key the instance set itself. Labels are text: the component
escapes them where it builds HTML. `formatFileSize(bytes, locale?)` uses the resolved decimal separator (core
`formatNumber`).

**Per element: `locale`.** `<web-dropzone locale="de">` formats this dropzone's numbers — file sizes, the
progress percents (`12,5%`) and the `{ctx.count}` numbers in labels — in German, whatever the page locale; unset (or `auto`) follows
`window.components.locale.locale`, else the browser. Bound satellites (`<web-dropzone-list>`,
`-progress`, `-indicator`, `-picker`) follow their store's `locale`; a standalone `DropzoneEngine` takes
it as `config.locale`. It formats numbers only — the strings come from `labels` / the page dictionary. The element-less lookup is `resolveLabel(sources, key, vars)` (exported).

A label set to `''` is deliberately empty and renders nothing (e.g. `'messages.noData': ''` hides the
empty-list text); a missing / `undefined` key falls back to English. Labels are **text** — always
inserted escaped (no label is rendered as HTML), so placeholder values like `{ctx.name}` are safe.

## Responsive rules

Tune any input per device class or window width without app-side viewport code — the shared
mechanism of `@keenmate/web-components-core`
([SPEC §6.7](https://github.com/keenmate/web-components-core/blob/prod/docs/SPEC.md)). A **map** has
three axes:

- **`breakpoint`** — the window width, keyed `mobile` / `tablet` / `desktop` (the 768 / 1024 px lines,
  page-adjustable through `window.components.breakpoints`): a narrowed desktop window is `mobile` below 768 px.
- **`container`** — the element's OWN width, keyed `narrow` (< 480 px) / `medium` (< 768 px) / `wide`. The
  same dropzone can be wide in the main content and narrow in a sidebar; it switches live when its box
  crosses a line (the window doesn't have to change). The lines are the CSS variables
  `--base-container-narrow` / `--base-container-medium`, read at the element, so they inherit (set them on
  `:root`, a sidebar, or one element). A line of your own, without moving the shared ones: a key `'<N'`
  applies while the element is narrower than N px, `'>=N'` from N px up. Every matching key applies — the
  named bucket first, then the `<` keys from the largest N to the smallest, then the `>=` keys from the
  smallest to the largest (the tightest wins).
- **`device`** — what the device *is* (touch capability first, then the short side), keyed `mobile` /
  `tablet` / `desktop`: a phone is `mobile`, a touch tablet `tablet`; a mouse / trackpad machine is
  `desktop` at any width.

Within one map the breakpoint entry applies first, then container, then device — a later axis wins on
the same key. Any other top-level key warns once and is ignored. Combinations (device AND width,
orientation, …) go in a **callback** (`ctx` → partial config; `ctx.container` / `ctx.width` carry the
element's own size). Use `container` for structural changes (the display mode, how many files show);
restyling stays in CSS `@container`. Both at three levels:

```js
// page-wide, every Keenmate component (unknown keys are skipped silently)
window.components.responsive = { device: { mobile: { /* … */ } } };
// every <web-dropzone> on the page
window.components['web-dropzone'].responsive = {
    device:     { mobile: { displayMode: 'compact', maxVisibleFileCount: 3 } },
    breakpoint: { mobile: { maxVisibleFileCount: 5 } },
    container:  { narrow: { displayMode: 'compact' }, '<320': { maxVisibleFileCount: 2 } },
};
window.components['web-dropzone'].responsiveCallback = ({ deviceClass, env }) =>
    deviceClass === 'tablet' && env.orientation === 'portrait' ? { displayMode: 'list' } : undefined;
// one instance (property, or the JSON attribute responsive='{"breakpoint":{"mobile":{…}}}')
el.responsive = { device: { tablet: { selectorAppearance: 'button' } } };
el.responsiveCallback = (ctx) => ({ /* … */ });
```

Precedence, later wins key by key: page map → page callback → per-tag map → per-tag callback →
**attributes / properties set on the instance** → instance map → instance callback. So
`<web-dropzone display-mode="list">` keeps `list` whatever the page rules say. Rules re-run when the
device class / breakpoint / container bucket / orientation changes (callbacks also on every width change); overrides never reflect to attributes, and a key a
rule stops returning goes back to its base value. Per-tag rules may be set before the script loads
(`window.components = { 'web-dropzone': { responsive: … } }` is adopted). Types:
`DropzoneResponsiveMap`, `DropzoneResponsiveCallback`.

## File state

Each file in the `files` array has the following structure:

```typescript
interface FileState {
  id: string;           // Unique identifier
  file: File;           // Original File object
  name: string;         // File name
  size: number;         // File size in bytes
  type: string;         // MIME type
  status: 'pending' | 'uploading' | 'paused' | 'cancelling' | 'cancelled' | 'complete' | 'error';
  progress: number;     // Upload progress (0-100)
  error?: string;       // Error message if status is 'error' ('cancel-timeout' after a timed-out cancel)
  previewUrl?: string;  // Data URL for image preview
  downloadUrl?: string; // From the upload result
  metadata?: Record<string, unknown>; // What the upload handler stashed (ctx.setMetadata)
  uploadFileCallback?: FileUploadHandler;   // Per-file handler (a picker's upload routing)
  uploadMetadata?: Record<string, unknown>; // Per-file metadata (ctx.uploadMetadata)
}
```

## Form integration

`<web-dropzone>` is form-associated. With a `name`, the selected files are submitted with the
surrounding `<form>` as real `File` entries under that name — the same as `<input type="file" multiple>`:

```html
<form action="/upload" method="post" enctype="multipart/form-data">
  <web-dropzone name="attachments" required></web-dropzone>
  <button type="submit">Send</button>
</form>
```

```javascript
form.addEventListener('submit', (e) => {
  const files = new FormData(form).getAll('attachments'); // File[]
});
```

- `required`, `min-file-count` and `max-file-count` are reflected into the form validity — see
  [Required and validation](#required-and-validation).
- `disabled` (or an ancestor `<fieldset disabled>`) — nothing is submitted; `readonly` — the user
  can't change the selection, the files are still submitted.
- A form reset clears the selection.

## Required and validation

The dropzone takes part in native constraint validation like `<input type="file">`: while invalid the
surrounding form refuses to submit (`invalid` fires instead of `submit`, unless `<form novalidate>`),
`:invalid` matches the host, and `checkValidity()`, `reportValidity()`, `validity`, `validationMessage` and
`willValidate` are on the element. Each rule has its own flag, so an app can tell "empty" from "too few":

| Rule | When | `validity` flag | Message label |
|---|---|---|---|
| `required` | no file selected | `valueMissing` | `errors.required` ("Add a file.") |
| `min-file-count="N"` | at least one file, fewer than N | `rangeUnderflow` | `errors.minFileCount` ("Too few files. Minimum: {ctx.count}") |
| `max-file-count="N"` | more than N files (the cap lowered after files were added — adds past it are rejected) | `rangeOverflow` | `errors.maxFileCount` ("Too many files. Maximum: {ctx.count}") |

```html
<form>
  <web-dropzone name="evidence" required min-file-count="2" max-file-count="4"></web-dropzone>
  <button type="submit">Send</button>
</form>
```

```javascript
const dz = form.querySelector('web-dropzone');
await dz.whenSettled();
dz.validity.valueMissing;   // true — nothing selected
dz.validationMessage;       // "Add a file."
dz.reportValidity();        // false — the browser's bubble points at the drop card / button
```

- An empty dropzone WITHOUT `required` is valid — the count rules skip an empty value, like native
  `min` rules skip an empty field. "At least one file" is `required`; "two or more" is `required` +
  `min-file-count="2"`.
- Read-only and disabled (own `disabled` or an ancestor `<fieldset disabled>`) are never invalid —
  native controls in those states are barred from validation.
- The host carries `aria-required` (through `ElementInternals`) and `:state(required)` while `required`
  is set — the native `:required` pseudo-class doesn't match a custom element:

```css
web-dropzone:state(required) { /* e.g. a required marker */ }
web-dropzone:invalid:not(:focus-within) { /* … */ }
```

- The validation bubble is anchored on the visible selector: the button (button / minimal / native
  appearance), the compact summary line, else the drop card; headless — the host.
- Every rule re-evaluates live: on every add / remove / clear (user or programmatic), on a form reset,
  and when `required`, `min-file-count`, `max-file-count`, `readonly`, `disabled` or the labels change.

## RTL

Full support for right-to-left languages — the layout uses logical CSS (`inset-inline-*`,
`padding-inline-*`, `text-align: start / end`), so it follows the direction the dropzone inherits,
from a `dir` on itself or on any ancestor:

```html
<web-dropzone dir="rtl"></web-dropzone>

<!-- Or inherited from parent -->
<div dir="rtl">
  <web-dropzone></web-dropzone>
</div>
```

## Satellites

`<web-dropzone>` is the **store** (files, validation, upload queue). The satellites are separate
renderer elements, each with its own shadow root, each bound to one store with `for="<store-id>"`:

| Element | What |
|---|---|
| `<web-dropzone-picker>` | Drag / click file selector → `store.addFiles` |
| `<web-dropzone-list>` | File list (`list` / `detailed` / `grid` / `badges` / `rolling` / `popover`) |
| `<web-dropzone-indicator>` | Floating status chip + slide-out drawer |
| `<web-dropzone-progress>` | Aggregate progress strip + bulk buttons |

Every satellite has exactly one `for=`; satellites never reference each other (a star around the
store). A store with no display attributes infers `render-mode="headless"` and renders nothing itself.

```html
<web-dropzone id="uploads" name="files" max-file-count="20"></web-dropzone>

<form>  … <web-dropzone-picker for="uploads" selector-appearance="button"></web-dropzone-picker> </form>
<aside> <web-dropzone-list for="uploads" list-appearance="detailed"></web-dropzone-list> </aside>
<web-dropzone-progress for="uploads"></web-dropzone-progress>
<web-dropzone-indicator for="uploads" position="right"></web-dropzone-indicator>
```

Binding:

- `for=` (property `htmlFor`, the platform's name for a `for` attribute) is resolved with
  `document.getElementById` when the satellite connects; the target must be a `<web-dropzone>`. A
  missing store logs a "store not found" warning. Order doesn't matter — a satellite that connects
  before the store builds waits for it. Changing `for` / `htmlFor` later re-binds to the new store.
- Inside another shadow root (where `getElementById` can't reach), bind in code:
  `satellite.bindToStore(storeEl)`. An element that mounts and owns the satellite passes itself as
  the second argument, `bindToStore(storeEl, ownerEl)`: the owner's custom CSS then applies to the
  satellite too (see [theming.md](./theming.md#extra-css-for-the-shadow-root)).
- `satellite.controller` is the bound store's `DropzoneController` (`null` until bound). Satellites
  follow store rebuilds, and the page theme like the store (`data-context-theme`, `theme-source`).
- Bulk-mode `<web-dropzone>` builds its own UI from these same satellites (marked `managed`, so
  `--dz-*` set on `<web-dropzone>` cascades into them — see [theming.md](./theming.md)). They are
  separate elements with their own shadow roots; the store's custom CSS (page layer + `custom-styles`)
  is applied to each of them too, between the satellite's own page layer and its own `custom-styles`
  (see [theming.md → Extra CSS](./theming.md#extra-css-for-the-shadow-root)).

Every satellite is a web-components-core `BlissElement`, so it works exactly like the store: one
input table per element (attribute ↔ property, parsed and validated in one place, live), removing an
attribute resets the input to its default, and an invalid value — an unknown enum value such as
`list-appearance="cards"` — is **refused**: a warning plus the core `input-rejected` event, and the
previous value stays (there is no silent fallback). From core every satellite also gets the `ready`
attribute / event / `:state(ready)` / `whenReady()`, `motion`, the theme context (`theme-source`),
`defer` / `release()`, `setProperties()` / `batch()`, `destroy()`, a per-instance logger (its own level: `el.enableLogging()`)
and a `window.components['web-dropzone-picker']` (etc.) registry entry.

#### Shared inputs (every satellite)

| Attribute | Property | Type | Default | Description |
|---|---|---|---|---|
| `for` | `htmlFor` | `string \| null` |  | Id of the `<web-dropzone>` store to bind to. Changing it re-binds. Not needed when the store mounts the satellite itself. |
| `labels` | `labels` | `DropzoneLabelOverrides` |  | The satellite's own UI strings (object, or a JSON attribute), merged per key over the bound store's `labels`, then the built-in English. Live. |
| `custom-styles` | `customStyles` | `string \| null` |  | Extra CSS for this satellite's shadow root (raw CSS — NOT sanitized). Comes after the page-wide `window.components[tag].customStyles`, so it overrides it. |
| — | `getCustomStylesCallback` | `(ctx) => string \| null \| undefined` |  | Returns extra CSS for this satellite's shadow root; wins over `customStyles`. |
| `defer`, `theme-source`, `motion`, `responsive` | `shouldDefer`, `themeSource`, `motion`, `responsive` (+ `responsiveCallback`) |  |  | Core inputs, as on `<web-dropzone>` (see [Attributes](#attributes)). |

(The first four rows are missing from the generated Custom Elements Manifest — its analyzer can't read
the imported spread — so IDE completion may not offer them; they work.)

### `<web-dropzone-picker>`

The shared inputs, plus:

| Attribute | Property | Values | Default | What |
|---|---|---|---|---|
| `selector-appearance` | `selectorAppearance` | `card` \| `button` \| `minimal` \| `native` | `card` | Selector appearance |
| `card-size` | `cardSize` | `minimal` \| `compact` \| `big` | `compact` | Card size for the card appearance |
| `accept` | `accept` | MIME types / extensions | the store's | File-dialog filter; the store still validates every file |
| `multiple` | `isMultiple` | `true` / `false` (tristate) | the store's | Single- vs multi-file dialog. Absent = follow the store |
| `icon` | `icon` | raw HTML | the store's | Prompt icon — see the [XSS notice](#html-injection-xss-notice) |
| `disabled` | `isDisabled` | boolean (presence) | `false` | Disable this picker like a native control: no clicks / drops, not focusable. Presence semantics — `disabled="false"` **is** disabled. A disabled store disables it too |
| `readonly` | `isReadonly` | boolean (presence) | `false` | Read-only: adds no files, but the control stays focusable (`aria-disabled="true"`) and never opens the file dialog. A read-only store makes it read-only too |
| `files-inside` | `isFilesInside` | boolean | `false` | Files-inside layout: the card slots its children — put a `<web-dropzone-list nested>` inside |
| `highlight-on-page-drag` | `shouldHighlightOnPageDrag` | `true` / `false` (tristate) | the store's | Drop-active while files are dragged over the page (`drop-active` + `:state(drop-active)`, `picker.isDropActive`) |
| — | `uploadFileCallback` | `FileUploadHandler \| null` |  | Mode B: upload handler stamped onto every file this picker adds (wins over the store's for those files) |
| — | `uploadMetadata` | `Record<string, unknown> \| null` |  | Mode B: metadata stamped onto every file this picker adds (`ctx.uploadMetadata`) |

Picker strings (`labels`): `labels.prompt`, `ariaLabels.prompt`, `buttons.selectFiles`, `labels.hint`, `labels.noFileChosen`, `labels.filesChosen`,
`labels.dragActive`. Method: `openFileDialog()` (no-op while disabled / read-only / unbound; calls from code
such as `picker.controller.addFiles()` still work). The picker never rejects files itself; it calls
`store.addFiles(files, opts)`.

### `<web-dropzone-list>`

The shared inputs, plus:

| Attribute | Property | Values | Default | What |
|---|---|---|---|---|
| `list-appearance` | `listAppearance` | `list` \| `detailed` \| `grid` \| `badges` \| `rolling` \| `popover` | `list` | List appearance |
| `grid-layout` | `gridLayout` | `uniform` \| `natural` | `uniform` | Tile layout of the grid appearance |
| `grid-status` | `gridStatus` | `badge` \| `overlay` | `badge` | How finished grid tiles are flagged |
| `nested` | `isNested` | boolean | `false` | Files-inside class family (child of a picker with `inside`) |

Reads from the store: `item-controls`, `max-visible-file-count`, `sink-completed`, `show-thumbnails`,
`allow-uploaded-file-removal`, `labels`, `cancel-icon` / `remove-icon`, `fileIcons` /
`getFileIconCallback`. Row buttons call the store's API through its controller and run the same gates.

Events (on the list element; bubble, not composed; each has an `on*` twin called first with the same
detail; the detail carries the store's `controller` / `element`): `summary-activate` / `onSummaryActivate`
(popover appearance — the summary line was activated by click / Enter / Space; the standalone list owns
no popover, open your own UI here) and `queue-open` / `onQueueOpen` (rolling appearance — the queue
button was clicked).

### `<web-dropzone-progress>`

Only the shared inputs. An aggregate bar + counts ("3 of 5 · 1.2 MB / 4.0 MB · 1 paused · 2 failed") +
percent + bulk buttons: **Pause all** / **Resume all** / **Cancel all** (when the store has an
`uploadFileCallback` and something is uploading / paused / queued) and **Retry all** (any file failed).
Hides itself when there is no activity (`data-empty="true"`); host attribute `data-status` =
`uploading` / `paused` / `error` / `complete`; shadow part `::part(container)`.

### `<web-dropzone-indicator>`

The shared inputs, plus:

| Attribute | Property | Values | Default | What |
|---|---|---|---|---|
| `position` | `position` | `right` \| `left` \| `top` \| `bottom` \| `inline` | `right` | Fixed to a viewport edge, or inline in the flow |
| `drawer` | `drawer` | `auto` \| `off` | `auto` | `auto`: the chip is a button toggling a slide-out drawer (`role="dialog"`) with the file list; `off`: a non-interactive `role="status"` chip |
| `drawer-mode` | `drawerMode` | `non-modal` \| `modal` | `non-modal` | How an edge drawer opens: `non-modal` keeps the page usable; `modal` adds a backdrop, an inert page and a <kbd>Tab</kbd> trap. A change while it is open applies on the next open |
| — | `renderBodyCallback` | `StatusSurfaceCallback \| null` |  | Replace the whole chip body: string = HTML, Node = mounted, `null` / `undefined` = the default body, `false` = the chip hidden |
| — | `renderFileInfoCallback` | `StatusSurfaceCallback \| null` |  | Replace the chip's file-info slot (default body only): string = HTML, Node = mounted, `null` / `undefined` = the default glyph / loader, `false` = hidden |
| — | `renderProgressCallback` | `StatusSurfaceCallback \| null` |  | Replace the chip's progress slot (default body only): string = HTML, Node = mounted, `null` / `undefined` = the default percent, `false` = hidden |

Indicator strings (`labels`): `headers.indicator`, `messages.indicatorIdle`, `ariaLabels.indicatorStatus`
(aria), `ariaLabels.close`, `ariaLabels.uploading` (loader), `messages.indicatorFailed` / `…Uploading` / `…Paused` / `…Queued` / `…Done`.
Host attributes `data-position`, `data-drawer`, `data-drawer-open`; shadow parts `::part(chip)`,
`::part(drawer)`. The chip (`aria-expanded`) hides while a non-inline drawer is open. An edge position
(`right` / `left` / `top` / `bottom`) opens core's drawer (`.km-drawer`, sliding in from the chip's edge).
`drawer-mode="non-modal"` (default) leaves the page usable (core `startPanelSession`): <kbd>Esc</kbd>, a click
outside the indicator or the phone Back gesture close it. `drawer-mode="modal"` (core `startModalSession`) adds a
backdrop, makes the page behind inert and keeps <kbd>Tab</kbd> inside; <kbd>Esc</kbd>, a backdrop click or Back
close it. `position="inline"` is a non-modal drop-down under the chip (core `startPanelSession`, both
`drawer-mode` values: <kbd>Esc</kbd>, an outside click or Back close it, topmost overlay first). On a phone (core's
device classification) every position is a full-screen sheet. Focus moves into it on open and back to
the chip on close. The drawer embeds a `<web-dropzone-list>` (style it with
`window.components['web-dropzone-list'].customStyles`). The callbacks follow the status-surface
contract below.

### Status-surface contract

The indicator's callbacks and `<web-dropzone>`'s `renderRolling{Body,FileInfo,Progress}Callback`
share one shape: `(args: StatusSurfaceArgs) => RenderCallbackResult`.
`args`: `currentFile` (first uploading / cancelling, else first pending, else first paused / error /
cancelled, else the last file), `currentFilePercent`, `currentFileStatus`, `aggregate`
(`{ total, uploading, paused, pending, complete, error, cancelled, overallStatus }`),
`overallPercent` (byte-weighted, rounded), `overallStatus`, `files`, plus `controller` / `element` and
the [render ctx](#the-render-ctx) (`labels`, `isReadonly`, `isDisabled`).
Returns (core `renderSlot`, see [Render callback results](#render-callback-results)): a string = HTML
(skipped when equal to the last one); a Node = mounted (skipped when already the slot's only child);
`null` / `undefined` = the library default; `false` = hidden. One renderer draws the rolling block for
both `<web-dropzone>` and `<web-dropzone-list>`.

## Logging

Every element of the family logs through one categorized bundle, `DROPZONE` (categories `INIT`,
`FILE`, `UI`, `INTERACTION`; web-components-core logging). Like every Keenmate component it prints
**warnings and errors by default** and follows the page-wide switch `window.components.logging`;
nothing is silenced at load. The closest level wins: element → component type → page → `warn`.

```js
const logging = window.components['web-dropzone'].logging;   // the same bundle on every dropzone tag
logging.enableLogging();                    // debug, every category
logging.setCategoryLevel('UI', 'debug');    // one category ('DROPZONE:UI' works too)
logging.disableLogging();                   // silent
logging.resetLogging();                     // follow the page level again
logging.getCategories();                    // ['INIT', 'FILE', 'UI', 'INTERACTION']

window.components.logging.enableLogging('debug');   // every Keenmate component on the page
dropzone.enableLogging('debug');                    // one element only (closest level wins)
```

The same controls are exported for bundlers: `enableLogging`, `disableLogging`, `resetLogging`,
`setLogLevel`, `setCategoryLevel` and `LOGGING_CATEGORIES` (the prefixed names, `'DROPZONE:INIT'` …).

## Lifecycle

- **Ready.** `ready` fires once after the first build (`el.controller` is live) — plus the `ready`
  attribute, `:state(ready)`, `isReady` and `await el.whenReady()`. A rebuild or a DOM move doesn't
  fire it again.
- **Defer.** `defer` (or `shouldDefer`) holds the first build until `release()` (or removing the
  attribute) — set everything first, build once.
- **Batching.** `el.setProperties({ … })` / `el.batch(() => { … })` apply many inputs as one rebuild;
  property writes are coalesced on a microtask anyway. `await el.whenSettled()` resolves once they
  are applied; methods apply pending writes themselves.
- **Removal vs move.** A DOM move (re-parent / reorder) keeps everything. Removing `<web-dropzone>`
  from the page cancels its uploads gracefully and destroys the store; re-adding it builds a fresh,
  empty store. `keep-alive-when-removed` opts out.
- **Destroy.** `destroy()` is the final teardown: running uploads abort at once, the form value is
  cleared, and the element is inert afterwards.
