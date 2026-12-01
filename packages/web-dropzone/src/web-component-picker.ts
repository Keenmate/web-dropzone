/**
 * `<web-dropzone-picker for="<store-id>">` — satellite renderer.
 *
 * The picker is a file selector (card / button / minimal appearance) that
 * pushes files into a separate `<web-dropzone>` store via `addFiles`. It
 * never stores files itself; it only collects them from user interaction
 * (drag-drop, click → native file dialog) and routes them.
 *
 * Its own `disabled` / `readonly` (native semantics, core SPEC §6.4) add to
 * the bound store's: the picker can't add files while either is disabled or
 * read-only; only a disable greys it out.
 *
 * Mode B per-picker upload binding (see ARCHITECTURE.md): if the picker has
 * `uploadFileCallback` and/or `uploadMetadata` JS properties set, those are
 * stamped onto every FileState the picker contributes. The store's upload
 * loop then uses each file's stamped handler instead of the store-level
 * one — so two pickers bound to the same store can route to different
 * endpoints / buckets / tenants while sharing a single queue + list.
 */

import styles from './css/main.css?inline';
import { adoptStyles, setDropActiveState, ICON_CSS, observePageDrag, toBool, toEnum, toFunction, toText, toValue, type InputDef } from '@keenmate/web-components-core';
import {
    SatelliteElement,
    SATELLITE_INPUTS,
    subscribeStoreEvents,
    type SatelliteElementConfig
} from './satellite-base';
import { escapeHtml } from '@keenmate/web-dropzone-core';
import { renderDzIcon } from './row-templates';
import type { DropzoneElement } from './web-component';
import type {
    SelectorAppearance,
    CardSize,
    FileUploadHandler
} from '@keenmate/web-dropzone-core';

const SELECTOR_APPEARANCES = ['card', 'button', 'minimal', 'native'] as const;
const CARD_SIZES = ['minimal', 'compact', 'big'] as const;

/** The prompt icon's NAME (`DEFAULT_ICONS.prompt`, replaceable through the store's `icons` / the page-wide map). */
const DEFAULT_ICON = 'prompt';
/** Id of the card prompt text (scoped to this shadow root) — names the card's file input via `aria-labelledby`. */
const PROMPT_TEXT_ID = 'dz-prompt-text';

/**
 * `<web-dropzone-picker>` inputs. `null` on `accept` / `multiple` / `icon` /
 * `highlight-on-page-drag` means "not set": the bound store's value applies.
 */
const INPUTS: readonly InputDef[] = [
    ...SATELLITE_INPUTS,
    { configKey: 'selectorAppearance', attribute: 'selector-appearance', converter: toEnum(SELECTOR_APPEARANCES, { default: 'card' }), shouldReflect: true, on: 'update', description: 'Selector appearance: card (drop area), button, minimal (icon button) or native (file-input look).' },
    { configKey: 'cardSize', attribute: 'card-size', converter: toEnum(CARD_SIZES, { default: 'compact' }), shouldReflect: true, on: 'update', description: 'Card size for the card appearance.' },
    { configKey: 'accept', attribute: 'accept', converter: toText({ isNullable: true }), shouldReflect: true, on: 'update', description: 'Accepted file types for this picker\'s file dialog. Unset = the bound store\'s `accept` (the store validates every file either way).' },
    { configKey: 'isMultiple', attribute: 'multiple', converter: toBool('tristate'), on: 'update', type: 'boolean | null', description: 'Allow choosing several files in the dialog. Unset = the bound store\'s `multiple`.' },
    { configKey: 'icon', attribute: 'icon', converter: toText({ isNullable: true }), shouldReflect: true, on: 'update', description: 'Prompt icon — markup (starts with `<`, inserted raw — NOT sanitized), a built-in icon name (`check`, `close`, … masked from `--base-icon-<name>`), a name `renderIconCallback` maps, an icon-font class list (`fa-solid fa-upload` → `<i class="dz__icon …">`), or text (an emoji). Unset = the bound store\'s `icon`, else the `prompt` icon (the store `icons` map / the page-wide `window.components.icons` may replace it).' },
    { configKey: 'isDisabled', attribute: 'disabled', converter: toBool('presence'), shouldReflect: true, on: 'update', type: 'boolean', description: 'Disable this picker (like a native control: no clicks / drops, not focusable, greyed). A disabled store disables it too.' },
    { configKey: 'isReadonly', attribute: 'readonly', converter: toBool('presence'), shouldReflect: true, on: 'update', type: 'boolean', description: 'Read-only (like a native control): this picker adds no files, but stays visible and focusable. A read-only store makes it read-only too.' },
    { configKey: 'isFilesInside', attribute: 'files-inside', converter: toBool('default-false'), on: 'update', type: 'boolean', description: 'Files-inside layout: the card slots its light-DOM children (a `<web-dropzone-list nested>`) below the prompt. Set by the store when it mounts the picker itself.' },
    { configKey: 'shouldHighlightOnPageDrag', attribute: 'highlight-on-page-drag', converter: toBool('tristate'), on: 'update', type: 'boolean | null', description: 'Mark the picker drop-active while files are dragged anywhere over the page (`drop-active` attribute + `:state(drop-active)`). Unset = the bound store\'s `highlight-on-page-drag`.' },
    { configKey: 'uploadFileCallback', converter: toFunction(), on: 'none', type: 'FileUploadHandler | null', description: 'Mode B: upload handler stamped onto every file this picker adds (wins over the store\'s `uploadFileCallback` for those files).' },
    { configKey: 'uploadMetadata', converter: toValue(), on: 'none', type: 'Record<string, unknown> | null', description: 'Mode B: metadata stamped onto every file this picker adds (`ctx.uploadMetadata` in the upload handler).' },
];

/** Every `<web-dropzone-picker>` input, keyed by `configKey` (its typed properties). */
export interface DropzonePickerElementConfig extends SatelliteElementConfig {
    selectorAppearance?: SelectorAppearance;
    cardSize?: CardSize;
    accept?: string | null;
    isMultiple?: boolean | null;
    icon?: string | null;
    isDisabled?: boolean;
    isReadonly?: boolean;
    isFilesInside?: boolean;
    shouldHighlightOnPageDrag?: boolean | null;
    uploadFileCallback?: FileUploadHandler | null;
    uploadMetadata?: Record<string, unknown> | null;
}

export class DropzonePickerElement extends SatelliteElement {
    protected static override inputs = INPUTS;
    protected readonly satelliteTagName = 'web-dropzone-picker';
    private shadow: ShadowRoot;
    private container: HTMLElement;
    private inputEl: HTMLInputElement | null = null;
    private dragActive = false;
    private dragCounter = 0;
    /** Unsubscribe from the shared page-drag tracker (set while `highlight-on-page-drag` is live). */
    private unsubscribePageDrag: (() => void) | null = null;
    /** A file drag is over the page (core `observePageDrag`). */
    private isPageDragging = false;
    private isDropActiveState = false;

    constructor() {
        super();
        this.shadow = this.attachShadow({ mode: 'open' });

        // Reuse the store's CSS so picker chrome (`dz__dropzone--card`,
        // `dz__button`, `dz__minimal`) renders identically across both
        // the convenience-form picker (inside <web-dropzone>) and the
        // satellite — one constructed sheet shared by every instance.
        adoptStyles(this.shadow, styles);
        adoptStyles(this.shadow, ICON_CSS);

        this.container = document.createElement('div');
        this.container.className = 'dz__host';
        this.shadow.appendChild(this.container);
    }

    /** An own input changed (core `update()`): re-render. */
    protected override inputsChanged(): void {
        if (this.store) this.render();
    }

    /**
     * The page-wide `window.components.renderIconCallback` / `window.components.icons`
     * changed (core, C-CA-40 / C-CA-42): repaint the prompt icon in place — no re-render, so focus
     * on the picker's control is kept.
     */
    protected override iconsChanged(): void {
        if (!this.store) return;
        const icon = this.renderPromptIcon();
        this.container.querySelectorAll<HTMLElement>('[data-dz-icon]').forEach((slot) => { slot.innerHTML = icon; });
    }

    /** The prompt icon: own `icon` → the store's → the built-in, drawn with the store's icon hook. */
    private renderPromptIcon(): string {
        const storeCfg = this.store!.getOptions();
        return renderDzIcon((this.config.icon as string | null) ?? storeCfg.icon ?? DEFAULT_ICON,
            // The store's icon hook, with the store element as its ctx `element`.
            { host: storeCfg.hostElement ?? this, renderIconCallback: storeCfg.renderIconCallback, icons: storeCfg.icons });
    }

    /** Core reports a flip of the picker's own `disabled`. */
    protected override disabledChanged(): void {
        if (this.store) this.render();
    }

    /**
     * Subscribe to store events that affect the picker's surface — file
     * count changes drive the count badge on the button / minimal variants,
     * so we need to re-render when the underlying selection changes.
     * Card variant doesn't show a badge but still re-renders cheaply
     * (small DOM, debouncing isn't worth the complexity here).
     */
    protected attachStoreSubscriptions(storeEl: DropzoneElement): () => void {
        return subscribeStoreEvents(storeEl, {
            'file-add':   () => this.render(),
            'file-remove': () => this.render(),
            'change':       () => this.render(),
            // Config re-render (e.g. accept / multiple / disabled changed).
            'dz-config-changed': () => this.render()
        });
    }

    protected onStoreReady(): void {
        this.render();
        this.wireDragResetSafetyNet();
    }

    protected override deactivated(): void {
        document.removeEventListener('drop', this.handleDocReset);
        document.removeEventListener('dragend', this.handleDocReset);
        this.dragActive = false;
        this.dragCounter = 0;
        this.reconcilePageDrag();
    }

    /**
     * True while the picker is drop-active (`highlight-on-page-drag` + files are
     * dragged over the page + it accepts drops). Mirrors the `drop-active` attribute
     * / `:state(drop-active)`.
     */
    get isDropActive(): boolean {
        return this.isDropActiveState;
    }

    // ========================================================================
    // RENDERING
    // ========================================================================

    private render(): void {
        if (!this.store) return;

        const appearance = this.resolveSelectorAppearance();
        const cardSize = this.resolveCardSize();
        // Native semantics (core SPEC §6.4): disabled → `disabled` (not
        // focusable); read-only → focusable, `aria-disabled` (adds nothing).
        const controlAttrs = this.isOwnOrStoreDisabled()
            ? 'disabled'
            : this.isAddBlocked() ? 'aria-disabled="true"' : '';
        const isReadonly = !!this.config.isReadonly || !!this.store.getOptions().isReadonly;
        // `disabled` (= can't add) covers readonly too; only a real disable greys the surface.
        const stateClass = this.isOwnOrStoreDisabled()
            ? 'dz__dropzone--disabled'
            : isReadonly ? 'dz__dropzone--readonly' : '';
        const storeCfg = this.store.getOptions();

        const acceptAttr = (this.config.accept as string | null) ?? storeCfg.accept ?? '';
        const multipleAttr = (this.config.isMultiple as boolean | null) ?? storeCfg.isMultiple ?? true;
        const label = this.label('buttons.selectFiles');
        const icon = this.renderPromptIcon();
        const hint = this.label('labels.hint');

        // Card: the hidden input IS the keyboard control — named by the
        // visible prompt text (`aria-labelledby`, an id in this shadow root).
        // Button / minimal / native render their own <button>, so the input
        // leaves the tab order (one tab stop per selector).
        const inputA11yAttrs = appearance === 'card'
            ? `aria-labelledby="${PROMPT_TEXT_ID}"`
            : 'tabindex="-1" aria-hidden="true"';

        const inputHtml = `
            <input type="file"
                class="dz__dropzone-input"
                ${inputA11yAttrs}
                ${multipleAttr ? 'multiple' : ''}
                ${acceptAttr ? `accept="${escapeHtml(acceptAttr)}"` : ''}
                ${controlAttrs}
            >
        `;

        // File count drives the button / minimal count badge — mirrors the
        // legacy in-class renderer so the convenience form (which mounts
        // this satellite internally) keeps its count chip on those selectors.
        const fileCount = this.store.getFiles().length;
        const countBadge = fileCount > 0
            ? `<span class="dz__button-badge">${fileCount}</span>`
            : '';
        const minimalBadge = fileCount > 0
            ? `<span class="dz__minimal-badge">${fileCount}</span>`
            : '';

        let inner = '';
        if (appearance === 'button') {
            inner = `
                <div class="dz__dropzone dz__dropzone--button ${stateClass}">
                    ${inputHtml}
                    <button type="button" class="dz__button" ${controlAttrs}>
                        <span class="dz__button-label">${escapeHtml(label)}</span>
                        ${countBadge}
                    </button>
                </div>
            `;
        } else if (appearance === 'minimal') {
            // Icon-only button: nothing visible names it.
            const ariaLabel = this.label('ariaLabels.prompt');
            inner = `
                <div class="dz__dropzone dz__dropzone--minimal ${stateClass}">
                    ${inputHtml}
                    <button type="button" class="dz__minimal" aria-label="${escapeHtml(ariaLabel)}" ${controlAttrs}>
                        <span class="dz__minimal-icon" data-dz-icon>${icon}</span>
                        ${minimalBadge}
                    </button>
                </div>
            `;
        } else if (appearance === 'native') {
            const noFileText = this.label('labels.noFileChosen');
            const files = this.store.getFiles();
            const labelText = files.length === 0
                ? noFileText
                : files.length === 1
                    ? files[0].name
                    : this.label('labels.filesChosen', { ctx: { count: files.length } });
            inner = `
                <div class="dz__dropzone dz__dropzone--native ${stateClass}">
                    ${inputHtml}
                    <button type="button" class="dz__native-button" ${controlAttrs}>${escapeHtml(label)}</button>
                    <span class="dz__native-label" title="${escapeHtml(labelText)}">${escapeHtml(labelText)}</span>
                </div>
            `;
        } else {
            // card
            const text = this.dragActive
                ? this.label('labels.dragActive')
                : this.label('labels.prompt');
            const hintHtml = hint
                ? `<div class="dz__dropzone-hint">${escapeHtml(hint)}</div>`
                : '';
            const browseBtn = cardSize === 'big'
                ? `<button type="button" class="dz__card-action">${escapeHtml(label)}</button>`
                : '';
            // `files-inside` enables the files-inside layout — the file
            // list satellite slots into the card via the `<slot>` below,
            // and `dz__dropzone--has-files` flips on so the picker's
            // existing CSS (margin between prompt and list) kicks in.
            const insideMode = !!this.config.isFilesInside;
            const hasFiles = insideMode && fileCount > 0;
            const classes = [
                'dz__dropzone',
                'dz__dropzone--card',
                `dz__dropzone--card-${cardSize}`,
                stateClass,
                this.dragActive ? 'dz__dropzone--active' : '',
                insideMode ? 'dz__dropzone--files-inside' : '',
                hasFiles ? 'dz__dropzone--has-files' : ''
            ].filter(Boolean).join(' ');
            const slotHtml = insideMode ? '<slot></slot>' : '';
            inner = `
                <div class="${classes}">
                    ${inputHtml}
                    <div class="dz__dropzone-content">
                        <div class="dz__dropzone-icon" data-dz-icon>${icon}</div>
                        <div class="dz__dropzone-text" id="${PROMPT_TEXT_ID}">${escapeHtml(text)}</div>
                        ${browseBtn}
                        ${hintHtml}
                    </div>
                    ${slotHtml}
                </div>
            `;
        }

        this.container.innerHTML = inner;
        this.inputEl = this.container.querySelector('input.dz__dropzone-input');
        this.attachInteractionHandlers();
        this.reconcilePageDrag();
    }

    // ========================================================================
    // DROP-ACTIVE (highlight-on-page-drag)
    // ========================================================================

    /** Own `highlight-on-page-drag` wins; unset → the bound store's setting. */
    private isPageDragHighlighted(): boolean {
        const own = this.config.shouldHighlightOnPageDrag as boolean | null;
        return own ?? !!this.store?.getOptions().shouldHighlightOnPageDrag;
    }

    /** Join / leave the shared page-drag tracker (one page listener set for every instance). */
    private reconcilePageDrag(): void {
        const shouldTrack = this.isConnected && !!this.store && this.isPageDragHighlighted();
        if (shouldTrack && !this.unsubscribePageDrag) {
            this.unsubscribePageDrag = observePageDrag({
                types: ['Files'],
                onDropActiveChange: (isDragging) => {
                    this.isPageDragging = isDragging;
                    this.reconcileDropActive();
                },
            });
        } else if (!shouldTrack && this.unsubscribePageDrag) {
            this.unsubscribePageDrag();
            this.unsubscribePageDrag = null;
            this.isPageDragging = false;
        }
        this.reconcileDropActive();
    }

    /** Drop-active = tracking + a file drag over the page + the picker accepts drops. */
    private reconcileDropActive(): void {
        const isDropActive = !!this.unsubscribePageDrag && this.isPageDragging && !this.isAddBlocked();
        if (isDropActive === this.isDropActiveState) return;
        this.isDropActiveState = isDropActive;
        setDropActiveState(this, this.internals, isDropActive);
    }

    /**
     * Open the native file dialog, as a click on the picker would. No-op while
     * disabled or before the picker has rendered (not bound to a store yet).
     */
    openFileDialog(): void {
        if (this.isAddBlocked()) return;
        this.inputEl?.click();
    }

    // ========================================================================
    // ATTRIBUTE RESOLUTION
    // ========================================================================

    private resolveSelectorAppearance(): SelectorAppearance {
        return this.config.selectorAppearance as SelectorAppearance;
    }

    private resolveCardSize(): CardSize {
        return this.config.cardSize as CardSize;
    }

    /** Disabled by its own `disabled` or the store's (not counting `readonly`). */
    private isOwnOrStoreDisabled(): boolean {
        return this.isEffectivelyDisabled || !!this.store?.getOptions().isDisabled;
    }

    /** The picker can't add files: disabled, or it / the store is read-only. */
    private isAddBlocked(): boolean {
        return this.isOwnOrStoreDisabled() || !!this.config.isReadonly || !!this.store?.getOptions().isReadonly;
    }

    // ========================================================================
    // INTERACTION
    // ========================================================================

    private attachInteractionHandlers(): void {
        const dropZone = this.container.querySelector('.dz__dropzone') as HTMLElement | null;
        if (!dropZone) return;

        // File picker dialog opens for any click in the drop zone. Stop the
        // `input.change` from bubbling into the same handler twice — we
        // listen to it explicitly below.
        dropZone.addEventListener('click', (e) => {
            const target = e.target as HTMLElement;
            // A click ON the input (pointer, or Enter / Space on the focused
            // read-only card input) opens the dialog unless adding is blocked:
            // cancelling the click cancels the dialog.
            if (target.tagName === 'INPUT') {
                if (this.isAddBlocked()) e.preventDefault();
                return;
            }
            if (this.isAddBlocked()) return;
            this.inputEl?.click();
        });

        if (this.inputEl) {
            this.inputEl.addEventListener('change', () => {
                const files = this.inputEl?.files;
                if (files && files.length > 0) {
                    this.contributeFiles(Array.from(files));
                }
                // Reset the input so the same file can be picked again.
                if (this.inputEl) this.inputEl.value = '';
            });
        }

        // Drag/drop on the picker itself. The card surface visualizes
        // `dragActive`; button + minimal accept drops but don't show the
        // overlay (the existing `--active` modifier is card-only by design).
        dropZone.addEventListener('dragover', (e) => {
            if (this.isAddBlocked()) return;
            e.preventDefault();
            e.stopPropagation();
        });
        // The card highlight is scoped to THIS picker's surface via an
        // enter/leave depth counter (children fire their own enter/leave, so a
        // plain boolean would flicker). Previously the highlight was driven by
        // document-level drag events, which lit up EVERY picker on the page at
        // once — dragging over one bucket highlighted all of them.
        dropZone.addEventListener('dragenter', (e) => {
            if (this.isAddBlocked()) return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.dataTransfer?.types.includes('Files')) return;
            this.dragCounter++;
            this.setDragActive(true);
        });
        dropZone.addEventListener('dragleave', (e) => {
            if (this.isAddBlocked()) return;
            e.stopPropagation();
            this.dragCounter = Math.max(0, this.dragCounter - 1);
            if (this.dragCounter === 0) this.setDragActive(false);
        });
        dropZone.addEventListener('drop', (e) => {
            if (this.isAddBlocked()) return;
            e.preventDefault();
            e.stopPropagation();
            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                this.contributeFiles(Array.from(files));
            }
            this.setDragActive(false);
            this.dragCounter = 0;
        });
    }

    /**
     * Safety net for the per-picker highlight: a drag that ends or is dropped
     * OUTSIDE this picker won't always fire our element-level `dragleave`
     * (browsers are inconsistent when the drag terminates off-target), so reset
     * defensively on any document-level drop / dragend. This does NOT activate
     * the highlight — that is scoped to the picker's own surface (see
     * `attachInteractionHandlers`); activating here is what used to light up
     * every picker on the page at once.
     */
    private wireDragResetSafetyNet(): void {
        document.addEventListener('drop', this.handleDocReset);
        document.addEventListener('dragend', this.handleDocReset);
    }

    private handleDocReset = (): void => {
        this.dragCounter = 0;
        this.setDragActive(false);
    };

    private setDragActive(active: boolean): void {
        if (this.dragActive === active) return;
        this.dragActive = active;
        // Only the card variant visualizes drag state (button / minimal don't).
        if (this.resolveSelectorAppearance() !== 'card') return;
        // Update the live DOM in place rather than re-rendering: rebuilding the
        // drop target mid-drag destroys the element the pointer is over, which
        // breaks the drag sequence and the enter/leave counter.
        const dz = this.container.querySelector('.dz__dropzone--card') as HTMLElement | null;
        if (!dz) { this.render(); return; }
        dz.classList.toggle('dz__dropzone--active', active);
        const textEl = dz.querySelector('.dz__dropzone-text');
        if (textEl) {
            textEl.textContent = active
                ? this.label('labels.dragActive')
                : this.label('labels.prompt');
        }
    }

    /**
     * Push collected files into the bound store, stamping per-picker Mode B
     * routing (uploadFileCallback / uploadMetadata) if either was set on this
     * element. The store applies its own validation, dedupe, and caps —
     * the picker never rejects files itself.
     */
    private contributeFiles(files: File[]): void {
        if (!this.store) return;
        const opts: { uploadFileCallback?: FileUploadHandler; uploadMetadata?: Record<string, unknown> } = {};
        const uploadFileCallback = this.config.uploadFileCallback as FileUploadHandler | null;
        const uploadMetadata = this.config.uploadMetadata as Record<string, unknown> | null;
        if (uploadFileCallback) opts.uploadFileCallback = uploadFileCallback;
        if (uploadMetadata) opts.uploadMetadata = uploadMetadata;
        this.store.addFiles(files, opts);
    }
}

/** Every input as a typed property (core usage "Typing the properties", rulebook C-CA-16). */
export interface DropzonePickerElement extends DropzonePickerElementConfig {}
