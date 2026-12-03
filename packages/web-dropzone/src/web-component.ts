/**
 * `<web-dropzone>` — the custom element, now built on
 * `@keenmate/web-components-core` (`BlissElement`).
 *
 * All the custom-element plumbing that used to live here by hand — the
 * `ATTRIBUTE_TABLE`, `parseAttrValue`, `observedAttributes`,
 * `attributeChangedCallback`, the pre-upgrade `upgradeProperties` rescue, and
 * the ~40 property/callback getters/setters — is now declared ONCE as a core
 * input table (`static inputs`). Core owns parsing, validation, reactivity
 * coalescing, reflection, pre-upgrade property lifting, and form association
 * (`this.internals` / `el.form`). This file keeps only what is genuinely
 * dropzone-specific: the bridge from the merged `config` to the headless store
 * (`WebDropzone` in `dropzone.ts`), the operating-mode resolution and form-value
 * sync (real `File` blobs via `setFormValue`). Custom CSS is core's
 * `createCustomStyles()`; the `ready` event / attribute, `defer` / `release()`,
 * `destroy()` and the tag definition (`registerComponent()` in `index.ts`) come
 * from core.
 *
 * Interaction model (web-components-core SPEC §12.5): the engine reports,
 * the element emits. Every engine happening arrives through the host's
 * `dispatchEngineEvent` and goes out via `this.emit()` — the camelCase `on*` twin gets the
 * detail, then a bubbling, non-composed DOM event fires on the host; every
 * detail carries `controller` (`el.controller`, a `DropzoneController`) and
 * `element`. The engine itself is never exposed.
 *
 * Reactivity: the store applies EVERY config change in place
 * (`engine.setOptions(partial)`), so almost every input is `on: 'update'`. The single
 * exception is a change to the operating mode — toggling `mode` /
 * `display-mode` / `selector-appearance` / `list-appearance` can flip which
 * render path the store uses, which `setOptions` can't express; `update()`
 * detects that flip and does a full rebuild (a fresh `WebDropzone`, matching the
 * pre-core behaviour). First connect is always a rebuild via `reinit()`.
 */

import {
    BlissElement,
    adoptStyles,
    ICON_CSS,
    createCustomStyles,
    createStateStore,
    toBool,
    observePageDrag,
    setDropActiveState,
    toBytes,
    keepScrollAcrossMove,
    toEnum,
    toInt,
    toText,
    toValue,
    toFunction,
    toCustom,
    toObject,
    isIconMap,
    type CustomStylesHandle,
    type CustomStylesOptions,
    type InputDef,
    type Converter,
    type EventDef,
    type RenderLoadingCallback,
} from '@keenmate/web-components-core';
import { WebDropzone } from './dropzone';
import { linkStoreController, linkStoreReorder, linkStoreActions, announceStoreBuild } from './store-link';
import { initLogger, createDropzoneController, defaultLabel, DEFAULT_CONFIG } from '@keenmate/web-dropzone-core';
import { labelsConverter, defaultFlag } from './inputs';
import type {
    DropzoneController,
    DropzoneEngineHost,
    DropzoneEventMap,
    FileAddEventDetail,
    FileRemoveEventDetail,
    DropzoneActionEventDetail,
    FilesChangeEventDetail,
    ChangeEventDetail,
    FileRejectEventDetail,
    FileRetryEventDetail,
    FileUploadEventDetail,
    FileDeleteEventDetail,
    FileCancelEventDetail,
    FileProgressEventDetail,
    FileStatusChangeEventDetail,
    FileUpdateEventDetail,
    OverlayEventDetail,
    ReadyEventDetail
} from '@keenmate/web-dropzone-core';
import type {
    DropzoneEngineOptions,
    DropzoneRenderMode,
    SelectorAppearance,
    ListAppearance,
    CardSize,
    DropzoneControl,
    FileItemPart,
    FileState,
    DropzoneLabelOverrides,
    DropzoneState
} from '@keenmate/web-dropzone-core';

// Import CSS as inline string for Shadow DOM injection
import styles from './css/main.css?inline';

const PLACEMENTS = [
    'top', 'top-start', 'top-end',
    'bottom', 'bottom-start', 'bottom-end',
    'left', 'left-start', 'left-end',
    'right', 'right-start', 'right-end'
] as const;

/** Optional string: absent / empty → null (normalized to "absent" for the store). */
const text = (): Converter<string | null> => toText({ isNullable: true });

/** Any callback input (property-only). */
const cb = (): ReturnType<typeof toFunction> => toFunction();

/**
 * Comma-separated allowlist input (Plyr-style `controls`). Parses
 * `"a, b ,c"` → `['a','b','c']`, lower-cased and de-duplicated. Absent / empty
 * → null, which the store reads as "unset" (render everything). An unknown
 * token makes the whole value invalid (core's rule: warn, `input-rejected`,
 * keep the previous value) — on the attribute and the property path alike.
 * Reflects back as the joined string. (Core's `toList` can't check items
 * against an allowed set, hence `toCustom`.)
 */
const list = <T extends string>(valid: readonly T[]): Converter<T[] | null> => {
    const allowed = new Set<string>(valid);
    return toCustom<T[] | null>(
        (raw, reportInvalid) => {
            if (raw == null || raw.trim() === '') return null;
            const tokens = [...new Set(raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
            const unknown = tokens.filter((t) => !allowed.has(t));
            if (unknown.length) {
                reportInvalid?.(`unknown item(s) ${unknown.map((t) => `"${t}"`).join(', ')}; expected a comma-separated list of ${valid.join(', ')}`);
                return null;
            }
            return tokens.length ? (tokens as T[]) : null;
        },
        {
            validate: (v): v is T[] | null =>
                v == null || (Array.isArray(v) && v.every((x) => typeof x === 'string' && allowed.has(x))),
            toAttribute: (v) => (Array.isArray(v) && v.length ? v.join(',') : null),
        },
    );
};

const CONTROL_TOKENS = ['picker', 'list', 'overall-progress'] as const;
const ITEM_PART_TOKENS = ['icon', 'name', 'size', 'type', 'progress', 'status', 'action', 'cancel', 'remove'] as const;

// ============================================================================
// INPUT TABLE — the whole <web-dropzone> public surface, one row each.
// `configKey` is the DropzoneEngineOptions key, so the merged `config` bridges to the
// store almost verbatim (see #assembleConfig). Everything is `on: 'update'`;
// the store applies changes in place, and #update handles the mode-flip rebuild.
// ============================================================================
const INPUTS: readonly InputDef[] = [
    // ── Core ──────────────────────────────────────────────────────────────────
    { configKey: 'accept',                  attribute: 'accept',              converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Accepted file types (MIME types / extensions), comma-separated.' },
    { configKey: 'isMultiple',       attribute: 'multiple',            converter: defaultFlag('isMultiple'), default: DEFAULT_CONFIG.isMultiple,                                                       on: 'update', type: 'boolean', description: 'Allow selecting multiple files.' },
    { configKey: 'maxFileSize',             attribute: 'max-file-size',       converter: toBytes({ default: DEFAULT_CONFIG.maxFileSize }),                                                                     shouldReflect: true, on: 'update', description: 'Maximum size per file in bytes (the attribute takes a size: "5MB", "1.5GB", "300 kB", "2MiB" — binary units). 0 = unlimited.' },
    { configKey: 'minFileSize',             attribute: 'min-file-size',       converter: toBytes({ default: DEFAULT_CONFIG.minFileSize }),                                                                     shouldReflect: true, on: 'update', description: 'Minimum size per file in bytes. 0 = no minimum.' },
    { configKey: 'maxTotalSize',            attribute: 'max-total-size',      converter: toBytes({ default: DEFAULT_CONFIG.maxTotalSize }),                                                                     shouldReflect: true, on: 'update', description: 'Maximum combined size of all files in bytes. 0 = unlimited.' },
    { configKey: 'maxFileCount',            attribute: 'max-file-count',      converter: toInt({ min: 0, default: DEFAULT_CONFIG.maxFileCount }),                                                        shouldReflect: true, on: 'update', description: 'Maximum number of files. 0 = unlimited. Adds past it are rejected (code `count`); when more files than this are selected anyway (the limit lowered after files were added), the form validity is `rangeOverflow` (message `errors.maxFileCount`).' },
    { configKey: 'minFileCount',            attribute: 'min-file-count',      converter: toInt({ min: 0, default: DEFAULT_CONFIG.minFileCount }),                                                        shouldReflect: true, on: 'update', description: 'Minimum number of files; reflected into the form validity as `rangeUnderflow` (message `errors.minFileCount`) while at least one file but fewer than this are selected. An empty selection is not checked — that is `required` (`valueMissing`). Never rejects files on add. 0 = no minimum.' },
    { configKey: 'maxVisibleFileCount',         attribute: 'max-visible-file-count',   converter: toInt({ min: 0, default: DEFAULT_CONFIG.maxVisibleFileCount }),                                                        shouldReflect: true, on: 'update', description: 'How many file rows are visible before the list scrolls.' },
    { configKey: 'dedupeMode',              attribute: 'dedupe-mode',         converter: toEnum(['name', 'name-size', 'none'] as const, { default: DEFAULT_CONFIG.dedupeMode }),          shouldReflect: true, on: 'update', description: 'How duplicate files are detected: by name, name+size, or not at all.' },
    { configKey: 'isDisabled',              attribute: 'disabled',            converter: toBool('presence'),                                                           shouldReflect: true, on: 'update', type: 'boolean', description: 'Disable the dropzone (like a native control: no clicks / drops, every button — selector, rows, bulk actions, satellites — disabled and out of the tab order; boolean attribute — present = on). An ancestor `<fieldset disabled>` disables it too (core `isEffectivelyDisabled`); `el.isDisabled` keeps the authored value.' },
    { configKey: 'isRequired',              attribute: 'required',            converter: toBool('presence'), default: false,                                           shouldReflect: true, on: 'update', type: 'boolean', description: 'Required (like a native control): with no file selected, the form validity is `valueMissing` (message `errors.required`) and the form refuses to submit; the host gets `aria-required` and `:state(required)` (core). Never missing while read-only or disabled. Boolean attribute — present = on.' },
    { configKey: 'isReadonly',              attribute: 'readonly',            converter: toBool('presence'),                                                           shouldReflect: true, on: 'update', type: 'boolean', description: 'Read-only (like a native control): the user cannot change the selection — no add (click / drop / overlay / Add more), no row Remove, no Clear all — but the files stay visible and ARE submitted with the form. Uploads keep running; the programmatic API is unaffected.' },

    // ── Operating mode ────────────────────────────────────────────────────────
    { configKey: 'renderMode',              attribute: 'render-mode',         converter: toEnum(['bulk', 'structural', 'headless'] as const),                          on: 'update', description: 'Render mode — who renders the file list. When absent it is inferred from the presence of renderer-trigger attributes (display-mode / selector-appearance / list-appearance → bulk; none → headless). `structural` is the only way to opt into render callbacks.' },
    { configKey: 'progressThrottle',        attribute: 'progress-throttle',   converter: toInt({ min: 0, default: DEFAULT_CONFIG.progressThrottle }),                                                        shouldReflect: true, on: 'update', description: 'Throttle interval in ms for file-progress events. 0 = every tick.' },

    // ── Display ───────────────────────────────────────────────────────────────
    { configKey: 'displayMode',             attribute: 'display-mode',        converter: toEnum(['list', 'detailed', 'grid', 'compact'] as const, { default: DEFAULT_CONFIG.displayMode }), shouldReflect: true, on: 'update', description: 'Single-axis display shorthand.' },
    { configKey: 'selectorAppearance',      attribute: 'selector-appearance', converter: toEnum(['card', 'button', 'minimal', 'native'] as const),                    shouldReflect: true, on: 'update', description: 'File-selector appearance (overrides the display shorthand when set).' },
    { configKey: 'listAppearance',          attribute: 'list-appearance',     converter: toEnum(['list', 'detailed', 'grid', 'badges', 'rolling', 'popover', 'none'] as const), shouldReflect: true, on: 'update', description: 'File-list appearance (overrides the display shorthand when set).' },
    { configKey: 'gridLayout',              attribute: 'grid-layout',         converter: toEnum(['uniform', 'natural'] as const, { default: DEFAULT_CONFIG.gridLayout }),               shouldReflect: true, on: 'update', description: 'Tile layout for list-appearance="grid": uniform equal-size tiles, or natural (equal-height rows that keep each image aspect ratio).' },
    { configKey: 'gridStatus',              attribute: 'grid-status',         converter: toEnum(['badge', 'overlay'] as const, { default: DEFAULT_CONFIG.gridStatus }),                   shouldReflect: true, on: 'update', description: 'How finished grid files are flagged: badge (corner glyph) or overlay (full-tile veil + big centred check/error glyph).' },
    { configKey: 'controls',                attribute: 'controls',            converter: list(CONTROL_TOKENS),                                                         shouldReflect: true, on: 'update', type: 'DropzoneControl[]', description: 'Plyr-style allowlist of top-level surfaces (comma-separated): picker, list, overall-progress. Unset = render all.' },
    { configKey: 'itemControls',            attribute: 'item-controls',       converter: list(ITEM_PART_TOKENS),                                                       shouldReflect: true, on: 'update', type: 'FileItemPart[]', description: 'Plyr-style allowlist of per-row parts (comma-separated): icon, name, size, type, progress, status, action, cancel, remove. Unset = render all.' },
    { configKey: 'rollingRotation',         attribute: 'rolling-rotation',    converter: toEnum(['horizontal', 'vertical', 'slide-in'] as const, { default: DEFAULT_CONFIG.rollingRotation }), shouldReflect: true, on: 'update', description: 'Rotation style for the rolling list appearance.' },
    { configKey: 'cardSize',                attribute: 'card-size',           converter: toEnum(['minimal', 'compact', 'big'] as const),                               shouldReflect: true, on: 'update', description: 'Card size for the card selector appearance.' },
    { configKey: 'isThumbnailsShown', attribute: 'show-thumbnails',     converter: toBool('tristate'),                                                           on: 'update', type: 'boolean', description: 'Force image thumbnails on/off. Property-only tristate: unset (undefined) means auto (on for grid, icons elsewhere).' },
    { configKey: 'isFilesInside',    attribute: 'files-inside',        converter: defaultFlag('isFilesInside'), default: DEFAULT_CONFIG.isFilesInside,                                                      on: 'update', type: 'boolean', description: 'Render the file list inside the drop area.' },
    { configKey: 'cancelIcon',              attribute: 'cancel-icon',         converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Row Cancel (⊘) button glyph — markup (starts with `<`, inserted raw — NOT sanitized), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps, an icon-font class list (`fa-solid fa-upload` → `<i class="dz__icon …">`), or text (an emoji). Unset = built-in icon.' },
    { configKey: 'removeIcon',              attribute: 'remove-icon',         converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Row Remove (✕) button glyph — markup (starts with `<`, inserted raw — NOT sanitized), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps, an icon-font class list (`fa-solid fa-upload` → `<i class="dz__icon …">`), or text (an emoji). Unset = built-in icon.' },
    { configKey: 'icon',                    attribute: 'icon',                converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Prompt icon — markup (starts with `<`, inserted raw), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps, an icon-font class list (`fa-solid fa-upload` → `<i class="dz__icon …">`), or text (an emoji).' },
    { configKey: 'labels',                  attribute: 'labels',              converter: labelsConverter,                                                              on: 'update', type: 'DropzoneLabelOverrides', description: 'Every UI string (see `DropzoneLabels` / `DEFAULT_LABELS`): flat `<elementType>.<name>` keys (`buttons.selectFiles`, `ariaLabels.cancelFile`; the full `web-dropzone.<key>` works too), merged per key over the built-in English; dynamic texts read the context of their spot (`{ctx.name}`, `{ctx.count}`, `{ctx.size}`, …; see the `*LabelContext` of each key): prompt, hint, empty, summary, status names, row + bulk buttons, popover, limits line, progress strip, validation messages. Satellites inherit them (and take their own `labels` on top). Property (object) or JSON attribute. Live.' },
    { configKey: 'locale',                  attribute: 'locale',              converter: toText({ isNullable: true }), default: DEFAULT_CONFIG.locale,                    on: 'update', description: 'BCP-47 locale for the numbers the dropzone formats — file sizes (rows, summary, popover totals, limits line, progress counts, size validation messages; `1,5 MB` in `cs`), the progress percents (`12,5%`) and the numbers in labels (`{ctx.count}`) — or unset (the page-wide `window.components.locale`, else the browser language). Bound satellites follow it. UI strings are `labels`. Live.' },

    // ── Compact mode ──────────────────────────────────────────────────────────
    { configKey: 'popoverPlacement',        attribute: 'popover-placement',   converter: toEnum(PLACEMENTS, { default: DEFAULT_CONFIG.popoverPlacement }),                              shouldReflect: true, on: 'update', description: 'Placement of the compact-mode popover relative to its trigger (a core /positioning placement; flips when there is no room).' },

    // ── Drag overlay ──────────────────────────────────────────────────────────
    { configKey: 'overlayTarget',           attribute: 'overlay-target',      converter: toCustom<HTMLElement | string | null>(
        (raw) => raw,
        {
            validate: (v): v is HTMLElement | string | null =>
                v == null || typeof v === 'string' || (typeof HTMLElement !== 'undefined' && v instanceof HTMLElement),
            // An HTMLElement can't live in an attribute — reflecting one removes
            // the (now stale) string attribute so the store resolves the element.
            toAttribute: (v) => (typeof v === 'string' && v !== '' ? v : null),
        },
    ), shouldReflect: true, on: 'update', type: 'HTMLElement | string', description: 'Element (or selector string) that acts as the full-viewport drag-overlay target. Assign an HTMLElement via the property; a selector string via the `overlay-target` attribute.' },
    { configKey: 'overlayIcon',             attribute: 'overlay-icon',        converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Drag-overlay icon — markup (starts with `<`, inserted raw), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps, an icon-font class list (`fa-solid fa-upload` → `<i class="dz__icon …">`), or text (an emoji).' },
    { configKey: 'shouldHighlightOnPageDrag', attribute: 'highlight-on-page-drag', converter: defaultFlag('shouldHighlightOnPageDrag'), default: DEFAULT_CONFIG.shouldHighlightOnPageDrag,                                         on: 'update', type: 'boolean', description: 'Mark the drop target drop-active while FILES are dragged anywhere over the page: the host gets the `drop-active` attribute + `:state(drop-active)` and the card takes `--dz-dropzone-bg-drop-active` (the card under the pointer keeps `--dz-dropzone-bg-active`). Cleared on drop anywhere, when the drag leaves the window, on Escape / `dragend`, and on disconnect. Never drop-active while disabled / read-only; text and other non-file drags never activate it. One shared page listener for all instances.' },

    // ── Form integration ──────────────────────────────────────────────────────
    { configKey: 'name',                    attribute: 'name',                converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Form field name. Files submit as real FormData blobs under this name.' },

    // ── Upload pipeline (meaningful once uploadFileCallback is set) ────────────
    { configKey: 'concurrency',             attribute: 'concurrency',         converter: toInt({ min: 1, default: DEFAULT_CONFIG.concurrency }),                                                        shouldReflect: true, on: 'update', description: 'Maximum concurrent uploads through the worker pool.' },
    { configKey: 'cancelTimeout',           attribute: 'cancel-timeout',      converter: toInt({ min: 0, default: DEFAULT_CONFIG.cancelTimeout }),                                             shouldReflect: true, on: 'update', description: 'How long (ms) a cancel waits for the aborted upload handler to settle (the row shows "Cancelling…"). Settles in time → `cancelled`; otherwise `cancel-timeout-behavior` applies and later results are ignored.' },
    { configKey: 'cancelTimeoutBehavior',   attribute: 'cancel-timeout-behavior', converter: toEnum(['error', 'remove'] as const, { default: DEFAULT_CONFIG.cancelTimeoutBehavior }),               shouldReflect: true, on: 'update', description: 'What a timed-out cancel does: `error` (status error, reason `cancel-timeout`, retryable) or `remove` (the file is removed from the list).' },
    { configKey: 'shouldAutoUpload',     attribute: 'auto-upload',         converter: defaultFlag('shouldAutoUpload'), default: DEFAULT_CONFIG.shouldAutoUpload,                                                       on: 'update', type: 'boolean', description: 'Auto-upload newly added files.' },
    { configKey: 'isUploadedFileRemovalAllowed',  attribute: 'allow-uploaded-file-removal',  converter: defaultFlag('isUploadedFileRemovalAllowed'), default: DEFAULT_CONFIG.isUploadedFileRemovalAllowed,                                                       on: 'update', type: 'boolean', description: 'Whether already-uploaded files can be removed.' },
    { configKey: 'shouldSinkCompleted',     attribute: 'sink-completed', converter: defaultFlag('shouldSinkCompleted'), default: DEFAULT_CONFIG.shouldSinkCompleted,                                                  on: 'update', type: 'boolean', description: 'Auto-move completed files to the end of the list (after `sink-completed-delay`).' },
    { configKey: 'sinkCompletedDelay',   attribute: 'sink-completed-delay', converter: toInt({ min: 0, default: DEFAULT_CONFIG.sinkCompletedDelay }),                                                 shouldReflect: true, on: 'update', description: 'Delay in ms before a completed file reorders. Only meaningful when sink-completed is on.' },
    { configKey: 'progressMode',            attribute: 'progress-mode',       converter: toEnum(['optimistic', 'pessimistic'] as const, { default: DEFAULT_CONFIG.progressMode }),   shouldReflect: true, on: 'update', description: 'Progress reporting contract: optimistic (tick before ACK, snap back on failure) or pessimistic (tick only after ACK).' },

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    { configKey: 'shouldKeepAliveWhenRemoved', attribute: 'keep-alive-when-removed', converter: toBool('default-false'),                                    on: 'none', type: 'boolean', description: 'Keep the store (files, running uploads) when the element is removed from the page. Default: a removal cancels every upload (handlers get their signal + cancel-timeout) and then destroys the store. A DOM move never tears anything down.' },


    // ── Persistence ───────────────────────────────────────────────────────────
    { configKey: 'storageKey',              attribute: 'storage-key',         converter: text(),                                                                       shouldReflect: true, on: 'update', description: 'Key of the persisted UI state (popover size; core SPEC §12.17). Unset / empty = off; set = localStorage `km-state:web-dropzone:<key>`, or `loadStateCallback` / `saveStateCallback`.' },

    // ── Callbacks (property-only) — each takes ONE ctx carrying `controller` + `element` ──
    { configKey: 'validateCallback',              converter: cb(),      on: 'update', type: '(ctx: ValidateContext) => ValidationResult', description: 'Custom per-file validation, after the built-in size / type checks. `ctx`: `{ file, existingFiles }`. Sync.' },
    { configKey: 'beforeFilesAddCallback',        converter: cb(),      on: 'update', type: '(ctx: BeforeFilesAddContext) => false | File[] | void | Promise<false | File[] | void>', description: 'Gate before a validated batch is added. `ctx`: `{ files, existingFiles }`. `false` cancels (files reported in `file-reject` with code `rejected`); a `File[]` replaces the batch (validated again); may be async.' },
    { configKey: 'beforeFilesRemoveCallback',     converter: cb(),      on: 'update', type: '(ctx: BeforeFilesRemoveContext) => false | void | Promise<false | void>', description: 'Gate before a user-initiated removal (row ✕, Clear all) or `removeFile` / `clear` with `{ shouldConfirm: true }`. `ctx`: `{ files, allFiles }`. `false` cancels; may be async.' },
    { configKey: 'beforeFilesCancelCallback',      converter: cb(),      on: 'update', type: '(ctx: BeforeFilesCancelContext) => false | void | Promise<false | void>', description: 'Gate before a cancel: `cancelFile(id)` / the row Cancel button (`files: [file]`) and `cancelAll()` / "Cancel all" (once, every file). `ctx`: `{ files, allFiles }`. `false` vetoes; may be async. Internal cancels (removing a running file, element removal) skip it.' },
    { configKey: 'beforeActionCallback',          converter: cb(),      on: 'update', type: '(detail: DropzoneActionEventDetail) => false | void | Promise<false | void>', description: 'Runs before any dropzone button activates — row ✕ / Cancel / Pause / Resume / Retry, the progress strip’s bulk buttons, the popover’s Clear all / Add more; on a bound satellite’s buttons too (core `/actions`). `false` cancels the item `onClick`, the built-in and the `action` event; another return value is ignored. May be async. The built-in still asks its own gate (`beforeFilesRemoveCallback`, `beforeFilesCancelCallback`).' },
    { configKey: 'uploadFileCallback',            converter: cb(),      on: 'update', type: '(ctx: FileUploadContext) => Promise<void | FileUploadResult>', description: 'Component-driven upload handler; added files run through the worker pool. `ctx`: `{ file, signal, setProgress, startBytes, startPercent, metadata, setMetadata, uploadMetadata }`.' },
    { configKey: 'retryPolicy',                   converter: toValue(), on: 'update', type: 'RetryPolicy', description: 'Retry policy applied when uploadFileCallback rejects. Property-only object.' },
    { configKey: 'fileIcons',                     converter: toValue(), on: 'update', type: 'Record<string, string>', description: 'Icon overrides keyed by extension or category. A value is markup (starts with `<`, inserted raw — NOT sanitized), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps (ctx `{ file }`), an icon-font class list (`fa-solid fa-file-pdf` → `<i class="dz__icon …">`), or text (an emoji). Property-only object.' },
    { configKey: 'getFileIconCallback',           converter: cb(),      on: 'update', type: '(ctx: FileIconContext) => string | null | undefined', description: 'Full-control file-icon resolver. `ctx`: `{ file }` + `labels`, `isReadonly`, `isDisabled`. Return an icon value — the same forms as `fileIcons` (markup NOT sanitized) — or null to fall back to fileIcons / category.' },
    { configKey: 'renderIconCallback',            converter: cb(),      on: 'update', type: '(name: string, ctx: IconRenderContext) => string | null | undefined', description: 'This element’s icon hook for the icon inputs (`icon`, `cancel-icon`, `remove-icon`, `overlay-icon`, `fileIcons` / `getFileIconCallback` values; a bound satellite’s `icon` too) — asked after markup and the built-in names (never sent here), before the page-wide `window.components.renderIconCallback`. `ctx`: `{ component, element, prefix }` + `{ file }` on a row button / file-type icon. Return markup (raw — NOT sanitized; empty string = no icon) or `null` / `undefined` = not mine. Live.' },
    { configKey: 'icons',                   attribute: 'icons',               converter: toObject<Record<string, string>>({ validate: isIconMap }),                   on: 'update', type: 'DropzoneIcons', description: 'Icon overrides BY NAME (core icon maps, rulebook C-CA-42) — `{ rowRetry: \'fa-solid fa-rotate\' }`; a value is an icon string (markup raw — NOT sanitized; a core built-in name; another name; an icon-font class list; text). Names (`DEFAULT_ICONS`): `prompt`, `overlay`, `summary`, `rowCancel`, `rowRemove`, `rowPause`, `rowResume`, `rowRetry`, `statusPending`, `statusPaused`, `statusComplete`, `statusError`, `statusCancelling`, `statusCancelled`, `fileImage`, `fileVideo`, `fileAudio`, `filePdf`, `fileDoc`, `fileSpreadsheet`, `fileArchive`, `fileCode`, `fileText`, `fileDefault`. Asked before the page-wide `window.components.icons` (`\'web-dropzone.<name>\'`, then `\'<name>\'`), the built-ins, the `renderIconCallback`s and the Lucide defaults; an explicit `icon` / `cancel-icon` / `remove-icon` / `overlay-icon` / `fileIcons` value wins. Bound satellites draw with this map. Property (object) or JSON attribute. Live (repainted in place).' },
    { configKey: 'translateCallback',             converter: cb(),      on: 'update', type: 'TranslateCallback', description: 'This element’s translation hook (core `/locale`): `({ component, key, template, params, locale }) => string | null | undefined`, asked for every label key this instance’s `labels` did not set, before the page-wide `window.components.locale.translateCallback`; bound satellites use it too. Return the finished text, or `null` / `undefined` = not mine. Live.' },
    { configKey: 'renderFileItemCallback',        converter: cb(),      on: 'update', type: '(ctx: FileItemRenderContext) => RenderCallbackResult', description: 'Custom render for a single file row (structural mode). `ctx`: `{ file, fileIndex, displayMode, isInPopover }` + `labels`, `isReadonly`, `isDisabled` (re-run in place when they change). Result: string = the row HTML, HTMLElement = the row itself (kept across updates; `file-row-update` fires on it), `null` / `undefined` = the built-in row, `false` = no row. Popover rows run it too, with `isInPopover: true`: the result fills one full-width cell of the popover table row (a `<tr>` result is the row itself; `null` = the built-in compact row).' },
    { configKey: 'renderListWrapperCallback',     converter: cb(),      on: 'update', type: '(ctx: ListWrapperRenderContext) => RenderCallbackResult', description: 'Custom wrapper around the rendered file rows (structural mode). `ctx`: `{ rowsHtml, files }` + `labels`, `isReadonly`, `isDisabled`. Result: string = HTML, Node = mounted, `null` / `undefined` = the plain rows, `false` = the list hidden.' },
    { configKey: 'renderPromptCallback',          converter: cb(),      on: 'update', type: '(ctx: PromptRenderContext) => RenderCallbackResult', description: 'Custom render for the drop-area prompt (structural mode). `ctx`: `labels`, `isReadonly`, `isDisabled` (re-run in place when they change). Result: string = HTML, Node = its markup (serialized), `null` / `undefined` = the built-in prompt, `false` = no prompt.' },
    { configKey: 'renderSummaryCallback',         converter: cb(),      on: 'update', type: '(ctx: SummaryRenderContext) => RenderCallbackResult', description: 'Custom render for the compact-mode summary (structural mode). `ctx`: `{ files }` + `labels`, `isReadonly`, `isDisabled`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in summary line, `false` = hidden.' },
    { configKey: 'renderRollingBodyCallback',     converter: cb(),      on: 'update', type: 'StatusSurfaceCallback', description: 'Rolling list appearance (structural mode): replace the whole rolling body. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in rolling block, `false` = hidden.' },
    { configKey: 'renderRollingFileInfoCallback', converter: cb(),      on: 'update', type: 'StatusSurfaceCallback', description: 'Rolling list appearance (structural mode): the file-info slot of the current row. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in file name, `false` = hidden.' },
    { configKey: 'renderRollingProgressCallback', converter: cb(),      on: 'update', type: 'StatusSurfaceCallback', description: 'Rolling list appearance (structural mode): the progress slot of the current row. `ctx`: `StatusSurfaceArgs`. Result: string = HTML, Node = mounted, `null` / `undefined` = the built-in bar + percent, `false` = hidden.' },
    { configKey: 'renderLoadingCallback',         converter: cb(),      on: 'update', type: '(ctx: LoaderRenderContext) => void | (() => void)', description: 'Draw the upload loader of the bound `<web-dropzone-indicator>` chip (`ctx.context` = `upload`): fill `ctx.containerElement`, optionally return a cleanup. Beats the page-wide `window.components.renderLoadingCallback`; unset = that, else the default `.dz__loader` (the shared `--base-loader-*` contract). The tiny per-row / summary loaders are CSS-only (`--dz-loader-*` tokens). Read when a loader is drawn.' },
    { configKey: 'customStyles',            attribute: 'custom-styles',       converter: toText({ isNullable: true }),                                                 on: 'update', type: 'string | null', description: 'Extra CSS for the shadow root (raw CSS — NOT sanitized). Comes after the page-wide `window.components[\'web-dropzone\'].customStyles`, so it overrides it; `getCustomStylesCallback` wins over it. An `@import` (an icon font) is also linked once in the document head (core).' },
    { configKey: 'getCustomStylesCallback',       converter: cb(),      on: 'update', type: '(ctx: CustomStylesContext) => string | null | undefined', description: 'Returns extra CSS for the shadow root (raw CSS — NOT sanitized); wins over `customStyles`. Re-run on every build and when `customStyles` / this callback change. `ctx`: context only (`controller`, `element`).' },
    { configKey: 'loadStateCallback',             converter: cb(),      on: 'update', type: 'LoadStateCallback<DropzoneState>', description: 'Persisted UI state source (core SPEC §12.17): `(ctx) => DropzoneState | null | Promise<…>`, `ctx`: `{ key }` + context. Set both callbacks; either one alone switches `localStorage` off. Read when the popover first opens.' },
    { configKey: 'saveStateCallback',             converter: cb(),      on: 'update', type: 'SaveStateCallback<DropzoneState>', description: 'Persisted UI state sink (core SPEC §12.17): `ctx`: `{ key, state }` + context, `state` = the WHOLE `DropzoneState` (`{ popoverWidth?, popoverHeight? }`). Set both callbacks; either one alone switches `localStorage` off. Called after the user resizes the popover.' },
];

/**
 * Event table (core SPEC §12.5): every happening is one DOM event (bubbles,
 * NOT composed) + a camelCase `on*` twin property called first with the same
 * detail. Every detail carries `controller` + `element` (non-enumerable).
 */
const EVENTS: readonly EventDef[] = [
    { name: 'file-add', description: 'A file entered the dropzone (one event per file). `detail`: `{ file }`. Twin: `onFileAdd(detail)`.' },
    { name: 'file-remove', description: 'A file left the list — LOCAL, client-side (row ✕, `removeFile(s)`, Clear all, a single-file replace, a mode-flip rebuild); one event per file. A running upload is cancelled first. Compare `file-delete`. `detail`: `{ file }`. Twin: `onFileRemove(detail)`.' },
    { name: 'files-change', description: 'Coalesced "queue updated" tick, at most once per animation frame. `detail`: `{ changedIds, files }`. Twin: `onFilesChange(detail)`.' },
    { name: 'change', description: 'The selection changed (add / remove / clear). `detail`: `{ files }`. Twin: `onChange(detail)`.' },
    { name: 'file-reject', description: 'Files failed validation, or `beforeFilesAddCallback` vetoed the add (code `rejected`). `detail`: `{ rejectedFiles: [{ file, validation: { isValid, error, code } }] }`. Twin: `onFileReject(detail)`.' },
    { name: 'file-retry', description: 'A failed / cancelled file was re-queued (status already `pending`). `detail`: `{ file }`. Twin: `onFileRetry(detail)`.' },
    { name: 'file-upload', description: '`uploadFileCallback` resolved for a file. `detail`: `{ file }`. Twin: `onFileUpload(detail)`.' },
    { name: 'file-delete', description: 'SERVER state: a removed file had server-side state (upload completed, or metadata stashed via `setMetadata`) — fires right after its `file-remove`; wire your server DELETE here. `detail`: `{ file }`. Twin: `onFileDelete(detail)`.' },
    { name: 'file-cancel', description: 'A cancel finished. `detail`: `{ file, result: \'cancelled\' | \'timeout-error\' | \'timeout-remove\', uploadedBytes, metadata }`. Server-side cleanup of a partial upload is the app\'s job. Twin: `onFileCancel(detail)`.' },
    { name: 'file-progress', description: 'A file\'s progress changed. `detail`: `{ id, progress, status, file }`. Twin: `onFileProgress(detail)`.' },
    { name: 'file-status-change', description: 'A file\'s status transitioned. `detail`: `{ id, oldStatus, newStatus, file }`. Twin: `onFileStatusChange(detail)`.' },
    { name: 'file-update', description: 'A file field other than progress / status changed (preview generated, upload result merged). `detail`: `{ file }`. Twin: `onFileUpdate(detail)`.' },
    { name: 'overlay-enter', description: 'A drag entered the drag overlay (`overlay-target`). `detail`: `{ overlayElement }`. Twin: `onOverlayEnter(detail)`.' },
    { name: 'overlay-leave', description: 'A drag left the drag overlay. `detail`: `{ overlayElement }`. Twin: `onOverlayLeave(detail)`.' },
    { name: 'action', description: 'A dropzone button was activated — here or on a bound satellite (`<web-dropzone-list>`, `<web-dropzone-progress>`). Core `/actions` order: `beforeActionCallback` → item `onClick` → built-in → this event (a notification after the fact; `files` is the state the built-in left, so a remove the `beforeFilesRemoveCallback` vetoed still reports, with the file still there). `detail`: `action` (`remove` | `cancel` | `pause` | `resume` | `retry` | `pause-all` | `resume-all` | `cancel-all` | `retry-all` | `clear` | `add-more`), `item`, `source` (`row-toolbar` | `toolbar`), `file` (row actions), `files`, `sourceEvent`, `triggerElement`, `dataset`. The per-purpose events (`file-remove`, `file-cancel`, `file-retry`, …) still fire. Twin: `onAction(detail)`.' },
    { name: 'ready', description: 'Core lifecycle event: fired ONCE, after the first build (the store is live, `el.controller` works). A later rebuild (mode flip) or a DOM move does not fire it again. The host gets the `ready` attribute and `:state(ready)`; `await el.whenReady()` is the promise form. Hold the first build with the `defer` attribute and `release()`. `detail`: `controller` / `element`. Twin: `onReady(detail)`.' },
];

/**
 * Every `<web-dropzone>` input, keyed by `configKey` — exactly the input rows:
 * the store's `DropzoneEngineOptions` without its engine wiring (`isHeadless`,
 * `container`, `hostElement`), plus the element-only inputs. The element's
 * typed properties (`el.maxFileSize`, `el.isReadonly`, …) and the responsive
 * rules' partials use it. Inputs that are unset by default (`null` = not set,
 * the store decides) are typed `| null`.
 */
export type DropzoneElementConfig = Omit<
    DropzoneEngineOptions,
    | 'isHeadless' | 'container' | 'hostElement' | 'customStylesOptions'
    | 'accept' | 'icon' | 'cancelIcon' | 'removeIcon' | 'overlayIcon' | 'name' | 'storageKey'
    | 'renderMode' | 'selectorAppearance' | 'listAppearance' | 'cardSize' | 'isThumbnailsShown'
    | 'controls' | 'itemControls' | 'labels'
> & {
    /** Partial UI strings; `undefined` = the built-in English (`null` is refused). */
    labels?: DropzoneLabelOverrides;
    accept?: string | null;
    icon?: string | null;
    cancelIcon?: string | null;
    removeIcon?: string | null;
    overlayIcon?: string | null;
    name?: string | null;
    storageKey?: string | null;
    renderMode?: DropzoneRenderMode | null;
    selectorAppearance?: SelectorAppearance | null;
    listAppearance?: ListAppearance | null;
    cardSize?: CardSize | null;
    /** Tristate: `null` = auto (thumbnails for grid, icons elsewhere). */
    isThumbnailsShown?: boolean | null;
    controls?: DropzoneControl[] | null;
    itemControls?: FileItemPart[] | null;
    /** Extra shadow-root CSS (raw); the instance layer over the page-wide one. */
    customStyles?: string | null;
    shouldKeepAliveWhenRemoved?: boolean;
    /** Required: no file selected → `valueMissing` (core, SPEC §6.6). */
    isRequired?: boolean;
    renderLoadingCallback?: RenderLoadingCallback | null;
};

/**
 * DropzoneElement - <web-dropzone> custom element
 */
export class DropzoneElement extends BlissElement<DropzoneEventMap, DropzoneController> {
    // Opt into the form-associated custom element lifecycle so the surrounding
    // <form> sees this element in form.elements, form.reset(), and FormData
    // submissions. Core owns the single attachInternals() (exposed lazily via
    // the protected `internals` getter and the public `el.form`).
    static formAssociated = true;

    protected static override inputs = INPUTS;
    protected static override events = EVENTS;

    // `on*` twins — called with the event detail (core installs the accessors).
    declare onFileAdd: ((detail: FileAddEventDetail) => void) | null;
    declare onFileRemove: ((detail: FileRemoveEventDetail) => void) | null;
    declare onFilesChange: ((detail: FilesChangeEventDetail) => void) | null;
    declare onChange: ((detail: ChangeEventDetail) => void) | null;
    declare onFileReject: ((detail: FileRejectEventDetail) => void) | null;
    declare onFileRetry: ((detail: FileRetryEventDetail) => void) | null;
    declare onFileUpload: ((detail: FileUploadEventDetail) => void) | null;
    declare onFileDelete: ((detail: FileDeleteEventDetail) => void) | null;
    declare onFileCancel: ((detail: FileCancelEventDetail) => void) | null;
    declare onFileProgress: ((detail: FileProgressEventDetail) => void) | null;
    declare onFileStatusChange: ((detail: FileStatusChangeEventDetail) => void) | null;
    declare onFileUpdate: ((detail: FileUpdateEventDetail) => void) | null;
    declare onOverlayEnter: ((detail: OverlayEventDetail) => void) | null;
    declare onOverlayLeave: ((detail: OverlayEventDetail) => void) | null;
    declare onAction: ((detail: DropzoneActionEventDetail) => void) | null;
    declare onReady: ((detail: ReadyEventDetail) => void) | null;

    #shadow: ShadowRoot;
    #dropzone?: WebDropzone;
    #container: HTMLElement;
    /** Core's custom-CSS handle (page layer + instance layer), made on the first build. */
    #customStyles: CustomStylesHandle | null = null;
    /** Unsubscribe from the shared page-drag tracker (set while `highlight-on-page-drag` is live). */
    #unsubscribePageDrag?: () => void;
    /** A file drag is over the page (core `observePageDrag`). */
    #isPageDragging = false;
    #isDropActive = false;

    /**
     * What the engine reports to — built once, so every engine (each rebuild)
     * shares it: `element` / `controller` for every ctx, and `dispatchEngineEvent` routing
     * engine happenings to `emit()`.
     */
    /**
     * Persisted UI state (core SPEC §12.17, rulebook C-CA-17): one handle on
     * the host — `storage-key` + `loadStateCallback` / `saveStateCallback`,
     * default localStorage `km-state:web-dropzone:<key>`. Made here (not in
     * the store) so it outlives a rebuild; injected through the engine host.
     */
    readonly #stateStore = createStateStore<DropzoneState>(this, {
        getConfig: () => this.config,
        toContext: (data) => this.withContext(data),
    });

    readonly #engineHost: DropzoneEngineHost = {
        element: this,
        stateStore: this.#stateStore,
        getController: () => this.controller,
        dispatchEngineEvent: (name, detail) => {
            // Re-stamp the form value before listeners run, so a `change`
            // handler reading the form sees the new selection.
            if (name === 'change') this.#reconcileFormValue();
            this.emit(name, detail as never);
            // A managed picker re-renders its selector on `change` (a listener
            // of the emit above), so the validity anchor stamped before it is
            // detached now — re-stamp the flags with the fresh one, or a
            // blocked submit has nothing to focus / point the bubble at.
            if (name === 'change') this.#reconcileValidity(this.#dropzone?.getFiles().length ?? 0);
        }
    };

    constructor() {
        super();

        // Shadow DOM + the shared base stylesheet (one constructed sheet for every instance).
        this.#shadow = this.attachShadow({ mode: 'open' });
        adoptStyles(this.#shadow, styles);
        adoptStyles(this.#shadow, ICON_CSS);   // named icons (core renderIcon, SPEC §12.33)

        // Container the core store renders into.
        this.#container = document.createElement('div');
        this.#container.className = 'dz__host';
        this.#shadow.appendChild(this.#container);
        // The file list / popover rows keep their scroll position across a DOM move (core, SPEC §12.31).
        keepScrollAcrossMove(this, () => this.#container.querySelectorAll('.dz__file-list, .dz__files-inside, .dz__popover-body'));

        // Satellites bind through a NON-flushing twin of `el.controller`
        // (see store-link.ts): they read the store while it is emitting.
        linkStoreController(this, createDropzoneController(() => this.#dropzone));
        linkStoreReorder(this, (file) => this.#dropzone?.isReorderEligible(file) ?? false);
        linkStoreActions(this, (request) => this.#dropzone?.activateAction(request) ?? Promise.resolve(false));
    }

    /**
     * The public facade (`el.controller`): built once over core
     * `createControllerFacade` (frozen), delegates to the live store (flushing
     * pending input writes first), so it survives rebuilds. Satellites bind
     * through the non-flushing twin instead (see store-link.ts).
     */
    protected override createController(): DropzoneController {
        return createDropzoneController(() => {
            this.flush();
            return this.#dropzone;
        });
    }

    /**
     * Called by the browser when the surrounding <form> is reset. Clears the
     * dropzone selection so the component participates in the standard reset.
     */
    formResetCallback(): void {
        this.#dropzone?.clear();
    }

    /**
     * Core reports a flip of the effective disabled state — the `disabled`
     * input OR an ancestor `<fieldset disabled>` (`isEffectivelyDisabled`).
     * `el.isDisabled` keeps the author's value, like a native control.
     */
    protected override disabledChanged(isDisabled: boolean): void {
        this.#dropzone?.setOptions({ isDisabled });
        this.#reconcileDropActive();
        this.#reconcileValidity(this.#dropzone?.getFiles().length ?? 0);
    }

    /**
     * True while the dropzone is drop-active (`highlight-on-page-drag` + files are
     * dragged over the page + it accepts drops). Mirrors the `drop-active` attribute
     * / `:state(drop-active)`.
     */
    get isDropActive(): boolean {
        return this.#isDropActive;
    }

    // ── core lifecycle hooks ──────────────────────────────────────────────────

    /** Structural change (or first connect): rebuild the store from scratch. */
    protected override reinit(): void {
        this.#rebuildStore();
        this.#reconcilePageDrag();
    }

    /**
     * Custom CSS (core usage "Style injection", rulebook C-CA-15): the page
     * layer `window.components['web-dropzone'].customStyles` /
     * `.getCustomStylesCallback(ctx)`, then this instance's `customStyles` /
     * `getCustomStylesCallback`. One handle, made on the first build, refreshed
     * per build. The drag overlay's core layer gets the same options
     * (`createLayer({ customStylesOptions })`, engine option) — core refreshes
     * that layer's copy with this handle.
     */
    #reconcileCustomStyles(): void {
        if (this.#customStyles) return this.#customStyles.refresh();
        this.#customStyles = createCustomStyles(this, this.#shadow, this.#customStylesOptions);
    }

    /** The custom-CSS options: the host's handle and the drag overlay's layer (one object). */
    readonly #customStylesOptions: CustomStylesOptions = {
        cssClass: 'dz-custom-styles',
        getContext: () => this.withContext({}),
        getInstanceStyles: () => ({
            css: this.config.customStyles as string | null,
            callback: this.config.getCustomStylesCallback as ((ctx: object) => string | null | undefined) | null,
        }),
    };

    /**
     * In-place change: patch the live store via `setOptions`. A change to any
     * of the four mode-determining inputs can flip the operating mode, which the
     * store can't apply in place — detect that and do a full rebuild instead
     * (matching the pre-core behaviour, where a mode flip reset the selection).
     */
    protected override update(partial: Record<string, unknown>): void {
        if ('shouldHighlightOnPageDrag' in partial || 'isReadonly' in partial) this.#reconcilePageDrag();
        if (
            'renderMode' in partial ||
            'displayMode' in partial ||
            'selectorAppearance' in partial ||
            'listAppearance' in partial
        ) {
            const next = this.#resolveMode();
            if (this.#dropzone && this.#dropzone.getOptions().renderMode !== next) {
                this.#rebuildStore();
                return;
            }
        }

        // Custom styles are a shadow-root concern, not a store change.
        if ('customStyles' in partial || 'getCustomStylesCallback' in partial) {
            this.#customStyles?.refresh();
        }

        const storePartial: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(partial)) {
            if (key === 'customStyles' || key === 'getCustomStylesCallback') continue; // handled above
            if (key === 'renderLoadingCallback') continue;   // read by the loaders when they draw
            storePartial[key] = value === null ? undefined : value;
        }
        delete storePartial.isDisabled; // applied by disabledChanged() (input OR fieldset)
        delete storePartial.isRequired; // element-only: form validity (core refreshRequired)
        if (this.#dropzone && Object.keys(storePartial).length > 0) {
            this.#dropzone.setOptions(storePartial as Partial<DropzoneEngineOptions>);
        }

        // Form-relevant changes re-stamp the FormData; the count rules,
        // read-only and the labels only affect validity (`isRequired` is core's,
        // re-evaluated after every flush).
        if ('name' in partial) {
            this.#reconcileFormValue();
        } else if (
            'minFileCount' in partial || 'maxFileCount' in partial || 'isReadonly' in partial ||
            'labels' in partial || 'translateCallback' in partial || 'locale' in partial
        ) {
            this.#reconcileValidity(this.#dropzone?.getFiles().length ?? 0);
        }
    }

    /**
     * Page-wide locale / labels changed (`window.components.locale`, core
     * `/locale`): re-render in place with the same config — the store's labels
     * resolve the new page-wide strings, the render callbacks re-run (files,
     * uploads, an open popover kept) — and the bound satellites follow on the
     * store's config-changed signal. The validity message is re-stamped too.
     */
    protected override localeChanged(): void {
        if (!this.#dropzone) return;
        this.#dropzone.refreshLabels();
        this.#reconcileValidity(this.#dropzone.getFiles().length);
    }

    /**
     * The page-wide `window.components.renderIconCallback` changed (core,
     * C-CA-40): repaint the icons in place — prompt icon, row Cancel / Remove
     * buttons, the open popover. No re-render, so focus, scroll and the open
     * popover are kept; bound satellites repaint through their own hook.
     */
    protected override iconsChanged(): void {
        this.#dropzone?.repaintIcons();
    }

    /**
     * Activate: (re)start the store's page-level wiring. The store itself is
     * built once by `reinit()` and survives a DOM move — files, in-flight
     * uploads and popover state are kept (decision D1). Only a store torn down
     * by a removal (`removedCallback`) is rebuilt here, fresh and empty. The
     * FOUC hook is core's `ready` attribute / `:state(ready)`.
     */
    protected override connect(): void {
        if (this.#dropzone) this.#dropzone.activate();
        else this.#buildStore();
        this.#reconcilePageDrag();

        initLogger.debug('DropzoneElement connected');
    }

    /**
     * Deactivate: stop the store's document / window listeners and popover
     * positioning. The store, its files and uploads are kept — a DOM move
     * reconnects without a rebuild; `destroy()` tears it down.
     */
    protected override disconnect(): void {
        this.#dropzone?.deactivate();
        this.#reconcilePageDrag();
        initLogger.debug('DropzoneElement disconnected');
    }

    /**
     * Removed from the page (still detached one frame after `disconnect()` —
     * a DOM move never gets here). Unless `keep-alive-when-removed`:
     * cancel every upload by the cancel rule (handlers get their signal and
     * up to `cancel-timeout`; no `beforeFilesCancelCallback` — there is no UI
     * to veto from) and then destroy the store. Re-adding the element after
     * that builds a fresh, empty store (`connect()`; `ready` does not fire
     * again — it is a once-per-element core event); re-adding it while the
     * cancels are still settling keeps the store (its uploads cancelled).
     */
    protected override removedCallback(): void {
        if (this.config.shouldKeepAliveWhenRemoved) return;
        const engine = this.#dropzone;
        if (!engine) return;
        void engine.cancelAllNow().finally(() => {
            if (this.#dropzone !== engine || this.isConnected) return; // re-added meanwhile
            this.#teardownStore(engine);
            initLogger.debug('DropzoneElement removed — uploads cancelled, store destroyed');
        });
    }

    /**
     * `el.destroy()` (core) — final teardown, immediate: every running upload
     * handler gets its AbortSignal at once (no `cancel-timeout` grace, no
     * events after — the app asked for it; contrast `removedCallback`, which
     * cancels by the cancel rule first). Destroys the store and clears the
     * form value; the element is inert afterwards.
     */
    protected override destroyCallback(): void {
        if (this.#dropzone) this.#teardownStore(this.#dropzone);
        this.#customStyles?.destroy();
        this.#customStyles = null;
    }

    // ── drop-active (highlight-on-page-drag) ─────────────────────────────────────

    /**
     * Join / leave the shared page-drag tracker per `highlight-on-page-drag`
     * and the connection state (one page listener set for every instance),
     * then re-derive the drop-active state.
     */
    #reconcilePageDrag(): void {
        const shouldTrack = this.isConnected && !!this.config.shouldHighlightOnPageDrag;
        if (shouldTrack && !this.#unsubscribePageDrag) {
            this.#unsubscribePageDrag = observePageDrag({
                types: ['Files'],
                onDropActiveChange: (isDragging) => {
                    this.#isPageDragging = isDragging;
                    this.#reconcileDropActive();
                },
            });
        } else if (!shouldTrack && this.#unsubscribePageDrag) {
            this.#unsubscribePageDrag();
            this.#unsubscribePageDrag = undefined;
            this.#isPageDragging = false;
        }
        this.#reconcileDropActive();
    }

    /** Drop-active = tracking + a file drag over the page + the dropzone accepts drops. */
    #reconcileDropActive(): void {
        const isDropActive = !!this.#unsubscribePageDrag
            && this.#isPageDragging
            && !this.isEffectivelyDisabled
            && !this.config.isReadonly;
        if (isDropActive === this.#isDropActive) return;
        this.#isDropActive = isDropActive;
        setDropActiveState(this, this.internals, isDropActive);
    }

    /** Destroy `engine` (if it is still the live store) and clear the form value. */
    #teardownStore(engine: WebDropzone): void {
        if (this.#dropzone !== engine) return;
        engine.destroy();
        this.#dropzone = undefined;
        this.#reconcileFormValue();
    }

    // ── store lifecycle ───────────────────────────────────────────────────────

    /**
     * Replace the store (a mode flip). The old store's files can't move to
     * the new one (in-flight handlers are bound to it), so they are removed
     * and REPORTED — `file-remove` per file + one `change` — before the old
     * store is destroyed; their uploads get the abort signal.
     */
    #rebuildStore(): void {
        const old = this.#dropzone;
        if (old) {
            old.dropAllFiles();
            old.destroy();
        }
        this.#dropzone = undefined;
        this.#buildStore();
    }

    #buildStore(): void {
        const config = this.#assembleConfig();
        this.#reconcileCustomStyles();

        this.#dropzone = new WebDropzone(this.#container, config, this.#engineHost);
        this.#reconcileFormValue();

        // The store is live: `el.controller` now reaches it. Satellites that
        // are waiting for a store (connected first, or mounted by the store
        // itself during the build) bind on this internal signal; core's public
        // `ready` fires once, after the first build.
        announceStoreBuild(this);

        initLogger.debug('Dropzone initialized', { config });
    }

    /**
     * Resolve the effective `renderMode` from the explicit input + implicit
     * detection. An explicit `render-mode="…"` / `el.renderMode` always wins.
     * Otherwise: presence of any renderer-trigger attribute → 'bulk'; absence
     * → 'headless'. The implicit path never lands on 'structural' — that
     * requires an explicit `render-mode="structural"`.
     */
    #resolveMode(): DropzoneRenderMode {
        const explicit = this.config.renderMode as DropzoneRenderMode | null;
        if (explicit) return explicit;
        const hasRendererAttr = this.hasAttribute('display-mode')
            || this.hasAttribute('selector-appearance')
            || this.hasAttribute('list-appearance');
        return hasRendererAttr ? 'bulk' : 'headless';
    }

    /**
     * Build the store config from the merged `this.config`: strip "unset" (null)
     * keys so the store sees them as absent (it applies its own defaults), then
     * add the runtime wiring (resolved mode, container, host element).
     */
    #assembleConfig(): DropzoneEngineOptions {
        const cfg: Record<string, unknown> = { ...this.config };
        for (const key of Object.keys(cfg)) {
            if (cfg[key] === null) delete cfg[key];
        }

        // Element-only inputs: the store never reads them.
        delete cfg.customStyles;
        delete cfg.shouldKeepAliveWhenRemoved;
        delete cfg.isRequired;

        cfg.isDisabled = this.isEffectivelyDisabled;

        const renderMode = this.#resolveMode();
        cfg.renderMode = renderMode;
        cfg.isHeadless = renderMode === 'headless';

        // Shadow DOM container for popover anchoring + form-element host.
        cfg.container = this.#container;
        cfg.hostElement = this;
        cfg.customStylesOptions = this.#customStylesOptions;
        return cfg as DropzoneEngineOptions;
    }

    // ── form value ────────────────────────────────────────────────────────────

    /**
     * Build a FormData containing every selected File under the configured
     * `name`, and hand it to `internals.setFormValue()`. This is what makes the
     * surrounding <form> submit real file blobs the same way `<input type="file">`
     * would. If `internals` is unavailable (older browser, jsdom), this is a
     * no-op and consumers can still read `this.files` programmatically.
     */
    #reconcileFormValue(): void {
        const internals = this.internals;
        if (!internals) return;
        const files = this.#dropzone?.getFiles() ?? [];
        const name = this.getAttribute('name');

        if (!name || files.length === 0) {
            internals.setFormValue(null);
        } else {
            const formData = new FormData();
            for (const f of files) {
                formData.append(name, f.file, f.name);
            }
            internals.setFormValue(formData);
        }

        this.#reconcileValidity(files.length);
    }

    /**
     * The count rules → the form's native validity, each its own flag through
     * core `setValidityFlag` (SPEC §6.6), so they never clear `required`'s
     * `valueMissing` (core) or each other:
     * - `minFileCount`: at least one file but fewer than the minimum →
     *   `rangeUnderflow` (`errors.minFileCount`). An empty selection is not
     *   checked here — that is `required` (native min rules skip an empty field).
     * - `maxFileCount`: more files than the maximum → `rangeOverflow`
     *   (`errors.maxFileCount`). Adds past the cap are rejected, so this only
     *   happens when the cap is lowered after files were added.
     * Read-only / disabled (native: barred from constraint validation) clear
     * both. Then `refreshRequired()` re-evaluates `valueMissing`.
     */
    #reconcileValidity(fileCount: number): void {
        const options = this.#dropzone?.getOptions();
        const label = this.#dropzone?.label ?? defaultLabel;
        const isChecked = !this.config.isReadonly && !this.isEffectivelyDisabled;
        const min = options?.minFileCount ?? 0;
        const max = options?.maxFileCount ?? 0;
        const anchor = this.getValidityAnchor();
        this.setValidityFlag(
            'rangeUnderflow',
            isChecked && min > 0 && fileCount > 0 && fileCount < min ? label('errors.minFileCount', { ctx: { count: min } }) : null,
            anchor,
        );
        this.setValidityFlag(
            'rangeOverflow',
            isChecked && max > 0 && fileCount > max ? label('errors.maxFileCount', { ctx: { count: max } }) : null,
            anchor,
        );
        this.refreshRequired();
    }

    /** `required`: empty = no file selected (what the form would submit). */
    protected override isValueEmpty(): boolean {
        return (this.#dropzone?.getFiles().length ?? 0) === 0;
    }

    /** The `valueMissing` message — the `errors.required` label. */
    protected override getRequiredMessage(): string {
        return (this.#dropzone?.label ?? defaultLabel)('errors.required');
    }

    /**
     * The validation bubble points at the selector's focusable control: the
     * button (button / minimal / native appearance), the compact summary line,
     * else the drop card's file input — the card's keyboard control (its tab
     * stop, named by the prompt text; the card's `:focus-within` ring). Never
     * the card `<div>`: the browser can't focus it, so a blocked submit would
     * log "not focusable" and show no bubble. Headless (nothing rendered) →
     * the host. Bulk mode renders through the managed satellites
     * (`<web-dropzone-picker managed>`, …), each with its own shadow root —
     * searched in order after the container itself (structural mode renders
     * straight into it). Picked by priority, not document order: the file
     * input comes before the button in every appearance.
     */
    protected override getValidityAnchor(): HTMLElement | undefined {
        const roots: ParentNode[] = [this.#container];
        for (const satellite of this.#container.querySelectorAll('[managed]')) {
            if (satellite.shadowRoot) roots.push(satellite.shadowRoot);
        }
        for (const selector of ['.dz__button, .dz__minimal, .dz__native-button', '.dz__summary-line', '.dz__dropzone--card > .dz__dropzone-input']) {
            for (const root of roots) {
                const found = root.querySelector<HTMLElement>(selector);
                if (found) return found;
            }
        }
        return undefined;
    }

    // ── public API ────────────────────────────────────────────────────────────

    /** Get all current files. */
    get files(): FileState[] {
        this.flush();
        return this.#dropzone?.getFiles() || [];
    }

    /**
     * `true` while any file is pending / uploading / paused / cancelling —
     * work that leaving the page (or removing the element) would lose.
     * Graceful exit: `await el.cancelAll(); el.destroy()`.
     */
    get hasActiveUploads(): boolean {
        this.flush();
        return !!this.#dropzone?.hasActiveUploads;
    }

    /** Add files programmatically. */
    addFiles(files: FileList | File[]): Promise<void> {
        this.flush();
        return this.#dropzone?.addFiles(files) ?? Promise.resolve();
    }

    /** Remove a file by ID. Skips the removal gate unless `opts.shouldConfirm` is set. */
    removeFile(id: string, opts?: { shouldConfirm?: boolean }): Promise<void> {
        this.flush();
        return this.#dropzone?.removeFile(id, opts) ?? Promise.resolve();
    }

    /** Remove files by ID (the pair of `addFiles`). Same gate semantics as `removeFile`; the gate runs once for the batch. */
    removeFiles(ids: readonly string[], opts?: { shouldConfirm?: boolean }): Promise<void> {
        this.flush();
        return this.#dropzone?.removeFiles(ids, opts) ?? Promise.resolve();
    }

    /** Clear all files. Same gate semantics as `removeFile`. */
    clear(opts?: { shouldConfirm?: boolean }): Promise<void> {
        this.flush();
        return this.#dropzone?.clear(opts) ?? Promise.resolve();
    }

    /** Update file progress (for upload tracking). */
    updateFileProgress(id: string, progress: number): void {
        this.flush();
        this.#dropzone?.updateFileProgress(id, progress);
    }

    /** Set file status (pending, uploading, complete, error). */
    setFileStatus(id: string, status: FileState['status'], error?: string): void {
        this.flush();
        this.#dropzone?.setFileStatus(id, status, error);
    }

    /** The file with this id, or `null`. */
    getFileById(id: string): FileState | null {
        this.flush();
        return this.#dropzone?.getFileById(id) ?? null;
    }

    // ── upload pipeline — only meaningful when uploadFileCallback is set ───────

    /** Drain the queue of pending files through the worker pool. */
    uploadAll(): Promise<void> {
        this.flush();
        return this.#dropzone?.uploadAll() ?? Promise.resolve();
    }

    /** Upload a single file immediately, bypassing the queue. */
    uploadFile(id: string): Promise<void> {
        this.flush();
        return this.#dropzone?.uploadFile(id) ?? Promise.resolve();
    }

    /** Pause an in-flight upload. */
    pauseFile(id: string): void { this.flush(); this.#dropzone?.pauseFile(id); }

    /** Resume a paused file and re-queue it. */
    resumeFile(id: string): Promise<void> {
        this.flush();
        return this.#dropzone?.resumeFile(id) ?? Promise.resolve();
    }

    /**
     * Cancel a file's upload (uploading / pending / paused). Resolves when the
     * cancel finished — at once when nothing runs, else when the handler
     * settles or `cancel-timeout` fires.
     */
    cancelFile(id: string): Promise<void> {
        this.flush();
        return this.#dropzone?.cancelFile(id) ?? Promise.resolve();
    }

    /** Pause every uploading / pending file. */
    pauseAll(): void { this.flush(); this.#dropzone?.pauseAll(); }

    /**
     * Cancel every uploading / pending / paused file (`beforeFilesCancelCallback`
     * asked once). Resolves when every cancel finished.
     */
    cancelAll(): Promise<void> {
        this.flush();
        return this.#dropzone?.cancelAll() ?? Promise.resolve();
    }

    /** Resume every paused file. */
    resumeAll(): Promise<void> {
        this.flush();
        return this.#dropzone?.resumeAll() ?? Promise.resolve();
    }

    /** Retry every errored / cancelled file. */
    retryAll(): void { this.flush(); this.#dropzone?.retryAll(); }

    /** Retry a single file. */
    retryFile(id: string): void { this.flush(); this.#dropzone?.retryFile(id); }
}

/** Every input as a typed property (core usage "Typing the properties", rulebook C-CA-16). */
export interface DropzoneElement extends DropzoneElementConfig {}
