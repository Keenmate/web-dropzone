/**
 * `<web-dropzone-indicator for="<store-id>">` — satellite renderer.
 *
 * Status surface that summarizes the bound store's activity. Three
 * flexibility hooks make one element cover a wide range of UX:
 *
 *   - `position="right|left|top|bottom|inline"` — viewport-edge fixed
 *     (default) or inline flow.
 *   - `drawer="auto|off"` — `auto` (default) → chip is a button that
 *     opens a slide-out drawer with the full file list (embedded
 *     `<web-dropzone-list>`); `off` → non-interactive `<div role="status">`,
 *     no drawer DOM. Suits a "rotating indicator that something is
 *     happening" widget.
 *   - `drawer-mode="non-modal|modal"` — how an EDGE drawer opens:
 *     `non-modal` (default) leaves the page usable (core panel session),
 *     `modal` adds a backdrop, an inert page and a Tab trap (core modal
 *     session).
 *   - Structural render callbacks (`renderBodyCallback`,
 *     `renderFileInfoCallback`, `renderProgressCallback`) — replace any
 *     of the three default parts piecemeal. See `./status-surface.ts`
 *     for the shared contract; the same callback shape is reused by the
 *     rolling list block in `dropzone.ts`.
 *
 * The default rendering is the library calling its own polished defaults
 * through the same hooks: Lucide SVG glyphs + the shared upload loader (core renderLoader) for
 * active uploads + a thin progress bar under the label. Each default part
 * is replaceable independently — you can override progress but keep the
 * built-in file info, or vice versa.
 *
 * All three callbacks go through core `renderSlot` (`renderSurfaceSlot`):
 * string = HTML (skipped when equal to the previous string), Node = mounted
 * (skipped when already the only child), `null` / `undefined` = the default,
 * `false` = hidden. That's what lets a cached loader survive across 50ms
 * progress ticks without restarting.
 */

import styles from './css/main.css?inline';
import indicatorStyles from './css/indicator.css?inline';
import {
    SatelliteElement,
    SATELLITE_INPUTS,
    subscribeStoreEvents,
    type SatelliteElementConfig
} from './satellite-base';
import {
    escapeHtml,
    statusIconName,
    formatFileSize,
    formatPercent,
    fileStatusLabel
} from '@keenmate/web-dropzone-core';
import { renderDzIcon, ICON_NAME_ATTR } from './row-templates';
import { adoptStyles, ICON_CSS, animateOut, renderIcon, createMicrotaskScheduler, createSheetHeader, keepScrollAcrossMove, renderLoader, renderSlot, SHEET_CHROME_CSS, startModalSession, startPanelSession, toEnum, toFunction, type InputDef, type ModalSession, type PanelSession, type PanelDismissReason } from '@keenmate/web-components-core';
import { isPhoneSheet } from './phone-sheet';
import { createPopover, type PopoverHandle } from '@keenmate/web-components-core/positioning';
import { renderSurfaceSlot, buildStatusSurfaceArgs } from './status-surface';
import type {
    StatusSurfaceArgs,
    StatusSurfaceCallback
} from './status-surface';
import type { DropzoneElement } from './web-component';
import type { FileState, FileStatus, LabelFn } from '@keenmate/web-dropzone-core';

const POSITIONS = ['right', 'left', 'top', 'bottom', 'inline'] as const;
type IndicatorPosition = typeof POSITIONS[number];

const DRAWER_MODES = ['auto', 'off'] as const;
type DrawerMode = typeof DRAWER_MODES[number];

const DRAWER_PRESENTATIONS = ['non-modal', 'modal'] as const;
/** Id of the drawer header title (scoped to this shadow root) — names the drawer dialog via `aria-labelledby`. */
const DRAWER_TITLE_ID = 'dz-indicator-title';
type DrawerPresentation = typeof DRAWER_PRESENTATIONS[number];

/** `<web-dropzone-indicator>` inputs. */
const INPUTS: readonly InputDef[] = [
    ...SATELLITE_INPUTS,
    { configKey: 'position', attribute: 'position', converter: toEnum(POSITIONS, { default: 'right' }), shouldReflect: true, on: 'update', description: 'Where the chip sits: fixed to a viewport edge (right, left, top, bottom) or inline in the page flow.' },
    { configKey: 'drawer', attribute: 'drawer', converter: toEnum(DRAWER_MODES, { default: 'auto' }), shouldReflect: true, on: 'update', description: '`auto`: the chip is a button opening a slide-out drawer with the full file list; `off`: a non-interactive `role="status"` chip, no drawer.' },
    { configKey: 'drawerMode', attribute: 'drawer-mode', converter: toEnum(DRAWER_PRESENTATIONS, { default: 'non-modal' }), shouldReflect: true, on: 'update', description: 'How an edge drawer (`position` right / left / top / bottom) opens. `non-modal` (default): the page stays usable — Escape, a click outside or the phone Back gesture close it. `modal`: a backdrop, the page behind inert, Tab kept inside; Escape, a backdrop click or Back close it. A change while the drawer is open applies on the next open. The inline drop-down and the phone sheet are unaffected.' },
    { configKey: 'renderBodyCallback', converter: toFunction(), on: 'update', type: 'StatusSurfaceCallback | null', description: 'Replace the whole chip body (`args`: `StatusSurfaceArgs`). Result: string = HTML, Node = mounted, `null` / `undefined` = the default body, `false` = the chip hidden. A custom body replaces the default file-info / progress slots.' },
    { configKey: 'renderFileInfoCallback', converter: toFunction(), on: 'update', type: 'StatusSurfaceCallback | null', description: 'Replace the chip\'s file-info slot (default body only). `args.currentFile`, `currentFilePercent`, `currentFileStatus`. Result: string = HTML, Node = mounted, `null` / `undefined` = the default status glyph / loader, `false` = hidden.' },
    { configKey: 'renderProgressCallback', converter: toFunction(), on: 'update', type: 'StatusSurfaceCallback | null', description: 'Replace the chip\'s progress slot (default body only): per-file and overall slices. Result: string = HTML, Node = mounted, `null` / `undefined` = the default percent, `false` = hidden.' },
];

/** Every `<web-dropzone-indicator>` input, keyed by `configKey` (its typed properties). */
export interface DropzoneIndicatorElementConfig extends SatelliteElementConfig {
    position?: IndicatorPosition;
    drawer?: DrawerMode;
    /** How an edge drawer opens: `non-modal` (default) keeps the page usable; `modal` = backdrop + inert page + Tab trap. */
    drawerMode?: DrawerPresentation;
    renderBodyCallback?: StatusSurfaceCallback | null;
    renderFileInfoCallback?: StatusSurfaceCallback | null;
    renderProgressCallback?: StatusSurfaceCallback | null;
}

/**
 * Builds the default chip label. Used internally when the consumer hasn't
 * overridden the body/fileInfo/progress trio. Exposed via the shared
 * status-surface contract — see [status-surface.ts](./status-surface.ts).
 */
function defaultChipLabel(args: StatusSurfaceArgs, label: LabelFn): string {
    const a = args.aggregate;
    if (a.total === 0)   return label('messages.indicatorIdle');
    if (a.error > 0)     return label('messages.indicatorFailed', { ctx: { count: a.error } });
    if (a.uploading > 0) return label('messages.indicatorUploading', { ctx: { count: a.uploading } });
    if (a.paused > 0)    return label('messages.indicatorPaused', { ctx: { count: a.paused } });
    if (a.pending > 0)   return label('messages.indicatorQueued', { ctx: { count: a.pending } });
    return label('messages.indicatorDone', { ctx: { count: a.complete } });
}

export class DropzoneIndicatorElement extends SatelliteElement {
    protected static override inputs = INPUTS;
    protected readonly satelliteTagName = 'web-dropzone-indicator';
    private shadow: ShadowRoot;
    /**
     * Chip element. `<button>` when the drawer is enabled (it toggles the
     * drawer), `<div role="status">` when `drawer="off"`. Stored as
     * `HTMLElement` so both cases share one field.
     */
    private chipEl: HTMLElement;

    /**
     * Default-path sub-containers. Built by the body default when the
     * consumer hasn't supplied `renderBodyCallback`. Each one is the
     * mount point for the corresponding fileInfo / progress callback;
     * surgical patching writes into these without disturbing the chip's
     * outer button + click handler.
     */
    private fileInfoSlotEl: HTMLElement | null = null;
    private progressSlotEl: HTMLElement | null = null;

    /** Snapshot of the last default-body state, used to skip rebuilds. */
    private bodyDefaultMounted = false;

    /**
     * Drawer + close button. Both null when `drawer="off"`.
     */
    private drawerEl: HTMLElement | null = null;
    private drawerCloseBtn: HTMLButtonElement | null = null;
    /** Last ✕ markup written by `refreshDrawerCloseIcon()` (skip unchanged rewrites). */
    private drawerCloseIconHtml = '';
    private drawerOpen = false;
    /**
     * Core `createPopover()` handle of the INLINE drop-down drawer (`position="inline"`
     * on a desktop / tablet; null otherwise): kept mounted and un-anchored (the drawer
     * CSS places it under the chip), it only joins the page's overlay tree — Escape /
     * an outside click close it, topmost overlay first.
     */
    private drawerHandle: PopoverHandle | null = null;
    /**
     * Core session of an EDGE drawer (`.km-drawer` from the chip's edge) or a phone
     * sheet while open. `drawer-mode="non-modal"` edge drawer: a panel session (the
     * page stays usable; Escape / an outside click / Back close it). `modal` and the
     * phone sheet: a modal session (the page behind inert, Tab kept inside, Escape /
     * the backdrop / Back close it). Focus returns to the chip.
     */
    private drawerSession: ModalSession | PanelSession | null = null;
    /** The closing animation of an edge drawer (cancelled when it reopens). */
    private drawerExit: { cancel(): void } | null = null;

    /**
     * Coalesces aggregate recomputation. A bulk drop with N files
     * uploading at 50ms ticks fires N × file-progress per tick — each
     * would otherwise iterate every file to recompute totals. With this,
     * we recompute once per microtask (≈ once per paint frame).
     */
    private readonly refreshScheduler = createMicrotaskScheduler();
    private readonly refreshTask = (): void => this.refresh();
    private scheduleRefresh(): void { this.refreshScheduler.schedule(this.refreshTask); }

    // The three render callbacks (`renderBodyCallback`, `renderFileInfoCallback`,
    // `renderProgressCallback`) are property-only input rows; see INPUTS.
    private get bodyCallback(): StatusSurfaceCallback | null {
        return this.config.renderBodyCallback as StatusSurfaceCallback | null;
    }
    private get fileInfoCallback(): StatusSurfaceCallback | null {
        return this.config.renderFileInfoCallback as StatusSurfaceCallback | null;
    }
    private get progressCallback(): StatusSurfaceCallback | null {
        return this.config.renderProgressCallback as StatusSurfaceCallback | null;
    }

    private resetMemoization(): void {
        this.bodyDefaultMounted = false;
    }

    constructor() {
        super();
        this.shadow = this.attachShadow({ mode: 'open' });
        adoptStyles(this.shadow, styles);
        adoptStyles(this.shadow, indicatorStyles);
        // The drawer header + close button are core's sheet chrome.
        adoptStyles(this.shadow, SHEET_CHROME_CSS);
        adoptStyles(this.shadow, ICON_CSS);   // named icons (core renderIcon, SPEC §12.33)

        // Chip is built on connect (and rebuilt on drawer flips) because
        // its element kind depends on attribute state.
        this.chipEl = document.createElement('button');
        // The drawer's rows keep their scroll position across a DOM move (core, SPEC §12.31).
        keepScrollAcrossMove(this, () => [this.drawerEl?.querySelector('.dz__indicator-drawer-body')]);
    }

    /**
     * Own inputs changed (core `update()`): position / drawer re-apply, a new
     * render callback drops its memoized slot, then one refresh.
     */
    protected override inputsChanged(partial: Record<string, unknown>): void {
        if ('position' in partial) {
            this.reconcilePosition();
            // Inline = a popover in the overlay tree; an edge = a modal drawer.
            this.destroyDrawerHandle();
            if (this.resolvePosition() === 'inline') this.createInlineDrawerHandle();
        }
        if ('drawer' in partial) {
            this.reconcileDrawerMode();
            this.bindEmbeddedList();
        }
        if ('renderBodyCallback' in partial) this.resetMemoization();
        if (this.store) this.scheduleRefresh();
    }

    /**
     * The page-wide `window.components.renderIconCallback` / `window.components.icons`
     * changed (core, C-CA-40 / C-CA-42): redraw the chip's status icon (a string
     * slot — an unchanged one isn't rewritten). The embedded drawer list
     * repaints itself.
     */
    protected override iconsChanged(): void {
        if (this.store) this.refresh();
    }

    protected setupBeforeBind(): void {
        this.reconcilePosition();
        this.reconcileDrawerMode();
    }

    protected onStoreReady(): void {
        this.bindEmbeddedList();
        this.refresh();
    }

    // ========================================================================
    // POSITION + DRAWER MODE
    // ========================================================================

    private resolvePosition(): IndicatorPosition {
        return this.config.position as IndicatorPosition;
    }

    private resolveDrawerMode(): DrawerMode {
        return this.config.drawer as DrawerMode;
    }

    private reconcilePosition(): void {
        this.shadow.host.setAttribute('data-position', this.resolvePosition());
    }

    private reconcileDrawerMode(): void {
        const mode = this.resolveDrawerMode();
        this.shadow.host.setAttribute('data-drawer', mode);

        // Tear down previous chip + drawer. We always rebuild on a drawer
        // flip because the chip's element kind (button vs div) differs.
        this.destroyDrawerHandle();
        if (this.chipEl.parentNode) this.chipEl.parentNode.removeChild(this.chipEl);
        if (this.drawerEl?.parentNode) this.drawerEl.parentNode.removeChild(this.drawerEl);
        this.drawerEl = null;
        this.drawerCloseBtn = null;
        this.fileInfoSlotEl = null;
        this.progressSlotEl = null;
        this.resetMemoization();
        this.drawerOpen = false;
        this.shadow.host.setAttribute('data-drawer-open', 'false');

        if (mode === 'auto') {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('aria-label', this.label('ariaLabels.indicatorStatus'));
            btn.setAttribute('aria-expanded', 'false');
            btn.addEventListener('click', () => this.toggleDrawer());
            this.chipEl = btn;
        } else {
            const div = document.createElement('div');
            div.setAttribute('role', 'status');
            div.setAttribute('aria-label', this.label('ariaLabels.indicatorStatus'));
            this.chipEl = div;
        }
        this.chipEl.className = 'dz__indicator-chip';
        // `part="chip"` lets consumers reach the chip wrapper from outside the
        // shadow root via `::part(chip)` — needed when they want to strip the
        // pill (border / background / padding) and render plain inline text.
        this.chipEl.setAttribute('part', 'chip');
        this.shadow.appendChild(this.chipEl);

        if (mode === 'auto') {
            this.drawerEl = document.createElement('div');
            this.drawerEl.className = 'dz__indicator-drawer';
            this.drawerEl.setAttribute('part', 'drawer');
            this.drawerEl.setAttribute('role', 'dialog');
            // Named by its visible header title (`headers.indicator`) — set in populateDrawer.
            this.populateDrawer();
            this.shadow.appendChild(this.drawerEl);
            if (this.resolvePosition() === 'inline') this.createInlineDrawerHandle();
        }
    }

    /** The inline drop-down drawer joins the overlay tree through a kept-mounted core popover. */
    private createInlineDrawerHandle(): void {
        if (!this.drawerEl) return;
        this.drawerHandle = createPopover({
            reference: this.chipEl,
            panel: this.drawerEl,
            shouldKeepMounted: true,
            isAnchored: false,
            visibleClass: 'dz__indicator-drawer--open',
            inheritThemeFrom: false, // inside the shadow root: inherits the host's theme
            // Only while attached; Escape gives focus back to the chip (the reference).
            shouldCloseOnEscape: () => this.isConnected,
            shouldCloseOnOutsideClick: () => this.isConnected,
            onClose: () => this.reconcileDrawerClosed(),
        });
    }

    /** Leave the overlay tree / end the modal session (drawer flip, position change, disconnect, destroy). */
    private destroyDrawerHandle(): void {
        const handle = this.drawerHandle;
        this.drawerHandle = null;
        handle?.destroy();
        this.endDrawerSession(false);
        this.drawerExit?.cancel();
        this.drawerExit = null;
        this.resetDrawerPresentation();
        this.reconcileDrawerClosed();
    }

    // ========================================================================
    // SUBSCRIPTIONS
    // ========================================================================

    protected attachStoreSubscriptions(storeEl: DropzoneElement): () => void {
        return subscribeStoreEvents(storeEl, {
            'file-add':           () => this.scheduleRefresh(),
            'file-remove':         () => this.scheduleRefresh(),
            'change':               () => this.scheduleRefresh(),
            'dz-config-changed':    () => this.scheduleRefresh(),
            'file-progress':        () => this.scheduleRefresh(),
            'file-status-change':  () => this.scheduleRefresh()
        });
    }

    // ========================================================================
    // RENDERING
    // ========================================================================

    private populateDrawer(): void {
        if (!this.drawerEl) return;
        // Body intentionally empty — the embedded `<web-dropzone-list>` is
        // mounted in `bindEmbeddedList` once `storeEl` is known, so we can
        // call `bindToStore` BEFORE the list is connected. Putting the
        // list in this innerHTML string would have its `connectedCallback`
        // fire mid-parse with no binding, logging "store not found".
        // The header bar is core's sheet header (title + close button); the dz
        // classes stay as hooks (tests, page CSS).
        const { header, title, close } = createSheetHeader({
            title: this.label('headers.indicator'),
            closeLabel: this.label('ariaLabels.close'),
            closeCallback: () => {
                this.setDrawerOpen(false);
                this.chipEl.focus({ preventScroll: true });
            },
            host: this, // the ✕ is the icon `close` — repainted with the STORE's icons in `refreshDrawerCloseIcon()`
        });
        header.classList.add('dz__indicator-drawer-header');
        title?.classList.add('dz__indicator-drawer-title');
        // The drawer dialog is named by its visible title (ids are scoped to this shadow root).
        if (title) {
            title.id = DRAWER_TITLE_ID;
            this.drawerEl.setAttribute('aria-labelledby', DRAWER_TITLE_ID);
        } else {
            this.drawerEl.removeAttribute('aria-labelledby');
        }
        close.classList.add('dz__indicator-drawer-close');
        const body = document.createElement('div');
        body.className = 'dz__indicator-drawer-body';
        this.drawerEl.replaceChildren(header, body);
        this.drawerCloseBtn = close;
        this.drawerCloseIconHtml = '';
        this.refreshDrawerCloseIcon();
        // Try to mount immediately — no-op if storeEl isn't resolved yet
        // (populateDrawer runs during connectedCallback, before
        // whenStoreReady fires). The whenStoreReady callback re-invokes us.
        this.bindEmbeddedList();
    }

    /**
     * Mount + wire the drawer's embedded `<web-dropzone-list>` to the
     * same store this indicator is bound to. Idempotent: creates the
     * list element on the first call where both `drawerEl` and `storeEl`
     * exist, and re-binds (cheap) on subsequent calls. Safe to invoke
     * from both `populateDrawer` (which may run before the store
     * resolves) and the `whenStoreReady` callback (which runs once it
     * does).
     */
    private bindEmbeddedList(): void {
        if (!this.drawerEl || !this.storeEl) return;
        const body = this.drawerEl.querySelector('.dz__indicator-drawer-body');
        if (!body) return;
        type BindableList = HTMLElement & { bindToStore?: (el: DropzoneElement, owner?: HTMLElement) => void };
        let embeddedList = body.querySelector('web-dropzone-list') as BindableList | null;
        if (!embeddedList) {
            embeddedList = document.createElement('web-dropzone-list') as BindableList;
            embeddedList.setAttribute('list-appearance', 'detailed');
            // bindToStore BEFORE appendChild — sets `programmaticStoreEl`
            // so the list's connectedCallback uses it instead of looking
            // up the `for=` attribute (which we don't set). The indicator
            // owns it: the indicator's custom CSS applies to it too.
            embeddedList.bindToStore?.(this.storeEl, this);
            body.appendChild(embeddedList);
        } else {
            embeddedList.bindToStore?.(this.storeEl, this);
        }
    }

    private refresh(): void {
        if (!this.store) return;
        this.refreshStaticLabels();
        const files = this.store.getFiles();
        const args = buildStatusSurfaceArgs(files, this.storeEl!.controller, this.storeEl!, this.renderState);

        // ---- Chip dataset (drives color + 'empty' state via CSS) --------
        const newStatus = args.overallStatus;
        if (this.chipEl.dataset.status !== newStatus) {
            this.chipEl.dataset.status = newStatus;
        }
        const nextEmpty = args.aggregate.total === 0 ? 'true' : 'false';
        if (this.chipEl.dataset.empty !== nextEmpty) {
            this.chipEl.dataset.empty = nextEmpty;
        }
        // A disabled store (its `disabled` or a disabled `<fieldset>`) disables
        // the drawer chip: no interaction, not focusable (core SPEC §6.4).
        if (this.chipEl instanceof HTMLButtonElement) {
            this.chipEl.disabled = !!this.store.getOptions().isDisabled;
        }

        // ---- Body callback (or default) — core renderSlot ----------------
        const body = this.bodyCallback;
        const kind = renderSlot(this.chipEl, body ? () => body(args) : null, {
            // The polished OOB body: slots built once, patched in place after.
            renderDefault: () => {
                if (!this.bodyDefaultMounted
                    || !this.fileInfoSlotEl
                    || !this.progressSlotEl
                    || this.fileInfoSlotEl.parentNode !== this.chipEl) {
                    this.buildDefaultBodyShell(args);
                }
                this.refreshFileInfoSlot(args);
                this.refreshProgressSlot(args);
            },
        });
        // A custom / hidden body replaced (or emptied) the default shell.
        if (kind !== 'default') this.bodyDefaultMounted = false;
    }

    /**
     * Builds the polished OOB body once. Three slots inside the chip:
     * a leading status glyph (file-info default lives here), a middle
     * label, and a trailing progress block. The label is patched per
     * refresh; the two slots get filled by the file-info / progress
     * callbacks (or library defaults when those aren't set).
     */
    private buildDefaultBodyShell(_args: StatusSurfaceArgs): void {
        this.chipEl.innerHTML = '';

        this.fileInfoSlotEl = document.createElement('span');
        this.fileInfoSlotEl.className = 'dz__indicator-file-info';
        this.chipEl.appendChild(this.fileInfoSlotEl);

        const label = document.createElement('span');
        label.className = 'dz__indicator-label';
        this.chipEl.appendChild(label);

        this.progressSlotEl = document.createElement('span');
        this.progressSlotEl.className = 'dz__indicator-progress';
        this.chipEl.appendChild(this.progressSlotEl);

        this.bodyDefaultMounted = true;
    }

    /** Chip accessible name + drawer title / close — live with `labels`. */
    private refreshStaticLabels(): void {
        const setAttr = (el: Element | null | undefined, name: string, value: string) => {
            if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
        };
        setAttr(this.chipEl, 'aria-label', this.label('ariaLabels.indicatorStatus'));
        setAttr(this.drawerCloseBtn, 'aria-label', this.label('ariaLabels.close'));
        this.refreshDrawerCloseIcon();
        const title = this.drawerEl?.querySelector('.dz__indicator-drawer-title');
        const titleText = this.label('headers.indicator');
        if (title && title.textContent !== titleText) title.textContent = titleText;
    }

    /**
     * The drawer ✕ is the icon `close`, drawn with the BOUND STORE's options (its `icons` map,
     * `renderIconCallback`, tag for `window.components.icons['web-dropzone.close']`) like every
     * other satellite icon — the indicator has no icon rows of its own. Rewritten only on change.
     */
    private refreshDrawerCloseIcon(): void {
        const btn = this.drawerCloseBtn;
        if (!btn || !this.storeEl) return;
        const cfg = this.store?.getOptions();
        const html = renderIcon('close', {
            host: cfg?.hostElement ?? this.storeEl,
            prefix: 'km-sheet',
            ...(cfg?.renderIconCallback != null ? { renderIconCallback: cfg.renderIconCallback } : {}),
            ...(cfg?.icons !== undefined ? { icons: cfg.icons } : {}),
        });
        if (html === this.drawerCloseIconHtml) return;
        this.drawerCloseIconHtml = html;
        btn.innerHTML = html;
        btn.firstElementChild?.setAttribute('aria-hidden', 'true');
    }

    private refreshFileInfoSlot(args: StatusSurfaceArgs): void {
        if (!this.fileInfoSlotEl) return;
        const cb = this.fileInfoCallback;
        renderSurfaceSlot(this.fileInfoSlotEl, cb ? () => cb(args) : null, () => this.defaultFileInfo(args));
    }

    private refreshProgressSlot(args: StatusSurfaceArgs): void {
        if (!this.progressSlotEl) return;
        const cb = this.progressCallback;
        renderSurfaceSlot(this.progressSlotEl, cb ? () => cb(args) : null, () => this.defaultProgress(args));

        // The label sits between the two slots and reads from the
        // aggregate. Auto-hide it when the consumer has provided either a
        // fileInfo OR progress callback — once you're customizing those
        // structural slots, the OOB "1 uploading" / "3 done" summary
        // becomes visual noise sandwiched between your own template parts.
        // Templates that DO want a description alongside custom slots
        // should bake it into the fileInfo / progress return value, or
        // use `renderBodyCallback` to own the whole chip.
        const label = this.chipEl.querySelector<HTMLElement>('.dz__indicator-label');
        if (label) {
            const labelHidden = !!this.fileInfoCallback
                || !!this.progressCallback;
            if (label.hidden !== labelHidden) label.hidden = labelHidden;
            if (!labelHidden) {
                const nextLabel = defaultChipLabel(args, this.label);
                if (label.textContent !== nextLabel) label.textContent = nextLabel;
            }
        }
    }

    /**
     * Library default for the file-info slot. While idle: nothing (empty
     * string memoizes to a no-op). While there's a focal file: the
     * file's status glyph — swapped to the upload loader (core renderLoader)
     * when the focal file is actively uploading. Returns an HTMLElement so the
     * loader instance survives across ticks (identity-checked memoization).
     */
    private defaultFileInfo(args: StatusSurfaceArgs): string | HTMLElement {
        if (!args.currentFile) { this.releaseUploadLoader(); return ''; }
        if (args.currentFile.status === 'uploading') {
            return this.getUploadLoader();
        }
        this.releaseUploadLoader();
        const status = args.currentFile.status as Exclude<FileStatus, 'uploading'>;
        // Static glyph for non-uploading focal states (paused / error /
        // complete) — the status icon by NAME, drawn with the store's icon
        // map / hook. Returned as a string so it memoizes by equality.
        const cfg = this.store?.getOptions();
        const icon = renderDzIcon(statusIconName(status), {
            host: cfg?.hostElement ?? this.storeEl ?? this,
            renderIconCallback: cfg?.renderIconCallback,
            icons: cfg?.icons,
            context: { file: args.currentFile }
        });
        return `<span class="dz__indicator-file-info-icon" data-status="${status}" ${ICON_NAME_ATTR}="${statusIconName(status)}" title="${escapeHtml(fileStatusLabel(this.label, args.currentFile))}">${icon}</span>`;
    }

    /**
     * Library default for the progress slot. Shows the byte-weighted
     * overall percent when anything is uploading. Returned as a string so
     * adjacent ticks at the same percent are memoized away.
     */
    private defaultProgress(args: StatusSurfaceArgs): string {
        if (args.aggregate.uploading === 0) return '';
        return `<span class="dz__indicator-percent">${formatPercent(args.overallPercent, 0, this.storeLocale)}</span>`;
    }

    /**
     * The upload loader (SPEC §12.14 of core): a `role="status"` container
     * filled by core `renderLoader()` — the store's `renderLoadingCallback`,
     * else `window.components.renderLoadingCallback`, else the default
     * `.dz__loader`. Drawn once per upload run and reused across refreshes so
     * the animation never restarts (`renderSurfaceSlot` short-circuits
     * when the returned element is already mounted); released (hook cleanup)
     * when the focal file stops uploading or the store binding goes away.
     */
    private uploadLoader: HTMLElement | null = null;
    private removeUploadLoader: (() => void) | null = null;
    private getUploadLoader(): HTMLElement {
        if (!this.uploadLoader) {
            const container = document.createElement('span');
            container.className = 'dz__indicator-loader';
            this.removeUploadLoader = renderLoader(this, container, 'upload', {
                prefix: 'dz',
                label: this.label('ariaLabels.uploading'),
                renderLoadingCallback: this.storeEl?.renderLoadingCallback ?? null,
                ...this.renderState
            });
            this.uploadLoader = container;
        }
        return this.uploadLoader;
    }
    private releaseUploadLoader(): void {
        if (!this.uploadLoader) return;
        this.removeUploadLoader?.();
        this.removeUploadLoader = null;
        this.uploadLoader = null;
    }

    protected override teardownStoreBinding(): void {
        super.teardownStoreBinding();
        this.releaseUploadLoader();
    }

    // ========================================================================
    // DRAWER
    // ========================================================================

    private toggleDrawer(): void {
        this.setDrawerOpen(!this.drawerOpen);
    }

    private setDrawerOpen(open: boolean): void {
        if (!this.drawerEl) return;
        if (this.drawerOpen === open) return;
        if (!open) {
            if (this.drawerSession) return this.closeModalDrawer();
            this.drawerHandle?.close(); // → onClose → reconcileDrawerClosed()
            return;
        }
        const isSheet = isPhoneSheet();
        if (this.resolvePosition() === 'inline' && !isSheet) {
            if (!this.drawerHandle) return;
            this.markDrawerOpen();
            this.drawerHandle.open();
        } else {
            this.openModalDrawer(isSheet);
        }
        // Focus moves into the dialog (its Close button); it comes back to the
        // chip on Escape and on Close.
        this.drawerCloseBtn?.focus({ preventScroll: true });
    }

    private markDrawerOpen(): void {
        this.drawerOpen = true;
        this.shadow.host.setAttribute('data-drawer-open', 'true');
        this.chipEl.setAttribute('aria-expanded', 'true');
    }

    /**
     * An edge drawer (core `.km-drawer` from the chip's edge, with a backdrop) or,
     * on a phone, a full-screen sheet — a core panel session (`drawer-mode="non-modal"`
     * edge drawer) or a modal session (`modal`, every phone sheet).
     */
    private openModalDrawer(isSheet: boolean): void {
        const drawer = this.drawerEl!;
        this.drawerExit?.cancel();
        this.drawerExit = null;
        this.resetDrawerPresentation();
        if (isSheet) {
            drawer.classList.add('km-sheet', 'dz__indicator-drawer--sheet');
        } else {
            drawer.classList.add('km-drawer', `km-drawer--${this.drawerSide()}`);
        }
        this.markDrawerOpen();
        // drawer-mode="non-modal" (default): the page stays usable — core panel
        // session (Escape / outside click / Back). A phone sheet covers the page,
        // so it stays modal in both modes.
        if (!isSheet && this.config.drawerMode !== 'modal') {
            this.drawerSession = startPanelSession(drawer, {
                dismissCallback: (reason) => this.closeModalDrawer(reason),
                trigger: this.chipEl,
                returnFocusTo: this.chipEl,
                initialFocus: this.drawerCloseBtn ?? undefined,
                // A click on the indicator itself (chip, drawer) is not "outside".
                getInsideElements: () => [this],
            });
            return;
        }
        this.drawerSession = startModalSession(drawer, {
            backdrop: !isSheet,
            dismissCallback: () => this.closeModalDrawer(),
            trigger: this.chipEl,
            returnFocusTo: this.chipEl,
            initialFocus: this.drawerCloseBtn ?? undefined,
            shouldFitToVisibleViewport: isSheet,
            logSource: this,
        });
    }

    private closeModalDrawer(reason?: PanelDismissReason): void {
        const drawer = this.drawerEl;
        // The chip shows again first, so the session can give focus back to it
        // (not after a click outside a non-modal drawer: the page took focus).
        this.reconcileDrawerClosed();
        this.endDrawerSession(reason !== 'outside-click');
        if (!drawer || !drawer.classList.contains('km-drawer')) {
            this.resetDrawerPresentation();
            return;
        }
        // The drawer slides back out (core's closing keyframes; instant at motion none).
        drawer.setAttribute('data-closing', '');
        this.drawerExit = animateOut([drawer], {
            className: 'km-drawer--closing',
            afterExitCallback: () => {
                this.drawerExit = null;
                this.resetDrawerPresentation();
            },
        });
    }

    private endDrawerSession(shouldReturnFocus: boolean): void {
        const session = this.drawerSession;
        this.drawerSession = null;
        session?.end({ shouldReturnFocus });
    }

    /** Back to the closed, unclassed drawer. */
    private resetDrawerPresentation(): void {
        const drawer = this.drawerEl;
        if (!drawer) return;
        drawer.removeAttribute('data-closing');
        drawer.classList.remove('km-drawer', 'km-drawer--start', 'km-drawer--end', 'km-drawer--top', 'km-drawer--bottom',
            'km-drawer--closing', 'km-sheet', 'dz__indicator-drawer--sheet');
    }

    /**
     * The core drawer side for the chip's (physical) edge: `right` is the inline
     * end in a left-to-right page and the start in a right-to-left one.
     */
    private drawerSide(): 'start' | 'end' | 'top' | 'bottom' {
        const position = this.resolvePosition();
        if (position === 'top' || position === 'bottom') return position;
        const isRight = position === 'right';
        return isRight !== this.isRtl ? 'end' : 'start';
    }

    /** The drawer closed (any reason): state, host attribute, the chip's aria-expanded. */
    private reconcileDrawerClosed(): void {
        this.drawerOpen = false;
        this.shadow.host.setAttribute('data-drawer-open', 'false');
        if (this.chipEl instanceof HTMLButtonElement) this.chipEl.setAttribute('aria-expanded', 'false');
    }

    /** Detached: close the drawer and leave the overlay tree (the next connect rebuilds it). */
    protected override deactivated(): void {
        this.destroyDrawerHandle();
    }

    protected override destroyCallback(): void {
        this.destroyDrawerHandle();
        super.destroyCallback();
    }
}

/** Every input as a typed property (core usage "Typing the properties", rulebook C-CA-16). */
export interface DropzoneIndicatorElement extends DropzoneIndicatorElementConfig {}

// Convenience re-exports so users writing callbacks have a single import
// path for everything: types + status icons.
export {
    formatFileSize,
    STATUS_ICONS
} from '@keenmate/web-dropzone-core';
export type { LoaderRenderContext, RenderLoadingCallback } from '@keenmate/web-components-core';
export type {
    StatusSurfaceArgs,
    StatusSurfaceCallback,
    StatusSurfaceResult,
    StatusAggregate
} from '@keenmate/web-dropzone-core';
