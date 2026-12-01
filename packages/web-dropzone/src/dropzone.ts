/**
 * WebDropzone - Renderer subclass of DropzoneEngine.
 *
 * Phase A · Steps 1+2 of the core/renderer split (see ARCHITECTURE.md). All
 * non-DOM state and pipelines live in `DropzoneEngine`
 * (`@keenmate/web-dropzone-core`);
 * this file owns rendering, the popover surface, the drag overlay, and
 * the DOM event wiring. Public API of `WebDropzone` is unchanged — both
 * core methods (inherited) and renderer methods are reachable as before.
 *
 * State-change wiring: the engine's `dispatchEngineEvent()` calls the renderer's
 * `onEngineEvent` hook (`file-progress`, `file-status-change`,
 * `file-update`, `file-add`, `file-remove`, `change`) BEFORE the event is
 * emitted, and the renderer patches the DOM there. Lifecycle hooks (`render`, `renderFileList`, `attach/
 * detachEventListeners`, `setup/cleanupOverlay`, `reconcileRowOrder`,
 * `onDestroy`) stay as method overrides — they're not state-driven.
 *
 * Module-level helpers (`formatFileSize`, `isImageFile`, etc.) moved to
 * `./dropzone-shared` so core and renderer can share them without a
 * circular import; they are re-exported from this module so existing
 * consumers (`import { formatFileSize } from '@keenmate/web-dropzone'`)
 * keep working.
 */

import { createLayer, createPopover } from '@keenmate/web-components-core/positioning';
import type { Layer, Placement, PopoverHandle } from '@keenmate/web-components-core/positioning';
import { adoptStyles, createDebounce, createId, deepActiveElement, dispatch, ICON_CSS, renderIcon, renderSlot, renderSlotHtml, SHEET_CHROME_CSS, startModalSession, observeElementSize, observePageDrag, Z_INDEX, type ModalSession, type SlotHtml } from '@keenmate/web-components-core';
import styles from './css/main.css?inline';
import { isPhoneSheet, observePhoneSheet } from './phone-sheet';
import {
    initLogger,
    uiLogger,
    interactionLogger,
    escapeHtml,
    DropzoneEngine,
    DEFAULT_CONFIG,
    formatFileSize,
    formatPercent,
    getFileTypeCategory,
    getFileIcon,
    isImageFile,
    createImagePreview
} from '@keenmate/web-dropzone-core';
import {
    patchProgressFill,
    patchProgressText,
    patchStatusIcon,
    patchActionButton as patchRowActionButton,
    patchCancelButton
} from './row-patching';
import type {
    DropzoneEngineOptions,
    DropzoneEngineHost,
    DropzoneEngineEventName,
    EngineEventDetail,
    FileState,
    DisplayMode,
    SelectorAppearance,
    ListAppearance,
    DropzoneControl,
    RollingRotation,
    CardSize
} from '@keenmate/web-dropzone-core';

// Re-export the shared pure helpers so existing consumers
// (`import { formatFileSize } from '@keenmate/web-dropzone'`) keep working
// — see `src/index.ts`, which still imports them from `./dropzone`.
export {
    formatFileSize,
    getFileTypeCategory,
    getFileIcon,
    isImageFile,
    createImagePreview
};

// Status / action icons live in `../core/icons` so the satellite renderers
// and any user-provided callbacks can share the same Lucide SVG family.
import { actionForStatus, statusLabel } from '@keenmate/web-dropzone-core';
// Row templates (list / detailed / grid / badges) are shared with the
// `<web-dropzone-list>` satellite via `./row-templates` — single source of
// truth so the polished styling in `_file-item.css` applies identically
// regardless of which renderer emits the row.
import * as RowTemplate from './row-templates';
import type { DzIconOptions, RowTemplateOptions } from './row-templates';
// Shared status-surface contract — the rolling list uses the same three
// callbacks (body / fileInfo / progress) as the indicator satellite, so
// templates port across surfaces unchanged. See ./status-surface.ts.
import { buildStatusSurfaceArgs, renderRollingSurface } from './status-surface';

/** Cells in the built-in popover row (`renderCompactItem`) — a custom popover row's cell spans them. */
const POPOVER_COLUMN_COUNT = 7;

/**
 * Expand `displayMode` shorthand into the three orthogonal axes. Explicit
 * values on `config` always win — the shorthand only supplies defaults for
 * axes the caller didn't set themselves.
 *
 * Mapping:
 *   list     → selector=card, list=list,     cardSize=compact
 *   detailed → selector=card, list=detailed, cardSize=compact
 *   grid     → selector=card, list=grid,     cardSize=compact
 *   compact  → selector=card, list=popover,  cardSize=compact
 */
function resolveDisplayConfig(config: DropzoneEngineOptions): {
    selectorAppearance: SelectorAppearance;
    listAppearance: ListAppearance;
    cardSize: CardSize;
} {
    const shorthand = config.displayMode ?? 'list';
    let selector: SelectorAppearance = 'card';
    let list: ListAppearance = 'list';
    let cardSize: CardSize = 'compact';

    switch (shorthand) {
        case 'detailed': list = 'detailed'; break;
        case 'grid':     list = 'grid';     break;
        case 'compact':  list = 'popover';  break;
        case 'list':
        default:         list = 'list';     break;
    }

    return {
        selectorAppearance: config.selectorAppearance ?? selector,
        listAppearance:     config.listAppearance     ?? list,
        cardSize:           config.cardSize           ?? cardSize
    };
}

/**
 * WebDropzone - Renderer subclass of `DropzoneEngine`.
 *
 * Inherits the file state, validation, upload pipeline, event emission,
 * reorder timers, persisted-state load/save, and overall-progress data
 * methods from `DropzoneEngine`. This class adds the DOM rendering layer
 * (popover, drag overlay, satellite mounting, click/keydown wiring) and
 * overrides the protected hooks declared on the base so core mutations
 * write back into the DOM.
 */
export class WebDropzone extends DropzoneEngine {
    private dragActive = false;
    /** Id of the card's prompt text — names the card's file input (`aria-labelledby`); page-unique (the engine can render in light DOM). */
    private readonly promptTextId = createId('dz-prompt');
    private popover: HTMLElement | null = null;
    private isPopoverOpen = false;
    /** Core `createPopover()` handle of the open popover (positioning, the
     *  overlay tree's outside click / Escape); null while it is closed. */
    private popoverHandle: PopoverHandle | null = null;
    /** Stops core's size watch on the popover (user-driven resize → saved
     *  to persisted state). Called in closePopover so it doesn't leak past
     *  the popover's lifetime. */
    private stopPopoverSizeWatch: (() => void) | null = null;
    /** The resize → save flow, debounced (core): a drag resize reports every
     *  tick; only the final dimension is persisted. */
    private readonly popoverSizeSave = createDebounce(() => this.flushPopoverSize(), 250);
    /** Follows core's phone presentation while the popover is open (a sheet on a phone, un-anchored). */
    private stopPopoverPhoneWatch: (() => void) | null = null;
    /** Core modal session while the popover is a phone sheet (SPEC §12.19): page inert, Tab trapped,
     *  Escape / Back close it, page scroll locked, keyboard inset; `end()` gives focus back. */
    private popoverSheetSession: ModalSession | null = null;
    /** Whether the open popover is presented as a phone sheet (null while closed). */
    private popoverIsSheet: boolean | null = null;
    /** The anchored panel's inline width / height (persisted or user-resized), put away while it is a sheet. */
    private popoverAnchoredSize: { width: string; height: string } = { width: '', height: '' };
    /** What had focus when the popover opened — the phone sheet's modal session gives focus back to it. */
    private popoverReturnFocus: HTMLElement | null = null;
    /** When true, the maxVisibleFileCount cap is ignored and all files are
     *  rendered. Toggled by the "Show N more" / "Show less" button at the
     *  end of the list (or the "+N" badge in badges mode). Reset on clear(). */
    private showAllList = false;

    // DOM elements
    private dropzoneEl: HTMLElement | null = null;
    private inputEl: HTMLInputElement | null = null;
    private fileListEl: HTMLElement | null = null;
    private filesInsideEl: HTMLElement | null = null;
    private summaryEl: HTMLElement | null = null;
    private overallProgressEl: HTMLElement | null = null;
    /**
     * The `<web-dropzone-list>` satellite mounted by `mountSatellites()`.
     * Used as a popover anchor in the satellite-rolling path (the actual
     * `.dz__file-list--rolling` element lives in the satellite's shadow
     * root and isn't reachable from `getPopoverAnchor`). Null when the
     * in-class renderer is in use.
     */
    private satelliteListEl: HTMLElement | null = null;
    /**
     * The `<web-dropzone-picker>` satellite mounted by `mountSatellites()`.
     * Owns the hidden file input on the satellite path (so `inputEl` is null
     * there) — the popover's "Add more" asks it to open the dialog.
     */
    private satellitePickerEl: (HTMLElement & { openFileDialog?: () => void }) | null = null;
    /**
     * Cache of element-returning `renderFileItemCallback` outputs, keyed by
     * file id. When present for a file, `patchFileRow` skips the re-render
     * path and dispatches a `file-row-update` event on the cached element
     * instead — preserving listeners and DOM identity across state ticks.
     * Pruned in `renderFileList` (files no longer visible) and in
     * `removeFile`.
     */
    private fileRowElements: Map<string, HTMLElement> = new Map();
    /** The engine's `renderContextVersion` the cached element rows were rendered with. */
    private rowRenderContextVersion = 0;


    // Drag overlay elements
    private overlayTarget: HTMLElement | null = null;
    /** The overlay's element (inside its core layer) while a file drag is over the page. */
    private dragOverlay: HTMLElement | null = null;
    private overlayLayer: Layer | null = null;
    /** Core `observePageDrag` subscription while an overlay target is set up. */
    private stopOverlayDragWatch: (() => void) | null = null;
    // Keeps the layer's theme attributes in step with the host's while the
    // overlay is shown (a theme switch mid-drag).

    // Event handler references for cleanup
    private boundHandleDragOver: (e: DragEvent) => void;
    private boundHandleDragLeave: (e: DragEvent) => void;
    private boundHandleDrop: (e: DragEvent) => void;
    private boundHandleClick: (e: MouseEvent) => void;
    private boundHandleInputChange: (e: Event) => void;
    private boundHandleWindowBlur: () => void;

    /**
     * Whether `onEngineEvent` reacts. On between `attachEventListeners` and
     * `detachEventListeners` (off during an `setOptions` re-render and
     * after destroy), mirroring the old substrate-listener lifetime.
     */
    private isEngineEventWiringActive = false;

    constructor(element: HTMLElement, config: DropzoneEngineOptions = {}, host?: DropzoneEngineHost) {
        super(element, config, host);

        // Bind event handlers
        this.boundHandleDragOver = this.handleDragOver.bind(this);
        this.boundHandleDragLeave = this.handleDragLeave.bind(this);
        this.boundHandleDrop = this.handleDrop.bind(this);
        this.boundHandleClick = this.handleClick.bind(this);
        this.boundHandleInputChange = this.handleInputChange.bind(this);
        this.boundHandleWindowBlur = this.removeOverlay.bind(this);

        initLogger.debug('WebDropzone initialized', { config: this.config });

        // Named icons (`icon`, `cancel-icon`, `remove-icon`) draw through core's
        // `.km-icon` rule — adopted into the root the store renders in (the
        // element's shadow root, or the document for a light-DOM mount).
        const root = element.getRootNode();
        if (root instanceof Document || root instanceof ShadowRoot) adoptStyles(root, ICON_CSS);

        this.render();
        this.attachEventListeners();
        this.setupOverlayTarget();
    }

    // ========================================================================
    // RENDERER-SIDE OVERRIDES OF CORE LIFECYCLE HOOKS
    //
    // Only lifecycle / structural hooks are overridden here. State-change
    // wiring (per-file row patches, summary / selector badge / overall
    // progress, popover refresh) runs through the engine's `onEngineEvent`
    // / `onConfigApplied` hooks — see below.
    // ========================================================================

    /** Final teardown — close the popover (if open) then wipe the host
     *  element's children so a destroy() call leaves no rendered DOM
     *  behind. Popover lives in `this.config.container || this.element`,
     *  so when the container is set externally the popover would leak
     *  past an `innerHTML = ''` wipe; closePopover handles the explicit
     *  removal. */
    /**
     * Whether the page-level wiring is live — the overlay's document / window
     * listeners and an open popover's positioning + outside-click / Escape
     * listeners. Built active; the element turns it off while detached
     * (`deactivate()` on disconnect, `activate()` on reconnect) so a DOM move
     * keeps the files, uploads and popover without leaking listeners.
     */
    private isActive = true;

    /** Reconnect: restore the page-level wiring `deactivate()` stopped. */
    activate(): void {
        if (this.isActive) return;
        this.isActive = true;
        this.setupOverlayTarget();
        // An open popover kept through a DOM move is positioned again (not a phone sheet).
        this.reconcilePopoverPresentation();
        uiLogger.debug('Activated');
    }

    /** Disconnect: stop the page-level wiring; files, uploads and the popover
     *  (open state + DOM) are kept for `activate()`. */
    deactivate(): void {
        if (!this.isActive) return;
        this.isActive = false;
        this.cleanupOverlay();
        // Keep an open popover (open state + DOM) but stop positioning it.
        this.popoverHandle?.setAnchored(false);
        uiLogger.debug('Deactivated');
    }

    protected override onDestroy(): void {
        this.closePopover();
        this.element.innerHTML = '';
    }

    // ========================================================================
    // RENDERING
    // ========================================================================

    protected override render(): void {
        // Headless store (see ARCHITECTURE.md): no rendering, no listener
        // wiring, no input element. Satellite renderers do all the UI;
        // this instance exists purely as a data + upload-loop source.
        if (this.config.isHeadless) {
            this.element.innerHTML = '';
            uiLogger.debug('Component is headless — skipping render');
            return;
        }
        // An open popover mounted in the element survives the re-render (a
        // labels / read-only / disabled change re-renders in place): taken out
        // before the wipe, put back after; `onConfigApplied` re-anchors it to
        // the new trigger.
        const keptPopover = this.isPopoverOpen && this.popover?.parentNode === this.element ? this.popover : null;
        keptPopover?.remove();
        this.element.innerHTML = this.renderComponent();
        this.satellitePickerEl = null;
        if (this.shouldUseSatelliteRendering()) {
            this.mountSatellites();
        }
        this.cacheElements();
        if (keptPopover) this.element.appendChild(keptPopover);
        const r = resolveDisplayConfig(this.config);
        uiLogger.debug('Component rendered', {
            displayMode: this.config.displayMode,
            selectorAppearance: r.selectorAppearance,
            listAppearance: r.listAppearance,
            cardSize: r.cardSize
        });
    }

    /**
     * Convenience-form rendering paths that decompose cleanly into a
     * `<web-dropzone-picker>` + `<web-dropzone-list>` pair.
     *
     * Gated by renderMode (hard switch — see DropzoneRenderMode):
     *   - 'bulk' (default)  → satellite path; render callbacks IGNORED.
     *   - 'structural'      → in-class render path so render callbacks
     *                         (`renderFileItemCallback`, etc.) take effect.
     *   - 'headless'        → render() short-circuits before reaching us.
     *
     * Notes on the satellite path:
     *  - `popover` is satellite — the list satellite renders the summary
     *    anchor and dispatches `summary-activate`. The popover wrapper
     *    (Floating UI + resize + persistence) stays in-class and opens on
     *    that event via the bridge in `mountSatellites`.
     *  - `files-inside` is satellite — the picker satellite gets
     *    `files-inside`, includes a `<slot>` inside its card, and the
     *    list satellite is mounted as the picker's light-DOM child with
     *    `nested="true"` so it uses the `.dz__files-inside--*` class
     *    family.
     */
    private shouldUseSatelliteRendering(): boolean {
        if (!this.config.hostElement) return false;
        if (this.config.renderMode === 'structural') return false;
        return true;
    }

    /** True only when consumer-provided render callbacks should be honored. */
    private isStructuralMode(): boolean {
        return this.config.renderMode === 'structural';
    }

    /**
     * Build + bind the satellite picker / list elements for the convenience
     * form. Called from `render()` after `innerHTML` has populated the
     * container shell. Each satellite is constructed imperatively so
     * `bindToStore` can run BEFORE `connectedCallback` fires — that way
     * the satellite sees `programmaticStoreEl` on its first connect and
     * never logs the "store not found" warning.
     */
    private mountSatellites(): void {
        const host = this.config.hostElement;
        if (!host) return;
        const container = this.element.querySelector('.dz__container');
        if (!container) return;
        const { selectorAppearance, listAppearance, cardSize } = resolveDisplayConfig(this.config);
        const filesInside = !!this.config.isFilesInside;

        // Plyr-style `controls` allowlist. Absent → mount every applicable
        // satellite (default). Present → only mount the named surfaces.
        const showSurface = (name: DropzoneControl): boolean =>
            !this.config.controls || this.config.controls.includes(name);
        const showPicker = showSurface('picker');
        const showList = showSurface('list') && listAppearance !== 'none';
        const showProgress = showSurface('overall-progress');

        type BindableSatellite = HTMLElement & { bindToStore?: (el: HTMLElement, owner?: HTMLElement) => void };

        // Files-inside composition only makes sense with a card selector
        // (button / minimal have no inside-the-card surface) AND needs both
        // the picker (host of the `<slot>`) and the list present. Falls back
        // to the sibling-layout otherwise.
        const insideMode = filesInside && showPicker && showList && selectorAppearance === 'card';

        let picker: BindableSatellite | null = null;
        if (showPicker) {
            picker = document.createElement('web-dropzone-picker') as BindableSatellite;
            // `managed` → skip the satellite's own :host token defaults so it
            // inherits every --dz-* from the store host (see variables.css).
            picker.setAttribute('managed', '');
            picker.setAttribute('selector-appearance', selectorAppearance);
            if (selectorAppearance === 'card') {
                picker.setAttribute('card-size', cardSize);
            }
            if (insideMode) {
                picker.setAttribute('files-inside', '');
            }
            picker.bindToStore?.(host, host); // the store owns it: its custom CSS applies too
            container.appendChild(picker);
        }
        this.satellitePickerEl = picker;

        if (showList) {
            const list = document.createElement('web-dropzone-list') as BindableSatellite;
            list.setAttribute('managed', '');   // inherit --dz-* from store host
            list.setAttribute('list-appearance', listAppearance);
            // Grid tile layout (uniform | natural). Only meaningful for
            // list-appearance="grid" but harmless to forward always.
            list.setAttribute('grid-layout', this.config.gridLayout ?? DEFAULT_CONFIG.gridLayout);
            // Grid finished-file flag (badge | overlay).
            list.setAttribute('grid-status', this.config.gridStatus ?? DEFAULT_CONFIG.gridStatus);
            if (insideMode) {
                // Switch the list's container class family to
                // `.dz__files-inside--*` so the existing files-inside CSS
                // applies inside the satellite shadow.
                list.setAttribute('nested', 'true');
            }
            list.bindToStore?.(host, host); // the store owns it: its custom CSS applies too
            // Rolling appearance's queue button dispatches `queue-open`
            // (the satellite owns no popover of its own). Bridge it to the
            // in-class popover so the convenience form behaves the same as
            // before. Standalone satellite consumers handle the event
            // themselves. (Non-composed: inside this shadow root it never
            // reaches the page.)
            if (listAppearance === 'rolling') {
                list.addEventListener('queue-open', () => this.togglePopover());
            }
            // Popover summary anchor: list satellite renders the summary
            // line and fires `summary-activate` on activation. Convenience
            // form opens the in-class popover from that event; standalone
            // consumers wire any UI.
            if (listAppearance === 'popover') {
                list.addEventListener('summary-activate', () => this.togglePopover());
            }
            if (insideMode && picker) {
                // List becomes a light-DOM child of the picker so the
                // picker's internal `<slot>` projects it into the card.
                picker.appendChild(list);
            } else {
                container.appendChild(list);
            }
            this.satelliteListEl = list;
        } else {
            this.satelliteListEl = null;
        }

        // Overall-progress satellite. Appended (it auto-hides via
        // `[data-empty="true"]`) — same behavior as the legacy inline strip
        // which used `:empty` to collapse — unless `controls` excludes it.
        if (showProgress) {
            const progress = document.createElement('web-dropzone-progress') as BindableSatellite;
            progress.setAttribute('managed', '');   // inherit --dz-* from store host
            progress.bindToStore?.(host, host); // the store owns it: its custom CSS applies too
            container.appendChild(progress);
        }
    }

    private renderComponent(): string {
        const { selectorAppearance, listAppearance, cardSize } = resolveDisplayConfig(this.config);
        const filesInside = this.config.isFilesInside || false;

        // The summary line (`.dz__summary`) is the standalone click target for
        // listAppearance='popover'. It is only useful with a card selector —
        // for button/minimal selectors the selector itself is the trigger and
        // the popover anchors directly to it (see getPopoverAnchor).
        const needsSummary = listAppearance === 'popover' && selectorAppearance === 'card';

        // The standalone list area is rendered only for in-place list variants
        // (list/detailed/grid/badges/rolling) and only when files-inside is off.
        const needsListArea =
            !filesInside &&
            (listAppearance === 'list' ||
             listAppearance === 'detailed' ||
             listAppearance === 'grid' ||
             listAppearance === 'badges' ||
             listAppearance === 'rolling');

        // `--manual-upload` modifier hides the "pending" status icon across
        // all list appearances (per-row + the popover summary fallback) when
        // auto-upload is off — the icon would otherwise show the second a
        // file is added, before any actual upload activity has happened.
        const isManualUpload = this.config.shouldAutoUpload === false;

        const containerClasses = [
            'dz__container',
            `dz__container--selector-${selectorAppearance}`,
            `dz__container--list-${listAppearance}`,
            selectorAppearance === 'card' ? `dz__container--card-${cardSize}` : '',
            filesInside ? 'dz__container--files-inside' : '',
            isManualUpload ? 'dz__container--manual-upload' : ''
        ].filter(Boolean).join(' ');

        // Satellite path — emit just the container shell. Picker, list,
        // and overall-progress satellites are appended programmatically
        // in `mountSatellites()` so we can `bindToStore` them before they
        // connect (avoids the "store not found" warning).
        if (this.shouldUseSatelliteRendering()) {
            return `<div class="${containerClasses}"></div>`;
        }

        // Aggregate progress strip lives alongside any visible file surface in
        // the host area — the inline list (list/detailed/grid/badges) or the
        // summary line for card+popover. Inside the popover itself the same
        // readout is rendered in the footer; for button/minimal+popover the
        // selector's count badge plays a similar role so we skip the strip
        // there (it'd dangle below an icon-only trigger).
        const needsOverallProgress = needsListArea || needsSummary;

        // Plyr-style `controls` allowlist. Absent → every surface renders
        // (default). Present → only the named surfaces render; the checks below
        // AND the composition intent with the existing structural conditions,
        // so a surface still won't render where it structurally can't.
        const showSurface = (name: DropzoneControl): boolean =>
            !this.config.controls || this.config.controls.includes(name);

        return `
            <div class="${containerClasses}">
                ${showSurface('picker') ? this.renderSelector(selectorAppearance, cardSize) : ''}
                ${needsSummary ? this.renderSummaryArea() : ''}
                ${needsListArea && showSurface('list') ? this.renderFileListArea(listAppearance) : ''}
                ${needsOverallProgress && showSurface('overall-progress') ? this.renderOverallProgressArea() : ''}
            </div>
        `;
    }

    /**
     * Render the selector area — card (drop zone), button, or minimal icon.
     * The native `<input type="file">` is included in every variant so the
     * file picker dialog can be opened from a click on any of them.
     */
    /**
     * ` disabled` for every button the store renders while it is disabled
     * (`disabled` or a disabled `<fieldset>`): native semantics, core SPEC
     * §6.4 — no interaction, not focusable. Calls from code still work.
     */
    private get disabledAttr(): string {
        return this.config.isDisabled ? ' disabled' : '';
    }

    /** The user can't add files: `disabled` (input or fieldset) or `readonly`. */
    private get isAddBlocked(): boolean {
        return !!this.config.isDisabled || !!this.config.isReadonly;
    }

    /**
     * Native semantics for the selector's controls (core SPEC §6.4): disabled
     * = `disabled` (no interaction, not focusable); read-only = still focusable,
     * marked `aria-disabled` (it adds nothing — the click handler refuses it).
     * A button that also opens the file popover stays a plain button under
     * read-only (`isListTrigger`): the files can still be looked at.
     */
    private selectorControlAttrs(): string {
        if (this.config.isDisabled) return 'disabled';
        if (this.config.isReadonly) return 'aria-disabled="true"';
        return '';
    }

    private renderSelector(appearance: SelectorAppearance, cardSize: CardSize): string {
        const disabled = this.config.isDisabled ? 'dz__dropzone--disabled' : this.config.isReadonly ? 'dz__dropzone--readonly' : '';
        const active = this.dragActive ? 'dz__dropzone--active' : '';
        const hasFiles = this.files.length > 0 ? 'dz__dropzone--has-files' : '';
        const filesInside = this.config.isFilesInside ? 'dz__dropzone--files-inside' : '';

        // Card: the hidden input is the keyboard control, named by the visible
        // prompt text (`aria-labelledby`); a custom / hidden prompt
        // (`renderPromptCallback`) leaves no prompt text → `ariaLabels.prompt`.
        // Button / minimal / native have their own <button>, so the input
        // leaves the tab order (one tab stop per selector).
        const content = appearance === 'card' ? this.renderCardContent(cardSize) : null;
        const inputA11yAttrs = !content
            ? 'tabindex="-1" aria-hidden="true"'
            : content.kind === 'default'
                ? `aria-labelledby="${this.promptTextId}"`
                : `aria-label="${escapeHtml(this.label('ariaLabels.prompt'))}"`;
        const input = `
            <input type="file"
                class="dz__dropzone-input"
                ${inputA11yAttrs}
                ${this.config.isMultiple ? 'multiple' : ''}
                ${this.config.accept ? `accept="${escapeHtml(this.config.accept)}"` : ''}
                ${this.selectorControlAttrs()}
            >
        `;

        if (appearance === 'button') {
            const label = escapeHtml(this.label('buttons.selectFiles'));
            const count = this.files.length;
            return `
                <div class="dz__dropzone dz__dropzone--button ${disabled}">
                    ${input}
                    <button type="button" class="dz__button" ${this.selectorControlAttrs()}>
                        <span class="dz__button-label">${label}</span>
                        ${count > 0 ? `<span class="dz__button-badge">${count}</span>` : ''}
                    </button>
                </div>
            `;
        }

        if (appearance === 'minimal') {
            const icon = RowTemplate.renderDzIcon(this.config.icon || DEFAULT_CONFIG.icon, this.iconOptions());
            const count = this.files.length;
            const ariaLabel = escapeHtml(this.label('ariaLabels.prompt'));
            return `
                <div class="dz__dropzone dz__dropzone--minimal ${disabled}">
                    ${input}
                    <button type="button" class="dz__minimal" aria-label="${ariaLabel}" ${this.selectorControlAttrs()}>
                        <span class="dz__minimal-icon" data-dz-icon>${icon}</span>
                        ${count > 0 ? `<span class="dz__minimal-badge">${count}</span>` : ''}
                    </button>
                </div>
            `;
        }

        if (appearance === 'native') {
            const label = escapeHtml(this.label('buttons.selectFiles'));
            const count = this.files.length;
            const labelText = count === 0
                ? this.label('labels.noFileChosen')
                : count === 1
                    ? this.files[0].name
                    : this.label('labels.filesChosen', { ctx: { count } });
            return `
                <div class="dz__dropzone dz__dropzone--native ${disabled}">
                    ${input}
                    <button type="button" class="dz__native-button" ${this.selectorControlAttrs()}>${label}</button>
                    <span class="dz__native-label" title="${escapeHtml(labelText)}">${escapeHtml(labelText)}</span>
                </div>
            `;
        }

        // Card (default)
        const filesInsideContent = this.config.isFilesInside ? this.renderFilesInsideArea() : '';

        return `
            <div class="dz__dropzone dz__dropzone--card dz__dropzone--card-${cardSize} ${disabled} ${active} ${hasFiles} ${filesInside}">
                ${input}
                ${content?.html ?? ''}
                ${filesInsideContent}
            </div>
        `;
    }

    /**
     * Render the inner content of the card selector. Honors
     * `renderPromptCallback` if provided.
     */
    private renderCardContent(cardSize: CardSize): SlotHtml {
        // `renderPromptCallback` through core `renderSlotHtml` (the card is one
        // HTML string): string = HTML, Node = its markup, null / undefined =
        // the default prompt below, false = no prompt.
        const cb = this.isStructuralMode() ? this.config.renderPromptCallback : null;
        return renderSlotHtml(cb ? () => cb(this.renderCtx({})) : null, () => this.renderDefaultCardContent(cardSize));
    }

    /** The built-in card prompt: icon, text, Browse button (big), hint. */
    private renderDefaultCardContent(cardSize: CardSize): string {
        const text = this.dragActive
            ? this.label('labels.dragActive')
            : this.label('labels.prompt');

        const icon = RowTemplate.renderDzIcon(this.config.icon || DEFAULT_CONFIG.icon, this.iconOptions());
        const hintText = this.label('labels.hint');
        const hint = hintText
            ? `<div class="dz__dropzone-hint">${escapeHtml(hintText)}</div>`
            : '';

        // Big card optionally exposes a dedicated Browse button. For minimal/
        // compact, the whole card is the click target — so no explicit button
        // is needed (avoids visual noise on dense layouts).
        const browseBtn = cardSize === 'big'
            ? `<button type="button" class="dz__card-action">${escapeHtml(this.label('buttons.selectFiles'))}</button>`
            : '';

        return `
            <div class="dz__dropzone-content">
                <div class="dz__dropzone-icon" data-dz-icon>${icon}</div>
                <div class="dz__dropzone-text" id="${this.promptTextId}">${escapeHtml(text)}</div>
                ${browseBtn}
                ${hint}
            </div>
        `;
    }

    private renderSummaryArea(): string {
        return `<div class="dz__summary"></div>`;
    }

    private renderFileListArea(listAppearance: ListAppearance): string {
        const reorderClass = this.config.shouldSinkCompleted ? ' dz__file-list--reorder-completed' : '';
        return `<div class="dz__file-list dz__file-list--${listAppearance}${reorderClass}"></div>`;
    }

    private renderFilesInsideArea(): string {
        const { listAppearance } = resolveDisplayConfig(this.config);
        const reorderClass = this.config.shouldSinkCompleted ? ' dz__files-inside--reorder-completed' : '';
        return `<div class="dz__files-inside dz__files-inside--${listAppearance}${reorderClass}"></div>`;
    }

    /**
     * Renderer-side reorder hook. Called from `DropzoneEngine.scheduleReorder`'s
     * timer when a file's reorder window elapses. Flips the inline row's
     * `data-reorder-bucket`, re-sorts the popover tbody if open, and
     * re-renders the cap-bounded list so any newly-eligible row drops out
     * of the visible window (and the next hidden file slides up).
     */
    protected override reconcileRowOrder(id: string, becomingComplete: boolean): void {
        // Inline-list row: flip `data-reorder-bucket` so the CSS
        // `order: 1` rule kicks in (or releases). Doubles as the
        // visual state used by getOrderedFiles via isReorderEligible
        // (which checks timer presence, now cleared).
        const targetEl = this.config.isFilesInside ? this.filesInsideEl : this.fileListEl;
        const row = targetEl?.querySelector(`[data-file-id="${id}"]`) as HTMLElement | null;
        if (row) {
            if (becomingComplete) row.dataset.reorderBucket = 'complete';
            else delete row.dataset.reorderBucket;
        }

        // Popover row: re-sort table via real DOM move (flex order
        // doesn't work on <tr>).
        if (this.popover) this.reorderPopoverRows();

        // Inline list with max-visible-file-count cap: the completed row
        // needs to drop out of the visible window and the next
        // hidden file slides up. Same condition as the in-line
        // boundary-cross trigger in patchFileRow.
        if ((this.config.maxVisibleFileCount ?? 0) > 0 && !this.showAllList) {
            this.renderFileList();
        }
    }

    /**
     * Empty strip below the inline list. Populated by `updateOverallProgress`
     * whenever any file is uploading / complete / error, and emptied (which
     * collapses it via `:empty`) when there's no upload activity to report.
     */
    private renderOverallProgressArea(): string {
        return `<div class="dz__overall-progress"></div>`;
    }

    /**
     * Parse an HTML string into a single root element. Uses <template> so
     * almost any tag (including <tr>) can be parsed without a wrapping
     * context.
     */
    private htmlToElement(html: string): HTMLElement | null {
        const trimmed = html.trim();
        // Table-content fragments (`<tr>`, `<td>`, `<tbody>`, etc.) can't
        // be parsed via a bare <template> in every browser — the HTML
        // parser's "in body" insertion mode handles them inconsistently
        // when they have no enclosing <table>. Parse them with explicit
        // context so the wrapper-callback table demo's per-tick row swap
        // (patchFileRow) actually finds the new <tr>.
        const lower = trimmed.toLowerCase();
        if (lower.startsWith('<tr')) {
            const tbody = document.createElement('tbody');
            tbody.innerHTML = trimmed;
            return tbody.firstElementChild as HTMLElement | null;
        }
        if (lower.startsWith('<td') || lower.startsWith('<th')) {
            const tr = document.createElement('tr');
            tr.innerHTML = trimmed;
            return tr.firstElementChild as HTMLElement | null;
        }
        if (lower.startsWith('<tbody') || lower.startsWith('<thead') || lower.startsWith('<tfoot')) {
            const table = document.createElement('table');
            table.innerHTML = trimmed;
            return table.firstElementChild as HTMLElement | null;
        }
        const template = document.createElement('template');
        template.innerHTML = trimmed;
        return template.content.firstElementChild as HTMLElement | null;
    }

    /**
     * Attach the main-list remove + row-action click handlers within a
     * subtree. Element-returning row callbacks (see `fileRowElements`)
     * cause this to be called multiple times against the SAME buttons
     * across re-renders — without the `data-dz-bound-*` marker, each
     * click would fire N handlers (one per render), which for retry
     * actions kicks off parallel uploads.
     */
    private bindListRemoveHandlers(root: ParentNode): void {
        root.querySelectorAll<HTMLElement>('[data-dz-action="remove"]').forEach(btn => {
            if (btn.dataset.dzBoundRemove === '1') return;
            btn.dataset.dzBoundRemove = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                void this.handleUserRemoveClick(btn, e);
            });
        });
        root.querySelectorAll<HTMLElement>('[data-dz-action="row-action"]').forEach(btn => {
            if (btn.dataset.dzBoundRowAction === '1') return;
            btn.dataset.dzBoundRowAction = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleUserActionClick(btn, e);
            });
        });
        root.querySelectorAll<HTMLElement>('[data-dz-action="cancel"]').forEach(btn => {
            if (btn.dataset.dzBoundCancel === '1') return;
            btn.dataset.dzBoundCancel = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleUserCancelClick(btn, e);
            });
        });
    }

    /**
     * Attach the popover remove-button click handler. Behaves like the main
     * list, additionally refreshing the popover body (so the row visibly
     * disappears) and closing the popover when the last file is removed.
     *
     * Important: `removeFile` alone only updates `this.files` and re-renders
     * the inline list — it doesn't touch the popover. So this handler is
     * the ONE place responsible for keeping the popover's table in sync
     * after a per-row X click.
     */
    private bindPopoverRemoveHandlers(root: ParentNode): void {
        root.querySelectorAll<HTMLElement>('[data-dz-action="remove"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                void this.handleUserRemoveClick(btn, e).then(() => {
                    if (!this.popover) return;
                    if (this.files.length === 0) {
                        this.closePopover();
                    } else {
                        this.updatePopoverContent();
                    }
                });
            });
        });
        // Per-row pause / resume / retry. No need to refresh the popover body
        // here — handleUserActionClick mutates file.status and patchFileRow
        // takes care of the in-place patch (button swap + status pill swap),
        // so the row stays put and the click registered on the button doesn't
        // get torn out from under the user.
        root.querySelectorAll<HTMLElement>('[data-dz-action="row-action"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleUserActionClick(btn, e);
            });
        });
        root.querySelectorAll<HTMLElement>('[data-dz-action="cancel"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleUserCancelClick(btn, e);
            });
        });
    }

    /**
     * Row ✕ click — remove the file, confirmed through
     * `beforeFilesRemoveCallback`. A running upload is cancelled first (its
     * handler gets the signal and up to `cancel-timeout`), then the file is
     * removed. Cancelling without removing is the row's ⊘ Cancel button.
     */
    private async handleUserRemoveClick(btn: HTMLElement, e: Event): Promise<void> {
        const id = btn.dataset.fileId;
        // Guards (disabled / read-only / gone / cancelling) live in activateAction.
        if (id) await this.activateAction({ action: 'remove', fileId: id, source: 'row-toolbar', triggerElement: btn, sourceEvent: e });
    }

    /** Row ⊘ click — `cancel` through core `runAction`; the built-in asks `beforeFilesCancelCallback`. */
    private handleUserCancelClick(btn: HTMLElement, e: Event): void {
        const id = btn.dataset.fileId;
        if (id) void this.activateAction({ action: 'cancel', fileId: id, source: 'row-toolbar', triggerElement: btn, sourceEvent: e });
    }

    /** The file has an upload handler (store-level or per-file, Mode B). */
    private hasUploadHandler(file: FileState): boolean {
        return !!(file.uploadFileCallback || this.config.uploadFileCallback);
    }

    /**
     * Patch a single file row in-place — in the main list (or files-inside
     * container) and in the open popover, if any. Hot path on every upload
     * tick, so we surgically update the bar fill / progress text / status
     * pill instead of rebuilding the row's DOM. Otherwise the X remove
     * button would be destroyed and re-created on every tick and clicks
     * would be swallowed (same problem the overall progress strip had).
     *
     * Custom renderers (renderFileItemCallback) opt out of in-place
     * patching — we can't introspect their DOM shape, so we fall back to
     * replaceWith and let the consumer eat the click-flicker tradeoff.
     */
    private patchFileRow(file: FileState): void {
        const { listAppearance } = resolveDisplayConfig(this.config);
        const hasCustomRenderer = this.isStructuralMode() && !!this.config.renderFileItemCallback;
        const index = this.files.indexOf(file);

        // Element-returning row callback opts in to the event-driven
        // update model — framework dispatches `file-row-update` on the
        // cached element instead of re-rendering. Wrapper callback
        // sacrifices identity (rows go through outerHTML), so this only
        // engages when wrapper is NOT set.
        const cachedRowEl = this.fileRowElements.get(file.id);

        const targetEl = this.config.isFilesInside ? this.filesInsideEl : this.fileListEl;
        if (targetEl) {
            const existing = targetEl.querySelector(`[data-file-id="${file.id}"]`) as HTMLElement | null;
            if (existing) {
                if (cachedRowEl && existing === cachedRowEl) {
                    // Event-driven update: hand control to the consumer
                    // via a CustomEvent on the row itself. Bubbles, not
                    // composed (SPEC §12.5) — it stays inside the shadow
                    // root; consumers listen on the row they returned.
                    dispatch(cachedRowEl, 'file-row-update', this.ctx({ file }));
                } else if (hasCustomRenderer) {
                    const next = this.htmlToElement(this.renderFileItem(file, index, false));
                    if (next) {
                        existing.replaceWith(next);
                        this.bindListRemoveHandlers(next);
                    }
                } else {
                    this.patchInlineRowInPlace(existing, file, listAppearance);
                }

                // The delayed visual reorder (sinkCompletedDelay) is
                // scheduled by the engine's mutateFileState on the
                // complete-boundary crossing; reconcileRowOrder flips
                // the row bucket when it fires.
            }

            // Rolling appearance: the row in the DOM is the "front" file.
            // When any file's status changes, the front candidate may
            // shift (e.g. front uploading → complete, next uploading
            // becomes the new front; or a pending file behind the
            // scenes flips to uploading and overtakes a paused front).
            // Cheap to check: just compare the stored front-id against
            // getFrontFile(). Re-render only when they actually diverge.
            if (listAppearance === 'rolling') {
                const currentFrontEl = targetEl.querySelector('.dz__rolling-current') as HTMLElement | null;
                const desiredFront = this.getFrontFile();
                if (desiredFront && currentFrontEl?.dataset.frontId !== desiredFront.id) {
                    this.renderFileList();
                }
            }
        }

        if (this.popover) {
            const existingRow = this.popover.querySelector(`tr[data-file-id="${file.id}"]`) as HTMLTableRowElement | null;
            if (existingRow) {
                if (hasCustomRenderer) {
                    const next = this.htmlToElement(this.renderPopoverRow(file, this.getOrderedFiles().indexOf(file)));
                    if (next) {
                        existingRow.replaceWith(next);
                        this.bindPopoverRemoveHandlers(next);
                    }
                } else {
                    this.patchPopoverRowInPlace(existingRow, file);
                }
            }
            // Patch the footer in place — the totals don't change per tick,
            // but the embedded overall-progress strip does (and its action
            // buttons must NOT be re-created on every tick or they become
            // unclickable).
            this.refreshPopoverFooter(false);
        }

        // Aggregate progress strip under the inline list also reflects per-file
        // ticks. updateSummary() handles add/remove churn; this is the
        // hot-path entry point for upload progress.
        this.updateOverallProgress();
    }

    /**
     * In-place row patch for the popover. Updates the progress bar fill,
     * progress text, status pill (text + modifier class), uploading-animation
     * class on the row, and the remove button's hidden state. Everything
     * else — icon, filename, size, the remove button itself — stays put so
     * clicks land cleanly.
     */
    private patchPopoverRowInPlace(row: HTMLTableRowElement, file: FileState): void {
        // Track previous status for downstream observers. The reorder
        // move itself isn't triggered from here anymore — it's deferred
        // through scheduleReorder (called by patchFileRow's inline-list
        // branch) so the popover stays synchronised with the inline
        // list's delay window. reorderPopoverRows is invoked from the
        // timer's apply() callback.
        row.dataset.status = file.status;
        row.classList.toggle('dz__popover-row--uploading', file.status === 'uploading');

        patchProgressFill(row, 'dz__popover-progress-fill', file.progress);
        patchProgressText(row, 'dz__popover-progress-text', file, this.label, this.config.locale);
        patchStatusIcon(row, 'dz__popover-status', file, this.label, this.iconOptions());
        patchRowActionButton(
            row.querySelector('.dz__popover-row-action[data-dz-action="row-action"]'),
            file,
            'dz__popover-row-action',
            this.label,
            this.iconOptions()
        );
        patchCancelButton(
            row.querySelector('[data-dz-action="cancel"]'),
            file,
            'dz__popover-row-action',
            this.hasUploadHandler(file),
            !!this.config.isDisabled
        );

        this.reconcileRemoveButtonHiddenState(
            row.querySelector('.dz__popover-remove'),
            file,
            'dz__popover-remove--hidden'
        );
    }

    /**
     * Resync the popover tbody's row order against getOrderedFiles(). Only
     * called when a row crosses the complete-incomplete boundary (and the
     * reorder toggle is on), so this isn't a hot path. Appending an element
     * already in the DOM moves it in place, so a stable single pass over
     * the desired order is sufficient.
     */
    private reorderPopoverRows(): void {
        if (!this.popover) return;
        const tbody = this.popover.querySelector('.dz__popover-table tbody') as HTMLTableSectionElement | null;
        if (!tbody) return;
        for (const f of this.getOrderedFiles()) {
            const tr = tbody.querySelector(`tr[data-file-id="${f.id}"]`) as HTMLTableRowElement | null;
            if (tr) tbody.appendChild(tr);
        }
    }

    /**
     * One-shot icon-slot → `<img>` swap for the badges / detailed inline rows
     * when a file's `previewUrl` lands asynchronously. No-op when the slot is
     * absent (icon part disabled via `item-controls`), already an `<img>`, or
     * the preview hasn't resolved yet. Grid has its own placeholder→img path.
     */
    private swapPreviewIcon(slot: Element | null, file: FileState): void {
        if (!slot || !file.previewUrl || !slot.hasAttribute(RowTemplate.FILE_ICON_ATTR)) return;
        const img = document.createElement('img');
        img.src = file.previewUrl;
        img.alt = '';
        slot.replaceChildren(img);
        slot.removeAttribute(RowTemplate.FILE_ICON_ATTR);   // a thumbnail now — no icon repaint
    }

    /**
     * In-place row patch for inline lists (list / detailed / grid / badges).
     * Most of these modes don't render progress, so the patch is light:
     *   - badges:   status modifier class + icon→img swap on previewUrl
     *   - detailed: icon→img swap on previewUrl (when show-thumbnails)
     *   - grid:     swap the placeholder out for an <img> when previewUrl
     *               arrives (one-shot transition)
     *   - all:      sync the remove button's hidden state
     */
    private patchInlineRowInPlace(row: HTMLElement, file: FileState, appearance: ListAppearance): void {
        // Row-level data-status drives state-coloured progress bars (and any
        // future per-row state styling) via CSS attribute selectors.
        if (row.dataset.status !== file.status) {
            row.dataset.status = file.status;
        }

        if (appearance === 'badges') {
            // Badge wrapper carries the status modifier — recolors the
            // border via CSS. Pending status has no modifier class.
            row.className = file.status !== 'pending'
                ? `dz__badge dz__badge--${file.status}`
                : 'dz__badge';
            patchStatusIcon(row, 'dz__badge-status', file, this.label, this.iconOptions());
            patchRowActionButton(
                row.querySelector('.dz__badge-action[data-dz-action="row-action"]'),
                file,
                'dz__badge-action',
                this.label,
            this.iconOptions()
            );
            // One-shot icon → <img> swap when previewUrl lands (show-thumbnails).
            if (this.shouldShowThumbnails('badges')) {
                this.swapPreviewIcon(row.querySelector('.dz__badge-icon'), file);
            }
        }

        // list / detailed / rolling all use the same `.dz__file-item--*`
        // shape (rolling reuses renderListItem internally), so they share
        // the same patch path: progress fill width, percent text, status
        // pill, action button.
        if (appearance === 'list' || appearance === 'detailed' || appearance === 'rolling') {
            patchProgressFill(row, 'dz__file-item-progress-fill', file.progress);
            patchProgressText(row, 'dz__file-item-progress-text', file, this.label, this.config.locale);
            patchStatusIcon(row, 'dz__file-item-status', file, this.label, this.iconOptions());
            patchRowActionButton(
                row.querySelector('.dz__file-item-action[data-dz-action="row-action"]'),
                file,
                'dz__file-item-action',
                this.label,
            this.iconOptions()
            );
            // Detailed is the only file-item shape that honors thumbnails
            // (list / rolling templates are icon-only). Swap on previewUrl.
            if (appearance === 'detailed' && this.shouldShowThumbnails('detailed')) {
                this.swapPreviewIcon(row.querySelector('.dz__file-item-icon'), file);
            }
        }

        if (appearance === 'grid') {
            // Grid tiles get a bottom-edge progress bar and a corner status pill.
            patchProgressFill(row, 'dz__preview-item-progress-fill', file.progress);
            patchStatusIcon(row, 'dz__preview-item-status', file, this.label, this.iconOptions());
            patchRowActionButton(
                row.querySelector('.dz__preview-item-action[data-dz-action="row-action"]'),
                file,
                'dz__preview-item-action',
                this.label,
            this.iconOptions()
            );

            // One-shot placeholder → <img> swap when previewUrl arrives.
            if (file.previewUrl) {
                const placeholder = row.querySelector('.dz__preview-item-placeholder');
                if (placeholder) {
                    const img = document.createElement('img');
                    img.src = file.previewUrl;
                    img.alt = file.name;
                    img.className = 'dz__preview-item-image';
                    placeholder.replaceWith(img);
                    row.classList.add('dz__preview-item--image');
                }
            }
        }

        const actionClass = appearance === 'badges'
            ? 'dz__badge-action'
            : appearance === 'grid'
                ? 'dz__preview-item-action'
                : 'dz__file-item-action';
        patchCancelButton(row.querySelector('[data-dz-action="cancel"]'), file, actionClass, this.hasUploadHandler(file), !!this.config.isDisabled);

        const removeSelector = appearance === 'badges'
            ? '.dz__badge-remove'
            : appearance === 'grid'
                ? '.dz__preview-item-remove'
                : '.dz__file-item-remove';
        const hiddenClass = removeSelector.slice(1) + '--hidden';
        this.reconcileRemoveButtonHiddenState(
            row.querySelector(removeSelector),
            file,
            hiddenClass
        );
    }

    /** Toggle the `--hidden` modifier on a per-row remove button plus the
     *  matching aria/tabindex attrs. Shared across all the patcher
     *  variants so the rules for hiding stay in one place. */
    private reconcileRemoveButtonHiddenState(
        btn: Element | null,
        file: FileState,
        hiddenClass: string
    ): void {
        if (!btn) return;
        // Disabled while a cancel waits for the upload handler to settle.
        (btn as HTMLButtonElement).disabled = file.status === 'cancelling' || !!this.config.isDisabled;
        const hidden = !this.isFileUserRemovable(file);
        btn.classList.toggle(hiddenClass, hidden);
        if (hidden) {
            btn.setAttribute('tabindex', '-1');
            btn.setAttribute('aria-hidden', 'true');
        } else {
            btn.removeAttribute('tabindex');
            btn.removeAttribute('aria-hidden');
        }
    }

    protected override renderFileList(): void {
        // Determine target element (filesInsideEl or fileListEl)
        const targetEl = this.config.isFilesInside ? this.filesInsideEl : this.fileListEl;
        if (!targetEl) return;

        // A value the row callback receives changed (labels, locale, read-only,
        // disabled): re-run it for every row — an element row it returns again
        // keeps its identity (no replace), a new one takes its place.
        if (this.rowRenderContextVersion !== this.renderContextVersion) {
            this.fileRowElements.clear();
            this.rowRenderContextVersion = this.renderContextVersion;
        }

        if (this.files.length === 0) {
            this.fileRowElements.clear();
            // labels.noData '' = deliberately empty: render nothing.
            const noData = this.config.isFilesInside ? '' : this.label('messages.noData');
            // Through renderSlot (a default) — every write to the list goes
            // through it, so a later same-string wrapper result isn't skipped.
            renderSlot(targetEl, null, {
                renderDefault: (el) => { el.innerHTML = noData ? `<div class="dz__empty">${escapeHtml(noData)}</div>` : ''; },
            });
            return;
        }

        const { listAppearance } = resolveDisplayConfig(this.config);

        // Rolling appearance is a single-row "front file" view + a queue
        // button that opens the popover. Bypasses the visible-files
        // slice / show-more toggle entirely — only one row is ever in
        // the DOM at a time.
        if (listAppearance === 'rolling') {
            this.renderRollingList(targetEl);
            return;
        }

        const visible = this.getVisibleFiles();
        const structural = this.isStructuralMode();
        const wrapperCb = structural ? this.config.renderListWrapperCallback : null;
        const toggle = this.renderToggleButton(listAppearance);

        // Build the row nodes — strings for the default path, HTMLElements
        // when the consumer's renderFileItemCallback returns one. Element
        // identity is preserved across re-renders via fileRowElements so
        // listeners survive and `file-row-update` events stay meaningful.
        type RowNode = { file: FileState; node: string | HTMLElement };
        const rows: RowNode[] = visible.map((file, index) => {
            const cached = this.fileRowElements.get(file.id);
            if (cached) return { file, node: cached };
            const rendered = this.renderFileItemForList(file, index);
            if (rendered instanceof HTMLElement) {
                this.fileRowElements.set(file.id, rendered);
            }
            return { file, node: rendered };
        });

        // Prune cached elements for files no longer visible (removed, or
        // filtered out by show-more cap). They're gone from the DOM
        // anyway after the upcoming replaceChildren / innerHTML.
        const visibleIds = new Set(visible.map(f => f.id));
        for (const id of this.fileRowElements.keys()) {
            if (!visibleIds.has(id)) this.fileRowElements.delete(id);
        }

        const hasElementRow = rows.some(r => r.node instanceof HTMLElement);

        // The rows themselves — strings in one innerHTML, or (an element row
        // in play) node by node so element rows keep their identity.
        const renderRows = (el: HTMLElement): void => {
            if (!hasElementRow) {
                el.innerHTML = rows.map(r => r.node as string).join('') + toggle;
                return;
            }
            el.replaceChildren();
            for (const r of rows) {
                if (typeof r.node === 'string') el.insertAdjacentHTML('beforeend', r.node);
                else el.appendChild(r.node);
            }
            if (toggle) el.insertAdjacentHTML('beforeend', toggle);
        };

        // `renderListWrapperCallback` through core `renderSlot`: string =
        // HTML, Node = mounted, null / undefined = the plain rows, false =
        // the list hidden. Element identity of the rows is sacrificed in the
        // wrapper (`rowsHtml` is a string) — documented.
        const kind = renderSlot(targetEl, wrapperCb
            ? () => wrapperCb(this.renderCtx({ rowsHtml: rows.map(r => typeof r.node === 'string' ? r.node : r.node.outerHTML).join(''), files: visible }))
            : null, { renderDefault: renderRows });
        if (kind === 'custom') {
            // The show-more toggle sits after the wrapper (an unchanged
            // wrapper string isn't rewritten — drop the old toggle first).
            targetEl.querySelectorAll(':scope > [data-dz-action="toggle-visible"]').forEach(b => b.remove());
            if (toggle) targetEl.insertAdjacentHTML('beforeend', toggle);
        }

        this.bindListRemoveHandlers(targetEl);
        this.bindToggleHandler(targetEl);

        uiLogger.debug('File list rendered', {
            count: this.files.length,
            visible: visible.length,
            filesInside: this.config.isFilesInside
        });
    }

    /**
     * Like `renderFileItem(file, i, false)` but preserves an
     * HTMLElement return from `renderFileItemCallback`. The popover and
     * the rolling path keep using `renderFileItem` (string-only) because
     * those layouts don't benefit from element identity — they re-render
     * the front row / table-row anyway.
     */
    private renderFileItemForList(file: FileState, index: number): string | HTMLElement {
        const { listAppearance } = resolveDisplayConfig(this.config);
        const cb = this.isStructuralMode() ? this.config.renderFileItemCallback : null;
        if (cb) {
            const displayMode = this.config.displayMode ?? this.deriveLegacyDisplayMode(listAppearance);
            const result = cb(this.renderCtx({ file, fileIndex: index, displayMode, isInPopover: false }));
            // An element row is mounted as itself (identity → `file-row-update`).
            if (result instanceof HTMLElement) return result;
            // Everything else reads like core `renderSlotHtml`: string = HTML,
            // null / undefined = the built-in row, false = no row.
            return renderSlotHtml(result as string | null | undefined | false, () => this.renderDefaultListRow(file, listAppearance)).html;
        }
        return this.renderDefaultListRow(file, listAppearance);
    }

    /** The built-in row for the inline list (the string path). */
    private renderDefaultListRow(file: FileState, listAppearance: ListAppearance): string {
        switch (listAppearance) {
            case 'grid':     return this.renderGridItem(file);
            case 'detailed': return this.renderDetailedItem(file);
            case 'badges':   return this.renderBadgeItem(file);
            case 'popover':  return this.renderCompactItem(file);
            case 'none':     return '';
            case 'list':
            default:         return this.renderListItem(file);
        }
    }

    /**
     * Pick the file currently occupying the "front" slot in the rolling
     * appearance. Priority: first uploading → first pending → first
     * paused/error/cancelled (needs attention) → last completed (so the
     * user sees the result for a beat before the slot empties). Returns
     * null only when `this.files` is empty.
     */
    private getFrontFile(): FileState | null {
        if (this.files.length === 0) return null;
        // Active first — what's literally in flight RIGHT NOW.
        const uploading = this.files.find(f => f.status === 'uploading' || f.status === 'cancelling');
        if (uploading) return uploading;
        // Queued next — what the worker pool will pick up.
        const pending = this.files.find(f => f.status === 'pending');
        if (pending) return pending;
        // Stalled — needs the user's attention before anything else can
        // happen.
        const needsAction = this.files.find(f =>
            f.status === 'paused' || f.status === 'error' || f.status === 'cancelled'
        );
        if (needsAction) return needsAction;
        // Everything finished — show the most recent completion so the
        // slot doesn't suddenly go empty at 100%.
        for (let i = this.files.length - 1; i >= 0; i--) {
            if (this.files[i].status === 'complete') return this.files[i];
        }
        return this.files[0];
    }

    /**
     * Render the rolling appearance — a stable container that acts as the
     * popover anchor. Inside, the "current" front-file row overlaps with
     * any outgoing one in the same grid cell so the rotation keyframes
     * (slide-in / horizontal / vertical) can play simultaneously without
     * shifting the container. The queue button floats in the container's
     * top-right corner as a count badge.
     *
     * Same call serves both first render and front-changed re-render —
     * previousCurrent is detected from the DOM. When the front file is
     * unchanged we leave the inner row alone (patchInlineRowInPlace
     * handles per-tick progress / status churn elsewhere) and just refresh
     * the queue count.
     */
    private renderRollingList(targetEl: HTMLElement): void {
        // The shared rolling renderer (status-surface.ts) — the same one the
        // `<web-dropzone-list>` satellite uses; callbacks through core `renderSlot`.
        const structural = this.isStructuralMode();
        renderRollingSurface(targetEl, {
            args: buildStatusSurfaceArgs(this.files, this.controller, this.contextElement, this.renderContextBase),
            front: this.getFrontFile(),
            rotation: (this.config.rollingRotation ?? DEFAULT_CONFIG.rollingRotation) as RollingRotation,
            bodyCallback: structural ? this.config.renderRollingBodyCallback : null,
            fileInfoCallback: structural ? this.config.renderRollingFileInfoCallback : null,
            progressCallback: structural ? this.config.renderRollingProgressCallback : null,
            renderRow: (file) => this.renderListItem(file),
            label: this.label,
            locale: this.config.locale,
            isDisabled: !!this.config.isDisabled,
            updateQueueButton: (w, count, show) => this.updateRollingQueueButton(w, count, show),
            onRowMounted: (row) => this.bindListRemoveHandlers(row),
        });
    }

    /**
     * Ensure the rolling queue badge exists inside `targetEl` and reflects
     * the current file count. Created once and reused across re-renders so
     * its click handler isn't repeatedly rebound (and so the badge doesn't
     * flicker during a front-file swap).
     */
    private updateRollingQueueButton(targetEl: HTMLElement, queueCount: number, showQueueBtn: boolean): void {
        let queueBtn = targetEl.querySelector('.dz__rolling-queue') as HTMLButtonElement | null;
        if (!queueBtn) {
            queueBtn = document.createElement('button');
            queueBtn.type = 'button';
            queueBtn.className = 'dz__rolling-queue';
            queueBtn.dataset.dzAction = 'open-queue';
            queueBtn.innerHTML = '<span class="dz__rolling-queue-count"></span>';
            queueBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.togglePopover();
            });
            targetEl.appendChild(queueBtn);
        }
        const countEl = queueBtn.querySelector('.dz__rolling-queue-count');
        if (countEl) countEl.textContent = String(queueCount);
        queueBtn.classList.toggle('dz__rolling-queue--hidden', !showQueueBtn);
        queueBtn.disabled = !!this.config.isDisabled;
        queueBtn.setAttribute('aria-label', this.label('ariaLabels.showQueue', { ctx: { count: queueCount } }));
        queueBtn.setAttribute('title', this.label('tooltips.showQueue', { ctx: { count: queueCount } }));
    }

    /**
     * Slice `files` to the visible window. When `maxVisibleFileCount` is 0/unset,
     * or `showAllList` is true, the full selection is returned. Otherwise only
     * the first `maxVisibleFileCount` files are rendered and the rest are hidden
     * behind the "Show N more" toggle.
     */
    private getVisibleFiles(): FileState[] {
        const ordered = this.getOrderedFiles();
        const cap = this.config.maxVisibleFileCount || 0;
        if (cap <= 0 || this.showAllList) return ordered;
        return ordered.slice(0, cap);
    }

    /**
     * Render the trailing "Show N more" / "Show less" toggle. The visual
     * differs by list appearance:
     *   - badges       — compact pill matching the badge frame ("+5" / "−")
     *   - everything else — full-width text button under the list
     * Returns "" when no toggle is needed (no cap, or selection fits).
     */
    private renderToggleButton(listAppearance: ListAppearance): string {
        const cap = this.config.maxVisibleFileCount || 0;
        if (cap <= 0 || this.files.length <= cap) return '';

        const isBadges = listAppearance === 'badges';
        const dis = this.disabledAttr;

        if (this.showAllList) {
            return isBadges
                ? `<button type="button" class="dz__badge dz__badge--more" data-dz-action="toggle-visible" aria-label="${escapeHtml(this.label('ariaLabels.showLess'))}"${dis}>−</button>`
                : `<button type="button" class="dz__show-more" data-dz-action="toggle-visible"${dis}>${escapeHtml(this.label('buttons.showLess'))}</button>`;
        }

        const hidden = this.files.length - cap;
        return isBadges
            ? `<button type="button" class="dz__badge dz__badge--more" data-dz-action="toggle-visible" aria-label="${escapeHtml(this.label('ariaLabels.showMore', { ctx: { count: hidden } }))}"${dis}>+${hidden}</button>`
            : `<button type="button" class="dz__show-more" data-dz-action="toggle-visible"${dis}>${escapeHtml(this.label('buttons.showMore', { ctx: { count: hidden } }))}</button>`;
    }

    /** Attach the "Show more / Show less" click handler within a subtree.
     *  Only used by the inline list — the popover scrolls internally, so its
     *  body is never sliced. */
    private bindToggleHandler(root: ParentNode): void {
        root.querySelectorAll('[data-dz-action="toggle-visible"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showAllList = !this.showAllList;
                this.renderFileList();
            });
        });
    }

    private renderFileItem(file: FileState, index: number, isInPopover: boolean): string {
        const { listAppearance } = resolveDisplayConfig(this.config);

        // The custom renderer keeps its legacy `displayMode` field for backward
        // compatibility — populated from the shorthand if set, otherwise
        // derived from listAppearance.
        // `renderFileItemCallback` through core `renderSlotHtml` (rows are HTML
        // strings here): string = HTML, Node = its markup, null / undefined =
        // the built-in row, false = no row.
        const cb = this.isStructuralMode() ? this.config.renderFileItemCallback : null;
        if (cb) {
            const displayMode = this.config.displayMode ?? this.deriveLegacyDisplayMode(listAppearance);
            return renderSlotHtml(() => cb(this.renderCtx({ file, fileIndex: index, displayMode, isInPopover })),
                () => this.renderDefaultFileItem(file, listAppearance, isInPopover)).html;
        }
        return this.renderDefaultFileItem(file, listAppearance, isInPopover);
    }

    /** Every popover row, in the popover's order. */
    private renderPopoverRows(): string {
        return this.getOrderedFiles().map((f, i) => this.renderPopoverRow(f, i)).join('');
    }

    /**
     * One popover row: `renderFileItemCallback` with `isInPopover: true`
     * (the built-in compact `<tr>` without one, or on `null` / `undefined`;
     * `false` = no row). The popover body is a `<tbody>`, so custom markup
     * that isn't a `<tr>` is wrapped in a full-width cell of a
     * `<tr class="dz__popover-row dz__popover-row--custom" data-file-id>` —
     * otherwise the HTML parser would hoist it out of the table. A Node
     * result is serialized (markup only), like every string-path row.
     */
    private renderPopoverRow(file: FileState, index: number): string {
        const html = this.renderFileItem(file, index, true);
        const trimmed = html.trim();
        if (!trimmed || /^<tr[\s>]/i.test(trimmed)) return html;
        return `<tr class="dz__popover-row dz__popover-row--custom" data-file-id="${file.id}"><td class="dz__popover-cell dz__popover-cell--custom" colspan="${POPOVER_COLUMN_COUNT}">${html}</td></tr>`;
    }

    /** The built-in row (string path): the popover's table row, else the list appearance's row. */
    private renderDefaultFileItem(file: FileState, listAppearance: ListAppearance, isInPopover: boolean): string {
        // The popover always uses the compact (table-row) item shape regardless
        // of what the inline list looks like — that's its dedicated layout.
        if (isInPopover) return this.renderCompactItem(file);

        switch (listAppearance) {
            case 'grid':     return this.renderGridItem(file);
            case 'detailed': return this.renderDetailedItem(file);
            case 'badges':   return this.renderBadgeItem(file);
            case 'popover':  return this.renderCompactItem(file);
            case 'none':     return '';
            case 'list':
            default:         return this.renderListItem(file);
        }
    }

    /**
     * Resolve the "use thumbnails" flag with per-mode auto-default. The grid
     * appearance kept image previews even before the attribute existed, so
     * leaving show-thumbnails unset there still produces thumbnails. Every
     * other appearance defaults to icons so adding the attribute to the family
     * doesn't quietly change the look of existing badge / detailed lists.
     */
    private shouldShowThumbnails(listAppearance: ListAppearance): boolean {
        if (this.config.isThumbnailsShown !== undefined) {
            return this.config.isThumbnailsShown;
        }
        return listAppearance === 'grid';
    }

    /** Reverse-map listAppearance → DisplayMode for backward-compatible callbacks. */
    private deriveLegacyDisplayMode(listAppearance: ListAppearance): DisplayMode {
        switch (listAppearance) {
            case 'detailed': return 'detailed';
            case 'grid':     return 'grid';
            case 'popover':  return 'compact';
            default:         return 'list';
        }
    }

    /**
     * Whether the remove button should be rendered as interactive for this
     * file. Returns `false` when the file finished uploading AND the caller
     * opted out of allowing user-driven deletion of completed files; in that
     * case the renderers emit the button anyway (so column / cell widths
     * stay reserved) but stamp a `--hidden` modifier that drops it from the
     * tab order and hides it via `visibility: hidden`.
     */
    private isFileUserRemovable(file: FileState): boolean {
        if (this.config.isReadonly) return false;
        if (file.status !== 'complete') return true;
        return this.config.isUploadedFileRemovalAllowed !== false;
    }

    /** Row action click (see `actionForStatus`) — uploading→pauseFile,
     *  paused→resumeFile, error / cancelled→retryFile. Other statuses are
     *  no-ops (the button is rendered inert via `--hidden`). */
    private handleUserActionClick(btn: HTMLElement, e: Event): void {
        const id = btn.dataset.fileId;
        const file = id ? this.files.find(f => f.id === id) : undefined;
        const action = file ? actionForStatus(file.status) : null;
        if (id && action) void this.activateAction({ action, fileId: id, source: 'row-toolbar', triggerElement: btn, sourceEvent: e });
    }

    /**
     * Who draws an icon input (core `renderIcon`, SPEC §12.33): the host element
     * (its tag / logger in the hooks' ctx) + this store's `renderIconCallback`
     * (passed explicitly so a standalone engine without an element has it too).
     */
    private iconOptions(): DzIconOptions {
        return { host: this.config.hostElement ?? null, renderIconCallback: this.config.renderIconCallback, icons: this.config.icons };
    }

    /**
     * Repaint every icon this store drew through core `renderIcon` in place —
     * the page-wide `window.components.renderIconCallback` / `window.components.icons`
     * or the element's `icons` changed (the element's `iconsChanged()`, C-CA-40 /
     * C-CA-42). Only the icon slots are replaced (prompt icon, row Cancel / Remove /
     * Pause / Resume / Retry buttons, status glyphs, the summary icon and file-type
     * icons in the list and the open popover), so files, scroll, focus and the open
     * popover are kept. The
     * drag overlay is built per drag, so its next build reads the new hook.
     * Bound satellites repaint themselves (their own `iconsChanged()`).
     */
    /** The popover close button's icon: `close` through core renderIcon (hidden from AT — the button is named). */
    private sheetCloseIcon(): string {
        return renderIcon('close', { ...this.iconOptions(), prefix: 'km-sheet' }).replace(/^<(\w+)/, '<$1 aria-hidden="true"');
    }

    repaintIcons(): void {
        const opts = this.iconOptions();
        const popoverClose = this.popover?.querySelector<HTMLElement>('.dz__popover-close');
        if (popoverClose) popoverClose.innerHTML = this.sheetCloseIcon();
        const roots = new Set<ParentNode>([this.element]);
        if (this.popover) roots.add(this.popover);
        for (const root of roots) {
            root.querySelectorAll<HTMLElement>('[data-dz-icon]').forEach((slot) => {
                slot.innerHTML = RowTemplate.renderDzIcon(this.config.icon || DEFAULT_CONFIG.icon, opts);
            });
            const findFile = (id: string) => this.files.find((f) => f.id === id);
            RowTemplate.repaintRowIcons(root, findFile, this.config.cancelIcon, this.config.removeIcon, opts);
            RowTemplate.repaintFileIcons(root, findFile, { iconOverrides: this.config, iconContext: this.renderContextBase, iconOptions: opts });
            RowTemplate.repaintNamedIcons(root, findFile, opts);
        }
    }

    /**
     * Pack per-row knobs for the shared template module. The shared module
     * has no view of the store's config — `isReorderEligible` /
     * `isFileUserRemovable` / `shouldShowThumbnails` live here because they
     * read config-driven state (reorder mode, post-upload deletion flag,
     * thumbnail policy per appearance). We compute the booleans here and
     * hand them to the template as plain data.
     */
    private rowOpts(file: FileState, appearance: ListAppearance): RowTemplateOptions {
        return {
            reorderEligible: this.isReorderEligible(file),
            removable: this.isFileUserRemovable(file),
            useThumbnail: this.shouldShowThumbnails(appearance),
            // `itemControls` allowlist → a Set the row templates filter on.
            // Undefined (absent) keeps the default "render every part" path.
            parts: this.config.itemControls ? new Set(this.config.itemControls) : undefined,
            // Consumer icon overrides (fileIcons map + getFileIconCallback). The
            // config satisfies FileIconOverrides structurally, so pass it whole;
            // the context base gives the per-row ctx its controller / element.
            iconOverrides: this.config,
            iconContext: this.renderContextBase,
            label: this.label,
            locale: this.config.locale,
            hasUploadHandler: this.hasUploadHandler(file),
            cancelIcon: this.config.cancelIcon,
            removeIcon: this.config.removeIcon,
            iconOptions: this.iconOptions(),
            isDisabled: !!this.config.isDisabled
        };
    }

    private renderListItem(file: FileState): string {
        return RowTemplate.renderListItem(file, this.rowOpts(file, 'list'));
    }

    private renderDetailedItem(file: FileState): string {
        return RowTemplate.renderDetailedItem(file, this.rowOpts(file, 'detailed'));
    }

    private renderGridItem(file: FileState): string {
        return RowTemplate.renderGridItem(file, this.rowOpts(file, 'grid'));
    }

    private renderBadgeItem(file: FileState): string {
        return RowTemplate.renderBadgeItem(file, this.rowOpts(file, 'badges'));
    }

    private renderCompactItem(file: FileState): string {
        const useThumbnail = this.shouldShowThumbnails('popover');
        const inner = RowTemplate.renderPlaceholderInner(file, useThumbnail, this.rowOpts(file, 'popover'));
        const statusClass = `dz__popover-status--${file.status}`;
        const isUploading = file.status === 'uploading';
        const removable = this.isFileUserRemovable(file);

        // X button is ALWAYS rendered — column width stays stable as files
        // transition pending → uploading → complete and the button doesn't
        // pop in/out. When isUploadedFileRemovalAllowed=false and the file has
        // finished uploading, removeButtonAttrs() stamps a `--hidden`
        // modifier (visibility: hidden + tabindex=-1) so the slot stays
        // reserved but the user can't click it; removeFile(id) still works
        // programmatically.
        return `
            <tr class="dz__popover-row ${isUploading ? 'dz__popover-row--uploading' : ''}" data-file-id="${file.id}"${isUploading ? ' aria-busy="true"' : ''}>
                <td class="dz__popover-cell dz__popover-cell--icon"><span class="dz__popover-placeholder"${RowTemplate.fileIconSlotAttr(file, useThumbnail)}>${inner}</span></td>
                <td class="dz__popover-cell dz__popover-cell--name">${escapeHtml(file.name)}</td>
                <td class="dz__popover-cell dz__popover-cell--size">${formatFileSize(file.size, this.config.locale)}</td>
                <td class="dz__popover-cell dz__popover-cell--progress">
                    <div class="dz__popover-progress-bar">
                        <div class="dz__popover-progress-fill" style="width: ${file.progress}%"></div>
                    </div>
                    <span class="dz__popover-progress-text">${escapeHtml(RowTemplate.progressLabel(file, this.label, this.config.locale))}</span>
                </td>
                <td class="dz__popover-cell dz__popover-cell--action">
                    ${RowTemplate.renderRowActionButton(file, 'dz__popover-row-action', this.label, !!this.config.isDisabled, this.iconOptions())}
                    ${RowTemplate.renderCancelButton(file, 'dz__popover-row-action', this.rowOpts(file, 'popover'))}
                </td>
                <td class="dz__popover-cell dz__popover-cell--status">
                    ${RowTemplate.renderStatusPill(file, 'dz__popover-status', this.label, this.iconOptions())}
                </td>
                <td class="dz__popover-cell dz__popover-cell--actions">
                    ${RowTemplate.renderRemoveButton(file, 'dz__popover-remove', removable, this.config.removeIcon, this.label, !!this.config.isDisabled, this.iconOptions())}
                </td>
            </tr>
        `;
    }

    /**
     * Render the icon shown in the popover-summary line. Paperclip when the
     * selection hasn't seen any upload activity yet (still purely pending),
     * otherwise the aggregate status icon — same Lucide glyph + colour rules
     * as the per-row status pill, so the summary reads as "uploading /
     * paused / errored / done" at a glance even when the popover is closed.
     */
    private renderSummaryIcon(): string {
        const overall = this.getOverallProgress();
        if (!overall.hasActivity) {
            return `<span class="dz__summary-icon" data-status="pending" ${RowTemplate.ICON_NAME_ATTR}="summary">${RowTemplate.renderDzIcon('summary', this.iconOptions())}</span>`;
        }
        const s = overall.aggregateStatus;
        const aria = escapeHtml(this.label('ariaLabels.status', { ctx: { status: s, statusName: statusLabel(this.label, s) } }));
        const busy = s === 'uploading' ? ' aria-busy="true"' : '';
        return `<span class="dz__summary-icon dz__summary-icon--${s}" data-status="${s}" aria-label="${aria}"${busy}${RowTemplate.statusIconNameAttr(s)}>${RowTemplate.statusGlyph(s, this.iconOptions())}</span>`;
    }

    /**
     * Per-tick patch for the summary-line icon. Called from
     * updateOverallProgress so the icon swaps from paperclip → spinner →
     * check / error / pause without rebuilding the summary line (which
     * would tear down its click handler).
     */
    private patchSummaryIcon(): void {
        if (!this.summaryEl) return;
        const iconEl = this.summaryEl.querySelector('.dz__summary-icon') as HTMLElement | null;
        if (!iconEl) return;
        const overall = this.getOverallProgress();
        const newStatus = overall.hasActivity ? overall.aggregateStatus : 'pending';
        if (iconEl.dataset.status === newStatus) return;
        iconEl.outerHTML = this.renderSummaryIcon();
    }

    private updateSummary(): void {
        // The button and minimal selectors each carry a top-right count badge
        // — neither is tied to the popover-summary surface, so refresh both
        // here on every files change regardless of whether a summary line is
        // rendered.
        this.updateSelectorBadge();

        // The aggregate progress strip lives outside the file list and the
        // popover, so it has to be refreshed here too — both for the initial
        // empty-state render and so removing the last in-flight file collapses
        // the strip.
        this.updateOverallProgress();

        if (!this.summaryEl) return;

        if (this.files.length === 0) {
            renderSlot(this.summaryEl, '');
            return;
        }

        // `renderSummaryCallback` through core `renderSlot`: string = HTML
        // (skipped when unchanged), Node = mounted, null / undefined = the
        // built-in summary line, false = the summary hidden.
        const cb = this.isStructuralMode() ? this.config.renderSummaryCallback : null;
        const anchorBefore = this.isPopoverOpen ? this.getPopoverAnchor() : null;
        renderSlot(this.summaryEl, cb ? () => cb(this.renderCtx({ files: this.getFiles() })) : null, {
            renderDefault: (el) => this.renderDefaultSummaryInto(el),
        });
        // The summary line is the open popover's reference: a re-rendered line
        // (a changed custom summary) would read as "reference removed" and
        // close the popover on its next placement — follow the new line.
        if (this.isPopoverOpen && this.getPopoverAnchor() !== anchorBefore) {
            if (this.getPopoverAnchor()) this.popoverHandle?.reanchor();
            else this.closePopover();
        }

        // Add click handler for popover (once per line element — an unchanged
        // custom summary keeps its elements).
        const summaryLine = this.summaryEl.querySelector<HTMLElement>('.dz__summary-line');
        if (summaryLine && !summaryLine.dataset.dzBoundSummary) {
            summaryLine.dataset.dzBoundSummary = '1';
            summaryLine.addEventListener('click', () => {
                if (!this.config.isDisabled) this.togglePopover();
            });
            summaryLine.addEventListener('keydown', (e) => {
                if (this.config.isDisabled) return;
                if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') {
                    e.preventDefault();
                    this.togglePopover();
                }
            });
        }
    }

    /** The built-in summary line (status icon + "N files (size)", opens the popover), built by renderDefaultSummaryInto. */
    private builtInSummaryLine: HTMLElement | null = null;

    /**
     * The built-in summary line: built once, then patched in place (text, icon,
     * disabled state). The line is the popover's anchor and may hold focus — a
     * rebuilt element would detach the open popover's reference (core closes
     * the popover as 'reference-removed') and drop the focus.
     */
    private renderDefaultSummaryInto(el: HTMLElement): void {
        const totalSize = this.files.reduce((sum, f) => sum + f.size, 0);
        const text = this.label('labels.summary', { ctx: { count: this.files.length, size: formatFileSize(totalSize, this.config.locale), bytes: totalSize } });
        const line = this.builtInSummaryLine;
        if (line && line.parentNode === el) {
            line.setAttribute('tabindex', this.config.isDisabled ? '-1' : '0');
            if (this.config.isDisabled) line.setAttribute('aria-disabled', 'true');
            else line.removeAttribute('aria-disabled');
            line.setAttribute('aria-label', this.label('ariaLabels.viewFiles'));
            const iconEl = line.querySelector('.dz__summary-icon');
            if (iconEl) iconEl.outerHTML = this.renderSummaryIcon();
            const textEl = line.querySelector('.dz__summary-text');
            if (textEl) textEl.textContent = text;
            return;
        }
        el.innerHTML = `
            <div class="dz__summary-line" ${this.config.isDisabled ? 'tabindex="-1" aria-disabled="true"' : 'tabindex="0"'} role="button" aria-label="${escapeHtml(this.label('ariaLabels.viewFiles'))}">
                ${this.renderSummaryIcon()}
                <span class="dz__summary-text">${escapeHtml(text)}</span>
            </div>
        `;
        this.builtInSummaryLine = el.querySelector<HTMLElement>('.dz__summary-line');
    }

    /**
     * Patch the count badge on the active selector (button or minimal) in
     * place. Each selector renders its badge conditionally inside
     * renderSelector() at component-build time (count = 0 means no badge in
     * the DOM), so the badge has to be created / removed / updated on every
     * files change rather than re-rendering the whole selector (which would
     * trash the hidden <input> and its listeners).
     */
    private updateSelectorBadge(): void {
        if (!this.dropzoneEl) return;

        const count = this.files.length;
        // Same aggregate-state priority as the overall progress strip — so
        // a hidden errored file shows as red on the button badge even when
        // the user can't see the row itself. hasActivity is the gate: a
        // freshly-added selection (all pending, nothing started yet) keeps
        // the badge in its neutral state.
        const { aggregateStatus, hasActivity, completedCount } = this.getOverallProgress();
        // "X/Y" makes sense while uploads are mid-flight or stalled (paused
        // / errored); once everything's complete the X==Y readout is
        // redundant, so collapse back to a single count.
        const showProgress = hasActivity && aggregateStatus !== 'complete';
        const text = showProgress ? `${completedCount}/${count}` : String(count);

        for (const [hostClass, badgeClass] of [
            ['dz__minimal', 'dz__minimal-badge'],
            ['dz__button',  'dz__button-badge']
        ] as const) {
            const host = this.dropzoneEl.querySelector(`.${hostClass}`);
            if (!host) continue;

            let badge = host.querySelector(`.${badgeClass}`) as HTMLElement | null;

            if (count > 0) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = badgeClass;
                    host.appendChild(badge);
                }
                badge.textContent = text;
                // data-status drives the badge's background colour via CSS
                // attribute selectors (see .dz__button-badge[data-status=…]).
                if (hasActivity) badge.dataset.status = aggregateStatus;
                else delete badge.dataset.status;
            } else if (badge) {
                badge.remove();
            }
        }
    }

    // ========================================================================
    // POPOVER (Compact Mode)
    // ========================================================================

    private togglePopover(): void {
        if (this.isPopoverOpen) {
            this.closePopover();
        } else {
            this.openPopover();
        }
    }

    private openPopover(): void {
        if (this.isPopoverOpen) return;

        // The popover needs an anchor element. Prefer the summary line (card +
        // popover combo), but fall back to the selector itself for button /
        // minimal selectors where the selector is the trigger.
        const anchor = this.getPopoverAnchor();
        if (!anchor) return;

        const container = this.config.container || this.element;
        // The phone sheet's close button is core's sheet chrome: its CSS goes into
        // the root the panel lives in (the shadow root, or the document for a
        // light-DOM container). Idempotent per root.
        const containerRoot = container.getRootNode();
        if (containerRoot instanceof Document || containerRoot instanceof ShadowRoot) {
            adoptStyles(containerRoot, SHEET_CHROME_CSS);
            adoptStyles(containerRoot, ICON_CSS);   // a named `remove-icon` in the popover rows
        }

        // Create popover
        this.popover = document.createElement('div');
        this.popover.className = this.config.shouldAutoUpload === false
            ? 'dz__popover dz__popover--manual-upload'
            : 'dz__popover';

        // Kick off the state-restore asynchronously. Reading is cheap when
        // backed by localStorage (synchronous, just await ms), but the
        // callback flavour may go to the network. Apply width/height once
        // resolved — autoUpdate re-positions on the size change.
        // A phone sheet ignores it (reconcilePopoverPresentation).
        void this.stateStore.load().then(state => {
            if (!this.popover || !state) return;
            const size = this.popoverIsSheet ? this.popoverAnchoredSize : this.popover.style;
            if (typeof state.popoverWidth === 'number') size.width = `${state.popoverWidth}px`;
            if (typeof state.popoverHeight === 'number') size.height = `${state.popoverHeight}px`;
        });
        // The header is shared by the anchored panel and the phone sheet (count +
        // actions, themed by --dz-popover-header-*), so it keeps its own markup —
        // core's createSheetHeader() would put the sheet bar on the desktop panel
        // too. Only the close button is core's (.km-sheet-close, phones only): its ✕ is the icon `close`
        // (core km-sheet-close--icon), so `el.icons.close` / page icons replace it.
        this.popover.innerHTML = `
            <div class="dz__popover-sticky-top">
                <div class="dz__popover-header">
                    <span class="dz__popover-count">${escapeHtml(this.getFileCountLabel())}</span>
                    <div class="dz__popover-actions">
                        ${this.isAddBlocked ? '' : `<button type="button" class="dz__popover-action" data-dz-action="add-more"${this.disabledAttr}>${escapeHtml(this.label('buttons.addMore'))}</button>`}
                        ${this.config.isReadonly ? '' : `<button type="button" class="dz__popover-action" data-dz-action="clear"${this.disabledAttr}>${escapeHtml(this.label('buttons.clearAll'))}</button>`}
                        <button type="button" class="dz__popover-close km-sheet-close km-sheet-close--icon" data-dz-action="close" aria-label="${escapeHtml(this.label('ariaLabels.close'))}">${this.sheetCloseIcon()}</button>
                    </div>
                </div>
                <div class="dz__popover-limits">${escapeHtml(this.getLimitsHint())}</div>
            </div>
            <div class="dz__popover-body">
                <table class="dz__popover-table">
                    <tbody>
                        ${this.renderPopoverRows()}
                    </tbody>
                </table>
            </div>
            <div class="dz__popover-footer">${this.getFooterContent()}</div>
        `;

        // Core's createPopover() mounts the panel in the component's own
        // container (shadow DOM, so it keeps the styles) and positions it with
        // anchor() (offset → flip → shift, kept placed by autoUpdate — also on
        // the user's CSS `resize` of the panel). `maxHeight` / `maxWidth` cap
        // it to the space on the resolved side, so the resize handle can't
        // push rows off-screen. The overlay tree closes it on an outside click
        // (decided when the click ends) and on Escape; a press on the anchor
        // (the trigger toggles it) or on the hidden file input isn't outside.
        const placement = (this.config.popoverPlacement || DEFAULT_CONFIG.popoverPlacement) as Placement;
        this.popoverHandle = createPopover({
            reference: () => this.getPopoverAnchor() ?? anchor,
            panel: this.popover,
            container,
            inheritThemeFrom: false, // inside the shadow root: inherits the host's theme
            placement,
            strategy: 'absolute',
            // No `offset`: core's default is the page's field → panel gap `--base-dropdown-offset`.
            shift: 8,
            maxHeight: { padding: 8 },
            maxWidth: { padding: 8 },
            // Only while attached: a detached (moved / removed) dropzone keeps
            // its popover until it is back.
            shouldCloseOnOutsideClick: () => this.isActive,
            shouldCloseOnEscape: () => this.isActive,
            getInsideElements: () => [this.inputEl, this.getPopoverAnchor()],
            onClose: () => this.closePopover(),
        });
        this.isPopoverOpen = true;
        const focused = deepActiveElement();
        this.popoverReturnFocus = focused instanceof HTMLElement ? focused : null;
        // On a phone (core's device classification) the popover is a full-screen
        // sheet (css/sheet.css, like the indicator drawer): opened un-anchored,
        // re-decided when the device / breakpoint changes.
        this.popoverHandle.setAnchored(false);
        this.popoverHandle.open();
        this.stopPopoverPhoneWatch = observePhoneSheet(() => this.reconcilePopoverPresentation());
        this.reconcilePopoverPresentation();

        // Add event handlers
        // The sheet's close button (phones only): the modal session's end() gives focus back.
        this.popover.querySelector('[data-dz-action="close"]')?.addEventListener('click', () => this.closePopover());

        const clearBtn = this.popover.querySelector<HTMLElement>('[data-dz-action="clear"]');
        clearBtn?.addEventListener('click', async (e) => {
            // User-initiated clear runs the confirm gate (if set). Popover
            // stays open until the user resolves so the dialog has surrounding
            // context, then closes.
            await this.activateAction({ action: 'clear', source: 'toolbar', triggerElement: clearBtn, sourceEvent: e });
            this.closePopover();
        });

        const addMoreBtn = this.popover.querySelector<HTMLElement>('[data-dz-action="add-more"]');
        addMoreBtn?.addEventListener('click', (e) => {
            void this.activateAction({
                action: 'add-more', source: 'toolbar', triggerElement: addMoreBtn, sourceEvent: e,
                // Open the native file picker without dismissing the popover: the
                // synthesised click on the hidden input has no press of its own,
                // so the overlay tree never counts it as an outside click.
                runBuiltIn: () => {
                    if (this.satellitePickerEl?.openFileDialog) {
                        this.satellitePickerEl.openFileDialog();
                    } else {
                        this.inputEl?.click();
                    }
                }
            });
        });

        // Fill the (empty) overall-progress container inside the footer.
        // refreshOverallProgress builds the markup and binds the action
        // handlers, so we don't need to call bindOverallProgressHandlers
        // separately here.
        const footerOverall = this.popover.querySelector('.dz__popover-footer .dz__overall-progress') as HTMLElement | null;
        if (footerOverall) this.refreshOverallProgress(footerOverall);

        // Single canonical binder used for every popover X click — initial
        // open, body rebuild, and per-tick patches all converge here so
        // remove behavior stays identical regardless of how the row was
        // rendered.
        this.bindPopoverRemoveHandlers(this.popover);

        // Watch for user-driven resize (CSS `resize: both` handle) and
        // persist the resulting dimensions. ResizeObserver fires on every
        // drag tick; debounce ~250ms so we only write once the user
        // settles. Skipped when persistence is disabled — the observer
        // itself is cheap but the storage round-trip isn't free.
        if (this.config.storageKey) {
            this.stopPopoverSizeWatch = observeElementSize(this.popover, () => this.popoverSizeSave.schedule());
        }

        uiLogger.debug('Popover opened');
    }

    /**
     * Build the popover's file-count label ("Files: 3"). Used in the
     * header in place of a static "Selected Files" title.
     */
    private getFileCountLabel(): string {
        return this.label('labels.fileCount', { ctx: { count: this.files.length } });
    }

    /**
     * Compose a one-liner restating accept / max-size / max-files. Shown under
     * the header in the popover where the card's hint isn't visible. Falls back
     * to the caller-configured `labels.hint` when set; otherwise auto-derived from
     * validation config.
     */
    private getLimitsHint(): string {
        const hint = this.label('labels.hint');
        if (hint) return hint;

        const parts: string[] = [];
        if (this.config.accept) parts.push(this.config.accept);

        const maxFileSize = this.config.maxFileSize ?? 0;
        const minFileSize = this.config.minFileSize ?? 0;
        const maxTotal = this.config.maxTotalSize ?? 0;
        const maxCount = this.config.maxFileCount ?? 0;
        const minCount = this.config.minFileCount ?? 0;

        if (maxFileSize > 0) parts.push(this.label('labels.limitMaxFileSize', { ctx: { size: formatFileSize(maxFileSize, this.config.locale), bytes: maxFileSize } }));
        if (minFileSize > 0) parts.push(this.label('labels.limitMinFileSize', { ctx: { size: formatFileSize(minFileSize, this.config.locale), bytes: minFileSize } }));

        // Total size cap — show "X left" once there are files so the user knows
        // their remaining headroom. FluentUI does the same.
        if (maxTotal > 0) {
            if (this.files.length > 0) {
                const used = this.files.reduce((sum, f) => sum + f.size, 0);
                const left = Math.max(0, maxTotal - used);
                parts.push(this.label('labels.limitMaxTotalSizeLeft', { ctx: { size: formatFileSize(maxTotal, this.config.locale), bytes: maxTotal, left: formatFileSize(left, this.config.locale), leftBytes: left } }));
            } else {
                parts.push(this.label('labels.limitMaxTotalSize', { ctx: { size: formatFileSize(maxTotal, this.config.locale), bytes: maxTotal } }));
            }
        }

        // File-count cap with remaining slots.
        if (maxCount > 0) {
            if (this.files.length > 0) {
                const left = Math.max(0, maxCount - this.files.length);
                parts.push(this.label('labels.limitMaxFileCountLeft', { ctx: { count: maxCount, left } }));
            } else {
                parts.push(this.label('labels.limitMaxFileCount', { ctx: { count: maxCount } }));
            }
        }

        if (minCount > 0) parts.push(this.label('labels.limitMinFileCount', { ctx: { count: minCount } }));

        return parts.join(' · ');
    }

    /**
     * Footer content for the popover — overall totals (count + total size),
     * with an aggregate progress strip above when any upload is in flight or
     * already finished. Returns "" when there are no files (the :empty CSS
     * selector then hides the footer entirely).
     */
    private getFooterContent(): string {
        if (this.files.length === 0) return '';
        const totalBytes = this.files.reduce((sum, f) => sum + f.size, 0);
        // Overall progress strip lives inside a `.dz__overall-progress`
        // container so per-tick refreshes can patch it without touching the
        // surrounding totals row. The container starts empty and is filled by
        // refreshOverallProgress() after this markup is mounted.
        return `
            <div class="dz__overall-progress"></div>
            <div class="dz__popover-footer-totals">
                <span class="dz__popover-footer-count">${escapeHtml(this.getFileCountLabel())}</span>
                <span class="dz__popover-footer-bytes">${escapeHtml(formatFileSize(totalBytes, this.config.locale))}</span>
            </div>
        `;
    }

    /**
     * In-place refresh of the popover footer. The overall progress strip is
     * delegated to refreshOverallProgress (which preserves action buttons
     * across ticks); the totals row is patched span-by-span. `includeTotals`
     * lets the hot path (progress ticks) skip the totals work, since per-file
     * size doesn't change mid-upload.
     */
    private refreshPopoverFooter(includeTotals: boolean): void {
        if (!this.popover) return;
        const footer = this.popover.querySelector('.dz__popover-footer') as HTMLElement | null;
        if (!footer) return;

        // Empty selection collapses the footer entirely (matches the :empty
        // CSS rule that hides the chrome).
        if (this.files.length === 0) {
            footer.innerHTML = '';
            return;
        }

        // Re-install the structure if the footer was previously empty.
        if (!footer.firstElementChild) {
            footer.innerHTML = this.getFooterContent();
        }

        const inner = footer.querySelector('.dz__overall-progress') as HTMLElement | null;
        if (inner) this.refreshOverallProgress(inner);

        if (includeTotals) {
            const countEl = footer.querySelector('.dz__popover-footer-count');
            if (countEl) countEl.textContent = this.getFileCountLabel();
            const bytesEl = footer.querySelector('.dz__popover-footer-bytes');
            if (bytesEl) {
                const totalBytes = this.files.reduce((s, f) => s + f.size, 0);
                bytesEl.textContent = formatFileSize(totalBytes, this.config.locale);
            }
        }
    }

    /**
     * Shared HTML for the aggregate progress strip — bar + a single stats line
     * showing completed/total counts, bytes uploaded vs. total, and percent.
     * Used both inline (under the file list) and inside the popover footer.
     * When any file is in the 'error' state, a "Retry all" button appears
     * between the stats and the percent (mirrors FluentUI's overallFooter).
     */
    private renderOverallProgressMarkup(o: ReturnType<WebDropzone['getOverallProgress']>): string {
        const pct = Math.round(o.percent);
        // Layout is anchored on three flex children: counts (flex: 1, pushes
        // everything else to the right edge), actions group (collapses via
        // :empty when no bulk actions apply), and percent (fixed min-width
        // so 9%/99%/100% all take the same horizontal space — no jitter as
        // the upload progresses). Matches FluentUI's footer-stats layout.
        return `
            <div class="dz__overall-progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                <div class="dz__overall-progress-fill" style="width: ${o.percent}%"></div>
            </div>
            <div class="dz__overall-progress-stats">
                <span class="dz__overall-progress-counts">${this.renderOverallCountsInner(o)}</span>
                <div class="dz__overall-progress-actions">${this.renderOverallActions(o)}</div>
                <span class="dz__overall-progress-percent">${formatPercent(pct, 0, this.config.locale)}</span>
            </div>
        `;
    }

    /**
     * Inner HTML of the counts line — extracted so per-tick patching can
     * refresh just this span without disturbing the surrounding action
     * buttons.
     */
    private renderOverallCountsInner(o: ReturnType<WebDropzone['getOverallProgress']>): string {
        const pausedSegment = o.pausedCount > 0
            ? ` · <span class="dz__overall-progress-paused">${escapeHtml(this.label('messages.progressPaused', { ctx: { count: o.pausedCount } }))}</span>`
            : '';
        const failedSegment = o.failedCount > 0
            ? ` · <span class="dz__overall-progress-failed">${escapeHtml(this.label('messages.progressFailed', { ctx: { count: o.failedCount } }))}</span>`
            : '';
        const counts = this.label('messages.progressCounts', { ctx: {
            completed: o.completedCount,
            total: this.files.length,
            uploadedSize: formatFileSize(o.uploadedBytes, this.config.locale),
            totalSize: formatFileSize(o.totalBytes, this.config.locale),
            count: this.files.length
        } });
        return `${escapeHtml(counts)}${pausedSegment}${failedSegment}`;
    }

    /**
     * Bulk-action buttons rendered between the counts and the percent. Each
     * gates on a state crossing zero (Pause all when something's uploading,
     * Resume all when something's paused, Retry all when something errored).
     * Returns "" when no actions apply.
     */
    private renderOverallActions(o: ReturnType<WebDropzone['getOverallProgress']>): string {
        const pipelineActive = !!this.config.uploadFileCallback;
        const dis = this.disabledAttr;
        const out: string[] = [];
        if (pipelineActive && o.uploadingCount > 0) {
            out.push(`<button type="button" class="dz__overall-progress-action" data-dz-action="pause-all"${dis}>${escapeHtml(this.label('buttons.pauseAll'))}</button>`);
        }
        if (pipelineActive && o.pausedCount > 0) {
            out.push(`<button type="button" class="dz__overall-progress-action" data-dz-action="resume-all"${dis}>${escapeHtml(this.label('buttons.resumeAll'))}</button>`);
        }
        if (pipelineActive && o.uploadingCount + o.pendingCount + o.pausedCount > 0) {
            out.push(`<button type="button" class="dz__overall-progress-action" data-dz-action="cancel-all"${dis}>${escapeHtml(this.label('buttons.cancelAll'))}</button>`);
        }
        if (o.failedCount > 0) {
            out.push(`<button type="button" class="dz__overall-progress-action" data-dz-action="retry-all"${dis}>${escapeHtml(this.label('buttons.retryAll'))}</button>`);
        }
        return out.join('');
    }

    /**
     * Single-character signature of which action buttons are currently
     * showing. Stored on the container's dataset; per-tick refreshes only
     * rebuild the buttons when this signature actually changes. Otherwise
     * the buttons stay put across ticks — without this, every progress
     * update would destroy and re-create them, making them unclickable.
     */
    private overallActionsSignature(o: ReturnType<WebDropzone['getOverallProgress']>): string {
        const pipelineActive = !!this.config.uploadFileCallback;
        const p = pipelineActive && o.uploadingCount > 0 ? '1' : '0';
        const r = pipelineActive && o.pausedCount > 0 ? '1' : '0';
        const c = pipelineActive && o.uploadingCount + o.pendingCount + o.pausedCount > 0 ? '1' : '0';
        const e = o.failedCount > 0 ? '1' : '0';
        return `${p}${r}${c}${e}${this.config.isDisabled ? 'd' : ''}`;
    }

    /**
     * Attach the "Retry all" click handler within a subtree. Used everywhere
     * the overall progress markup is rendered: the inline strip's update path,
     * the initial popover render, and the popover's footer refresh.
     */
    private bindOverallProgressHandlers(root: ParentNode): void {
        root.querySelectorAll<HTMLElement>('[data-dz-action="retry-all"], [data-dz-action="pause-all"], [data-dz-action="resume-all"], [data-dz-action="cancel-all"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = btn.dataset.dzAction as 'retry-all' | 'pause-all' | 'resume-all' | 'cancel-all';
                void this.activateAction({ action, source: 'toolbar', triggerElement: btn, sourceEvent: e });
            });
        });
    }

    /**
     * Refresh the inline aggregate progress strip below the file list. Cleared
     * to empty (which collapses via `:empty`) when there's no activity to
     * report; otherwise renders the shared bar+stats markup.
     */
    private updateOverallProgress(): void {
        // Summary-line icon mirrors the same aggregate state — patched here
        // (not in refreshOverallProgress) so it tracks state changes even on
        // surfaces that don't render the inline progress strip (e.g. when
        // the strip is collapsed via :empty before any activity).
        this.patchSummaryIcon();
        // Same reason for the button/minimal selector badge — it shows
        // "X/Y · aggregateStatus" and needs to refresh every time a file
        // transitions, not just when the file set changes.
        this.updateSelectorBadge();
        if (!this.overallProgressEl) return;
        this.refreshOverallProgress(this.overallProgressEl);
    }

    /**
     * Refresh an overall-progress container in place. Patches the bar fill /
     * counts / percent on every call (cheap, no event handlers to thrash);
     * only rebuilds the inner DOM when the structure is missing or when the
     * action-button set changes. Used by both the inline strip and the
     * popover footer's embedded strip.
     */
    private refreshOverallProgress(container: HTMLElement): void {
        const overall = this.getOverallProgress();
        if (!overall.hasActivity) {
            container.innerHTML = '';
            delete container.dataset.dzButtonsSig;
            delete container.dataset.status;
            return;
        }

        const sig = this.overallActionsSignature(overall);
        const fillEl = container.querySelector('.dz__overall-progress-fill') as HTMLElement | null;
        const barEl = container.querySelector('.dz__overall-progress-bar') as HTMLElement | null;
        const countsEl = container.querySelector('.dz__overall-progress-counts') as HTMLElement | null;
        const percentEl = container.querySelector('.dz__overall-progress-percent') as HTMLElement | null;
        const actionsEl = container.querySelector('.dz__overall-progress-actions') as HTMLElement | null;

        // Aggregate-state attribute drives the bar's fill & track color
        // via CSS selectors. Errors win so a hidden errored badge can't
        // mask itself as "97% green, nothing to see here".
        if (container.dataset.status !== overall.aggregateStatus) {
            container.dataset.status = overall.aggregateStatus;
        }

        // First-time render — install the full structure.
        if (!fillEl || !countsEl || !percentEl || !actionsEl) {
            container.innerHTML = this.renderOverallProgressMarkup(overall);
            this.bindOverallProgressHandlers(container);
            container.dataset.dzButtonsSig = sig;
            return;
        }

        // Always-changing bits — bar fill, counts, percent.
        const pct = Math.round(overall.percent);
        fillEl.style.width = `${overall.percent}%`;
        barEl?.setAttribute('aria-valuenow', String(pct));
        countsEl.innerHTML = this.renderOverallCountsInner(overall);
        percentEl.textContent = formatPercent(pct, 0, this.config.locale);

        // Only rebuild the actions group when the visible button set crosses
        // a threshold (Pause/Resume/Retry appearing or disappearing). The
        // surrounding strip — bar, counts span, percent — stays put, so the
        // percent doesn't slide left/right as buttons come and go.
        if (container.dataset.dzButtonsSig !== sig) {
            actionsEl.innerHTML = this.renderOverallActions(overall);
            this.bindOverallProgressHandlers(actionsEl);
            container.dataset.dzButtonsSig = sig;
        }
    }

    /** Close the popover — from code, the trigger, or the overlay tree
     *  (outside click / Escape: `onClose`). Idempotent. */
    private closePopover(): void {
        if (!this.isPopoverOpen || !this.popover) return;
        this.isPopoverOpen = false;
        this.stopPopoverPhoneWatch?.();
        this.stopPopoverPhoneWatch = null;
        this.popoverSheetSession?.end();
        this.popoverSheetSession = null;
        this.popoverIsSheet = null;
        this.popoverAnchoredSize = { width: '', height: '' };
        this.popoverReturnFocus = null;

        // Tear down the user-resize observer + flush any pending save so
        // a quick close-after-resize doesn't lose the final dimension.
        this.stopPopoverSizeWatch?.();
        this.stopPopoverSizeWatch = null;
        this.popoverSizeSave.flush();

        // Stops positioning, leaves the overlay tree and unmounts the panel
        // (its onClose('api') lands here again — a no-op by now).
        const handle = this.popoverHandle;
        this.popoverHandle = null;
        handle?.destroy();
        this.popover.remove();
        this.popover = null;

        uiLogger.debug('Popover closed');
    }

    /** Read the popover's current size from its computed style and persist
     *  it. Called from the ResizeObserver's debounced tick and from the
     *  flush path in closePopover so a late close doesn't drop the final
     *  dimension. */
    private flushPopoverSize(): void {
        // A phone sheet's size is the viewport's, not the user's choice.
        if (!this.popover || this.isPopoverSheet()) return;
        const rect = this.popover.getBoundingClientRect();
        void this.stateStore.save({
            popoverWidth: Math.round(rect.width),
            popoverHeight: Math.round(rect.height)
        });
    }

    /** Whether the open popover is a phone sheet (core's device classification, css/sheet.css). */
    private isPopoverSheet(): boolean {
        return this.popoverIsSheet ?? isPhoneSheet();
    }

    /**
     * Phone sheet or anchored panel: a sheet is un-anchored (the sheet CSS places
     * it) and puts the panel's inline size (persisted / user-resized) away; back
     * above the line the anchored panel gets it again. Detached (moved) dropzones
     * stay un-anchored until `activate()`.
     */
    private reconcilePopoverPresentation(): void {
        if (!this.popover || !this.popoverHandle) return;
        const isSheet = isPhoneSheet();
        if (isSheet !== this.popoverIsSheet) {
            const style = this.popover.style;
            if (isSheet) {
                this.popoverAnchoredSize = { width: style.width, height: style.height };
                style.width = '';
                style.height = '';
            } else if (this.popoverIsSheet) {
                style.width = this.popoverAnchoredSize.width;
                style.height = this.popoverAnchoredSize.height;
            }
            this.popoverIsSheet = isSheet;
            // The frame is core's full-screen sheet (.km-sheet, SHEET_CHROME_CSS);
            // dz__popover--sheet stays as the hook for the close button.
            this.popover.classList.toggle('km-sheet', isSheet);
            this.popover.classList.toggle('dz__popover--sheet', isSheet);
            // A sheet is MODAL (core modal session, SPEC §12.19): the page behind
            // is inert, Tab stays inside, Escape / the phone Back gesture close it,
            // the page doesn't scroll, the keyboard inset is kept; end() gives
            // focus back. Its trigger is the popover itself: the sheet is the open
            // popover's presentation (a child in the overlay tree), so the modal
            // doesn't dismiss it as one of the page's overlays. Turning back into
            // the anchored panel keeps focus where it is.
            this.popoverSheetSession?.end({ shouldReturnFocus: false });
            this.popoverSheetSession = isSheet
                ? startModalSession(this.popover, {
                    dismissCallback: () => this.closePopover(),
                    trigger: this.popover,
                    returnFocusTo: this.popoverReturnFocus ?? this.getPopoverAnchor(),
                    shouldFitToVisibleViewport: true,
                    logSource: this.config.hostElement ?? undefined,
                })
                : null;
        }
        this.popoverHandle.setAnchored(this.isActive && !isSheet);
    }

    /**
     * Resolve the popover's anchor element. The current rendering surface
     * exposes a `.dz__summary-line` when selectorAppearance='card' (since the
     * summary line is the click trigger), and falls back to the inline
     * selector button (button or minimal modes) where the selector itself is
     * the click trigger.
     */
    private getPopoverAnchor(): HTMLElement | null {
        const summaryLine = this.summaryEl?.querySelector('.dz__summary-line') as HTMLElement | null;
        if (summaryLine) return summaryLine;
        // Rolling appearance: anchor to the container itself (the visible
        // "current file" rectangle) rather than the queue badge inside it.
        // Container is stable across front-file swaps; the badge isn't a
        // good positioning reference because it's a small corner overlay.
        const targetEl = this.config.isFilesInside ? this.filesInsideEl : this.fileListEl;
        if (targetEl?.classList.contains('dz__file-list--rolling') ||
            targetEl?.classList.contains('dz__files-inside--rolling')) {
            return targetEl;
        }
        // Satellite path (rolling or popover summary): the actual anchor
        // element is inside the `<web-dropzone-list>` shadow root and
        // isn't reachable here. Use the satellite host element's bounding
        // rect — it's the same outer rectangle the user sees and Floating
        // UI positions just fine against it.
        const { listAppearance } = resolveDisplayConfig(this.config);
        if ((listAppearance === 'rolling' || listAppearance === 'popover') && this.satelliteListEl) {
            return this.satelliteListEl;
        }
        const btn = this.dropzoneEl?.querySelector('.dz__button, .dz__minimal') as HTMLElement | null;
        return btn ?? this.dropzoneEl;
    }

    private updatePopoverContent(): void {
        if (!this.popover) return;

        // Refresh the file-count label, limits hint, body rows, and totals
        // footer. The limits hint includes dynamic "X left" segments for
        // max-total-size / max-file-count, so it has to re-render on every
        // files change just like the count and footer.
        const countEl = this.popover.querySelector('.dz__popover-count');
        if (countEl) countEl.textContent = this.getFileCountLabel();

        const limitsEl = this.popover.querySelector('.dz__popover-limits');
        if (limitsEl) limitsEl.textContent = this.getLimitsHint();

        // Patch the footer in place — preserves action buttons across the
        // refresh just like patchFileRow above. Add/remove changes the
        // totals, so include them here.
        this.refreshPopoverFooter(true);

        const body = this.popover.querySelector('.dz__popover-body');
        if (body) {
            body.innerHTML = `
                <table class="dz__popover-table">
                    <tbody>
                        ${this.renderPopoverRows()}
                    </tbody>
                </table>
            `;
            this.bindPopoverRemoveHandlers(body);
        }
    }

    // ========================================================================
    // EVENT HANDLERS
    // ========================================================================

    private cacheElements(): void {
        this.dropzoneEl = this.element.querySelector('.dz__dropzone');
        this.inputEl = this.element.querySelector('.dz__dropzone-input');
        this.fileListEl = this.element.querySelector('.dz__file-list');
        this.filesInsideEl = this.element.querySelector('.dz__files-inside');
        this.summaryEl = this.element.querySelector('.dz__summary');
        this.overallProgressEl = this.element.querySelector('.dz__overall-progress');
    }

    protected override attachEventListeners(): void {
        if (this.dropzoneEl) {
            this.dropzoneEl.addEventListener('dragover', this.boundHandleDragOver);
            this.dropzoneEl.addEventListener('dragleave', this.boundHandleDragLeave);
            this.dropzoneEl.addEventListener('drop', this.boundHandleDrop);
            this.dropzoneEl.addEventListener('click', this.boundHandleClick);
        }

        if (this.inputEl) {
            this.inputEl.addEventListener('change', this.boundHandleInputChange);
        }

        // Engine-event wiring: `onEngineEvent` / `onConfigApplied` patch the
        // DOM from engine happenings while this flag is on.
        this.isEngineEventWiringActive = true;
    }

    protected override detachEventListeners(): void {
        if (this.dropzoneEl) {
            this.dropzoneEl.removeEventListener('dragover', this.boundHandleDragOver);
            this.dropzoneEl.removeEventListener('dragleave', this.boundHandleDragLeave);
            this.dropzoneEl.removeEventListener('drop', this.boundHandleDrop);
            this.dropzoneEl.removeEventListener('click', this.boundHandleClick);
        }

        if (this.inputEl) {
            this.inputEl.removeEventListener('change', this.boundHandleInputChange);
        }

        // Symmetric with `attachEventListeners`.
        this.isEngineEventWiringActive = false;
    }

    /**
     * Renderer-side reactions to engine happenings — called by the engine's
     * `dispatchEngineEvent` BEFORE the event is emitted, so the DOM is current when
     * consumers' listeners run. Inactive between `detachEventListeners` and
     * `attachEventListeners` (an `setOptions` re-render, destroy).
     */
    protected override onEngineEvent<K extends DropzoneEngineEventName>(name: K, detail: EngineEventDetail<K>): void {
        if (!this.isEngineEventWiringActive) return;
        switch (name) {
            case 'file-progress':
            case 'file-status-change':
            case 'file-update': {
                // Per-file row patch. patchFileRow's tail also refreshes the
                // overall progress strip, so per-tick refreshes need nothing more.
                const file = (detail as EngineEventDetail<'file-progress'>).file;
                if (file) this.patchFileRow(file);
                break;
            }
            case 'file-add':
                // Add-more flow: when the popover is open and the user adds
                // files via the "Add more" affordance, refresh the popover body
                // so the new rows appear immediately.
                if (this.isPopoverOpen) this.updatePopoverContent();
                break;
            case 'file-remove': {
                const file = (detail as EngineEventDetail<'file-remove'>).file;
                if (file) this.fileRowElements.delete(file.id);
                break;
            }
            case 'change':
                this.refreshAggregateSurfaces();
                break;
        }
    }

    /** A config re-render (`setOptions`) refreshes the same surfaces as `change`. */
    protected override onConfigApplied(): void {
        if (!this.isEngineEventWiringActive) return;
        this.refreshAggregateSurfaces();
        // A popover kept open through the re-render follows the new trigger;
        // none any more (the list appearance changed) closes it.
        if (this.isPopoverOpen) {
            if (this.getPopoverAnchor()) this.popoverHandle?.reanchor();
            else this.closePopover();
        }
    }

    /**
     * Summary line, selector badge, overall progress strip and the open
     * popover all depend on aggregate state — refreshed on every selection
     * change (add / remove / clear) and after a config re-render.
     */
    private refreshAggregateSurfaces(): void {
        // updateSummary already invokes updateSelectorBadge +
        // updateOverallProgress internally, so no separate calls needed.
        this.updateSummary();

        // Popover body refresh — only meaningful when open. If everything
        // was just cleared, close the popover so it doesn't sit empty over
        // the page.
        if (this.isPopoverOpen) {
            if (this.files.length === 0) {
                this.closePopover();
            } else {
                this.updatePopoverContent();
            }
        }

        // Renderer-only flag reset on clear: the "Show all" toggle is
        // a UI state that loses meaning once the queue is empty.
        if (this.files.length === 0) {
            this.showAllList = false;
        }
    }

    private handleDragOver(e: DragEvent): void {
        e.preventDefault();
        e.stopPropagation();

        if (this.isAddBlocked) return;

        if (!this.dragActive) {
            this.dragActive = true;
            this.dropzoneEl?.classList.add('dz__dropzone--active');
            interactionLogger.debug('Drag enter');
        }
    }

    private handleDragLeave(e: DragEvent): void {
        e.preventDefault();
        e.stopPropagation();

        // Only handle if leaving the dropzone entirely
        const relatedTarget = e.relatedTarget as HTMLElement;
        if (this.dropzoneEl?.contains(relatedTarget)) return;

        this.dragActive = false;
        this.dropzoneEl?.classList.remove('dz__dropzone--active');
        interactionLogger.debug('Drag leave');
    }

    private handleDrop(e: DragEvent): void {
        e.preventDefault();
        e.stopPropagation();

        this.dragActive = false;
        this.dropzoneEl?.classList.remove('dz__dropzone--active');

        if (this.isAddBlocked) return;

        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
            interactionLogger.debug('Files dropped', { count: files.length });
            void this.processFiles(Array.from(files));
        }
    }

    private handleClick(e: MouseEvent): void {
        // Don't trigger if clicking on remove or row-action button
        if ((e.target as HTMLElement).closest('[data-dz-action="remove"]')) return;
        if ((e.target as HTMLElement).closest('[data-dz-action="row-action"]')) return;
        if ((e.target as HTMLElement).closest('[data-dz-action="cancel"]')) return;

        // The hidden input sits inside the dropzone, so when we open the file
        // picker programmatically (popover's "Add more", the dropzone's own
        // click→browse flow, etc.) the synthetic click on the input bubbles
        // back through here. Without this guard we'd recurse into another
        // inputEl.click() — the second call cancels the first dialog and the
        // resulting `change` event arrives with an empty FileList. See the
        // popover Add-more handler.
        // A click ON the input (a pointer click on the card, or Enter / Space
        // while the read-only card input has focus) opens the native dialog —
        // unless adding is blocked: cancelling the click cancels the dialog.
        if (e.target === this.inputEl) {
            if (this.isAddBlocked) e.preventDefault();
            return;
        }

        if (this.config.isDisabled) return;

        // The selector always opens the file dialog — also for button/minimal
        // with a popover list that has files; the popover opens from its own
        // summary line / indicator chip.
        if (this.isAddBlocked) return;

        this.inputEl?.click();
        interactionLogger.debug('Dropzone clicked');
    }

    private handleInputChange(e: Event): void {
        const input = e.target as HTMLInputElement;
        const files = input.files;

        if (files && files.length > 0) {
            interactionLogger.debug('Files selected via input', { count: files.length });
            void this.processFiles(Array.from(files));
        }

        // Reset input so same file can be selected again
        input.value = '';
    }

    // ========================================================================
    // DRAG OVERLAY (Ultra-Compact Mode)
    // ========================================================================

    protected override setupOverlayTarget(): void {
        // Detached: `activate()` sets the target up on reconnect.
        if (!this.isActive) return;
        if (!this.config.overlayTarget) return;

        // Get target element
        if (typeof this.config.overlayTarget === 'string') {
            // An element id (README) or a CSS selector (`"#id"`, input-table
            // docs) — the id wins, so a bare id never goes through selector
            // parsing (ids like "1x" aren't valid selectors).
            const target = this.config.overlayTarget;
            this.overlayTarget = document.getElementById(target);
            if (!this.overlayTarget) {
                try {
                    this.overlayTarget = document.querySelector<HTMLElement>(target);
                } catch {
                    this.overlayTarget = null; // not a valid selector — reported below
                }
            }
        } else {
            this.overlayTarget = this.config.overlayTarget;
        }

        if (!this.overlayTarget) {
            initLogger.warn('Overlay target not found', { target: this.config.overlayTarget });
            return;
        }

        // Core's page-wide drag watcher (SPEC §12.28): a file drag anywhere on
        // the page shows the overlay; drop / Escape / leaving the window / the
        // dragover heartbeat stopping (an external drag cancelled with Escape)
        // hides it — for every overlay on the page at once (one shared watcher).
        this.stopOverlayDragWatch = observePageDrag({
            types: ['Files'],
            onDropActiveChange: (isDragging) => (isDragging ? this.showOverlay() : this.removeOverlay()),
        });
        window.addEventListener('blur', this.boundHandleWindowBlur);

        initLogger.debug('Overlay target setup', { target: this.overlayTarget });
    }

    private showOverlay(): void {
        if (this.isAddBlocked || !this.overlayTarget || this.dragOverlay) return;
        this.createOverlay();
    }

    /**
     * The `--dz-*` tokens the overlay reads — core's `createLayer` `cssVars`
     * copies the host's computed values onto the layer (a layer isn't the host's
     * descendant, so per-instance overrides wouldn't reach it otherwise). The
     * layer's own shadow root carries the component stylesheet, whose `:host`
     * defaults apply when the host has nothing of its own.
     */
    private static readonly OVERLAY_VARS = [
        '--dz-overlay-bg', '--dz-overlay-border', '--dz-overlay-border-radius', '--dz-overlay-color',
        '--dz-overlay-gap', '--dz-overlay-icon-size', '--dz-overlay-text-font-size', '--dz-overlay-text-font-weight',
        '--dz-overlay-z-index', '--dz-overlay-hover-filter', '--dz-overlay-hover-border', '--dz-overlay-hover-shadow',
        '--dz-accent-color', '--dz-text-on-accent', '--dz-dropzone-border-radius', '--dz-shadow-color',
        '--dz-transition-normal', '--dz-transition-fast', '--dz-easing-out', '--dz-easing-snappy', '--dz-rem',
    ];

    private createOverlay(): void {
        if (!this.overlayTarget || this.dragOverlay) return;

        const host = this.config.hostElement ?? this.element;
        const icon = RowTemplate.renderDzIcon(this.config.overlayIcon || DEFAULT_CONFIG.overlayIcon, this.iconOptions());
        const text = this.label('labels.overlay');

        // A core layer: its own shadow root with the component stylesheet, in
        // the overlay container (body, or the open modal dialog the host is in),
        // theme attributes copied from the host.
        const layer = createLayer(host, {
            css: [styles, ICON_CSS],
            className: 'dz__overlay',
            zIndex: `var(--dz-overlay-z-index, ${Z_INDEX.popover})`,
            cssVars: WebDropzone.OVERLAY_VARS,
            // The element's customStyles / getCustomStylesCallback (page + instance)
            // — page CSS can't reach a layer's shadow root; core keeps it current.
            ...(this.config.customStylesOptions ? { customStylesOptions: this.config.customStylesOptions } : {}),
        });
        layer.place(this.overlayTarget.getBoundingClientRect());
        this.overlayLayer = layer;
        this.dragOverlay = layer.element;
        this.dragOverlay.innerHTML = `
            <div class="dz__overlay-content">
                <div class="dz__overlay-icon">${icon}</div>
                <div class="dz__overlay-text">${escapeHtml(text)}</div>
            </div>
        `;

        // Hover state — emits overlay-enter / overlay-leave on the host so
        // consumers can surface contextual info (remaining quota, hint text, …).
        let isOverlayHovered = false;
        const enterOverlayHover = (): void => {
            if (!this.dragOverlay || isOverlayHovered) return;
            isOverlayHovered = true;
            this.dragOverlay.classList.add('dz__overlay--hover');
            this.dispatchEngineEvent('overlay-enter', { overlayElement: this.dragOverlay });
        };
        const leaveOverlayHover = (): void => {
            if (!this.dragOverlay || !isOverlayHovered) return;
            isOverlayHovered = false;
            this.dragOverlay.classList.remove('dz__overlay--hover');
            this.dispatchEngineEvent('overlay-leave', { overlayElement: this.dragOverlay });
        };

        this.dragOverlay.addEventListener('dragenter', (e) => {
            e.preventDefault();
            e.stopPropagation();
            enterOverlayHover();
        });

        this.dragOverlay.addEventListener('dragover', (e) => {
            e.preventDefault();
            // Not stopped: core's page watcher (window, capture) sees it anyway.
            // Belt-and-braces: if the overlay was inserted under an existing
            // drag, dragenter may not fire — dragover still does.
            enterOverlayHover();
        });

        this.dragOverlay.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                interactionLogger.debug('Files dropped on overlay', { count: files.length });
                void this.processFiles(Array.from(files));
            }

            this.removeOverlay();
        });

        this.dragOverlay.addEventListener('dragleave', (e) => {
            const relatedTarget = e.relatedTarget as Node | null;
            // Moving within our own children — stay hovered, stay alive
            if (relatedTarget && this.dragOverlay?.contains(relatedTarget)) return;
            // Truly left the overlay — emit leave + revert hover. The overlay
            // stays while the drag is live anywhere on the page (core's
            // watcher ends it), so crossing a gap between two split-overlay
            // targets doesn't flicker.
            leaveOverlayHover();
        });

        uiLogger.debug('Overlay created');
    }

    private removeOverlay(): void {
        if (!this.dragOverlay) return;
        this.overlayLayer?.destroy();
        this.overlayLayer = null;
        this.dragOverlay = null;
        uiLogger.debug('Overlay removed');
    }

    protected override cleanupOverlay(): void {
        this.removeOverlay();
        this.stopOverlayDragWatch?.();
        this.stopOverlayDragWatch = null;
        window.removeEventListener('blur', this.boundHandleWindowBlur);
    }
}
