/**
 * Shared row templates for the file list — used by both the satellite
 * `<web-dropzone-list>` and the convenience-form renderer inside
 * `<web-dropzone>`. Both surfaces emit identical DOM so the styles in
 * `_file-item.css` (icon box, info column, progress bar wrapper, slot-
 * reserving action button, status icon, remove button) light up in either.
 *
 * Why this module exists: the satellite originally hand-rolled its own
 * row HTML with subtly different class names (`__main` vs `__info`, no
 * `__progress-bar` wrapper, no slot reservation for the action button),
 * which silently dropped most of the styling. Keeping the templates here
 * means future tweaks land in one place and the compiler enforces the
 * shape for both callers.
 *
 * The popover/compact row (`<tr>` with `<td>` cells) is NOT shared — it
 * has a completely different DOM shape and only the convenience form
 * uses it. See `WebDropzone.renderCompactItem`.
 */

import {
    formatFileSize,
    formatPercent,
    getFileTypeCategory,
    getFileIcon,
    isImageFile,
    escapeHtml,
    DEFAULT_ICONS,
    statusIconName,
    rowActionIconName,
    actionForStatus,
    defaultLabel,
    fileStatusLabel,
    fileLabelContext
} from '@keenmate/web-dropzone-core';
import type { FileState, FileItemPart, FileIconOverrides, LabelFn, RowAction, FileStatus } from '@keenmate/web-dropzone-core';
import { renderIcon } from '@keenmate/web-components-core';
import type { RenderIconCallback, RenderIconOptions } from '@keenmate/web-components-core';

/** Who renders an icon: the element (its tag / logger go into the hooks' ctx) + its `renderIconCallback`. */
export interface DzIconOptions {
    /** The component element (`<web-dropzone>`, or the satellite drawing the icon). */
    host?: Element | null;
    /**
     * The instance hook — the store's `renderIconCallback` (a satellite draws
     * with its store's). Unset → core reads `host.renderIconCallback`.
     */
    renderIconCallback?: RenderIconCallback | null;
    /** Extras for the hooks' ctx (`{ file }` on a row button). */
    context?: Readonly<Record<string, unknown>>;
    /**
     * The store's `icons` map (a satellite draws with its store's). Unset →
     * core reads `host.icons`.
     */
    icons?: Readonly<Record<string, string>> | null;
}

/**
 * An icon value or one of the dropzone's icon NAMES (`DEFAULT_ICONS`: `prompt`,
 * `rowRetry`, `statusError`, `filePdf`, …) → HTML, through core's one icon rule
 * (SPEC §12.33, rulebook C-CA-42), first match wins: a value starting with `<`
 * is markup, inserted raw; the store's `icons` map, then the page-wide
 * `window.components.icons` (`'web-dropzone.<name>'`, then `'<name>'`); a core
 * built-in name (`check`, `close`, …) is a `.km-icon` glyph masked from
 * `--base-icon-<name>` (classes `dz__icon dz__icon--<name>`); then the element's
 * `renderIconCallback`, then `window.components.renderIconCallback`; then the
 * dropzone's own Lucide glyph for its names (`DEFAULT_ICONS`); an ASCII class
 * list (`fa-solid fa-upload`) → `<i class="dz__icon fa-solid fa-upload">`;
 * anything else (an emoji) is escaped text. `''` for none. Every root an icon
 * renders in adopts core `ICON_CSS`.
 */
export function renderDzIcon(icon: string | null | undefined, opts: DzIconOptions = {}): string {
    const options: RenderIconOptions = { prefix: 'dz', host: opts.host ?? null, defaults: DEFAULT_ICONS };
    if (opts.context) options.context = opts.context;
    if (opts.renderIconCallback != null) options.renderIconCallback = opts.renderIconCallback;
    if (opts.icons !== undefined) options.icons = opts.icons;
    return renderIcon(icon, options);
}

/** The label key of a row action button (aria-label / tooltip; ctx: `FileLabelContext`). */
export const ACTION_LABEL_KEYS = { pause: 'pauseFile', resume: 'resumeFile', retry: 'retryFile' } as const satisfies Record<RowAction, string>;

/** A row action's accessible name + tooltip (`ariaLabels.<name>` / `tooltips.<name>`). */
export function rowActionTexts(action: RowAction, file: Pick<FileState, 'name' | 'size' | 'type'>, label: LabelFn = defaultLabel): { aria: string; title: string } {
    const name = ACTION_LABEL_KEYS[action];
    const ctx = fileLabelContext(file);
    return {
        aria: label(`ariaLabels.${name}`, { ctx }),
        title: label(`tooltips.${name}`, { ctx })
    };
}

/**
 * The tiny loader inside one item (a row's status pill, the summary icon): the
 * shared loader contract drawn by CSS only (`.dz__loader--inline`, the
 * `--dz-loader-inline-size` token) — no render hook, no `role="status"`; the
 * item carries `aria-busy` instead. Big loading states go through core
 * `renderLoader()` (the indicator chip).
 */
export const INLINE_LOADER = '<span class="dz__loader dz__loader--inline" aria-hidden="true"></span>';

/**
 * Marks an element whose whole content is one named icon (`data-dz-icon-name="statusError"`),
 * so {@link repaintNamedIcons} can redraw it in place.
 */
export const ICON_NAME_ATTR = 'data-dz-icon-name';

/** ` data-dz-icon-name="<name>"` for a status glyph slot ('' while uploading — a loader, no icon). */
export function statusIconNameAttr(status: FileStatus): string {
    return status === 'uploading' ? '' : ` ${ICON_NAME_ATTR}="${statusIconName(status)}"`;
}

/** A status glyph — the inline loader while uploading, else the status icon (`statusPending`, … — {@link renderDzIcon}). */
export function statusGlyph(status: FileStatus, iconOptions?: DzIconOptions): string {
    return status === 'uploading' ? INLINE_LOADER : renderDzIcon(statusIconName(status), iconOptions);
}

/** `aria-busy` for a row root while its file uploads. */
export function busyAttr(file: Pick<FileState, 'status'>): string {
    return file.status === 'uploading' ? ' aria-busy="true"' : '';
}

/** Status pill — glyph + the status name as tooltip / accessible name (`labels`). */
export function renderStatusPill(file: FileState, cls: string, label: LabelFn = defaultLabel, iconOptions?: DzIconOptions): string {
    const statusName = fileStatusLabel(label, file);
    const name = escapeHtml(statusName);
    const aria = escapeHtml(label('ariaLabels.status', { ctx: { status: file.status, statusName } }));
    return `<span class="${cls} ${cls}--${file.status}" title="${name}" aria-label="${aria}" data-status="${file.status}"${statusIconNameAttr(file.status)}>${statusGlyph(file.status, rowIconOptions(file, iconOptions))}</span>`;
}

export { escapeHtml };

/**
 * Item-part visibility check. `parts` is the `itemControls` allowlist:
 * `undefined` means "no allowlist configured" → every part renders (the
 * default). Once set, only parts named in the set render. Parts an appearance
 * doesn't emit are moot — the template just never calls `showPart` for them.
 */
function showPart(parts: ReadonlySet<FileItemPart> | undefined, part: FileItemPart): boolean {
    return !parts || parts.has(part);
}

/**
 * Per-row knobs that vary between the convenience form and the satellite.
 * All optional — sensible defaults make the satellite (which doesn't need
 * the reorder / non-removable concepts yet) a one-argument call.
 */
export interface RowTemplateOptions {
    /**
     * Stamp `data-reorder-bucket="complete"` on the row so the flexbox
     * `order` rule can slide completed rows to the end of the list. Only
     * the convenience form uses this today (config-driven feature); the
     * satellite leaves it false.
     */
    reorderEligible?: boolean;
    /**
     * Whether the user can interactively remove this file. When false the
     * remove button is still rendered (column width stays reserved) but
     * stamped with the `--hidden` modifier (visibility: hidden + inert).
     * Defaults to true — the satellite doesn't expose the
     * `isUploadedFileRemovalAllowed` config yet, so removal is always allowed.
     */
    removable?: boolean;
    /**
     * Render an `<img>` of `file.previewUrl` when present (and the file is
     * an image), else fall back to the file-type emoji. Defaults to false
     * for list / detailed / badges (icon-only by convention) and true for
     * grid (image grid wants thumbnails by default).
     */
    useThumbnail?: boolean;
    /**
     * `itemControls` allowlist of per-row parts to render. `undefined` (the
     * default) renders every part; once set, only the named parts appear.
     * Filtered per-appearance by the templates — tokens an appearance doesn't
     * emit are simply never consulted.
     */
    parts?: ReadonlySet<FileItemPart>;
    /**
     * Consumer icon overrides (`fileIcons` map + `getFileIconCallback`) forwarded
     * to `getFileIcon`; the value it picks is drawn by {@link renderFileIcon}. A full `DropzoneEngineOptions` satisfies this, so callers pass
     * their store config straight through. Absent → built-in category icons.
     */
    iconOverrides?: FileIconOverrides;
    /**
     * Prototype for the `getFileIconCallback` ctx — the store's context base
     * (`controller` / `element` getters), so the per-row ctx inherits them.
     */
    iconContext?: object;
    /**
     * Whether a file has an upload handler (store-level or per-file). A
     * queued (`pending`) file offers Cancel only then — in a plain picker
     * (no handler) every file stays `pending` and there is nothing to cancel.
     */
    hasUploadHandler?: boolean;
    /** `cancel-icon` — the Cancel glyph, read by {@link renderDzIcon} (unset: the `rowCancel` icon). */
    cancelIcon?: string;
    /** `remove-icon` — the Remove glyph, read by {@link renderDzIcon} (unset: the `rowRemove` icon — default the CSS-masked ✕). */
    removeIcon?: string;
    /** Who draws `cancelIcon` / `removeIcon` and the file-type icon (host + `renderIconCallback`); the row's `{ file }` is added to the ctx. */
    iconOptions?: DzIconOptions;
    /** UI-string lookup (the store's `labels`); default: built-in English. */
    label?: LabelFn;
    /** The store's `locale` — the row's file size (unset → page-wide locale → browser). */
    locale?: string | null;
    /**
     * The store is disabled (its `disabled` or a disabled `<fieldset>`): every
     * row button (action / cancel / remove) is rendered `disabled` — no
     * interaction, not focusable (core SPEC §6.4 native semantics).
     */
    isDisabled?: boolean;
}

/**
 * Whether a row offers Cancel: uploading / paused (and `cancelling`, shown
 * disabled), plus queued files when an upload handler will run them.
 */
export function isCancelOffered(file: FileState, hasUploadHandler: boolean): boolean {
    const s = file.status;
    return s === 'uploading' || s === 'paused' || s === 'cancelling' || (s === 'pending' && hasUploadHandler);
}

/** A row button's icon options: the caller's host / hook + `{ file }` in the hooks' ctx. */
function rowIconOptions(file: FileState, opts: DzIconOptions | undefined): DzIconOptions {
    return { ...opts, context: { ...opts?.context, file } };
}

/**
 * Per-row Cancel (⊘) button. Always in the DOM (the slot stays reserved —
 * `--hidden` when there is nothing to cancel); disabled while `cancelling`.
 * `baseClass` is the appearance's action-button class, so it shares that
 * button's styling; `data-dz-action="cancel"` identifies it.
 */
export function renderCancelButton(file: FileState, baseClass: string, opts: RowTemplateOptions = {}): string {
    const offered = isCancelOffered(file, opts.hasUploadHandler ?? false);
    const cls = offered ? `${baseClass} dz__cancel` : `${baseClass} dz__cancel ${baseClass}--hidden`;
    const inert = offered ? '' : ' tabindex="-1" aria-hidden="true"';
    const disabled = file.status === 'cancelling' || opts.isDisabled ? ' disabled' : '';
    const label = opts.label ?? defaultLabel;
    const ctx = fileLabelContext(file);
    const aria = escapeHtml(label('ariaLabels.cancelFile', { ctx }));
    const title = escapeHtml(label('tooltips.cancelFile', { ctx }));
    return `<button type="button" class="${cls}" data-dz-action="cancel" data-file-id="${file.id}" aria-label="${aria}" title="${title}"${inert}${disabled}>${renderDzIcon(opts.cancelIcon || 'rowCancel', rowIconOptions(file, opts.iconOptions))}</button>`;
}

/**
 * Repaint the icons of every rendered row Cancel / Remove button under `root`
 * in place (the page-wide `window.components.renderIconCallback` changed —
 * core `iconsChanged()`, C-CA-40). Only the buttons' content is replaced, so
 * the rows, their scroll position and a focused button survive.
 */
export function repaintRowIcons(
    root: ParentNode,
    findFile: (id: string) => FileState | undefined,
    cancelIcon: string | null | undefined,
    removeIcon: string | null | undefined,
    iconOptions: DzIconOptions
): void {
    root.querySelectorAll<HTMLElement>('button[data-dz-action="cancel"][data-file-id], button[data-dz-action="remove"][data-file-id]').forEach((btn) => {
        const file = findFile(btn.dataset.fileId!);
        if (!file) return;
        const opts = rowIconOptions(file, iconOptions);
        if (btn.dataset.dzAction === 'cancel') {
            btn.innerHTML = renderDzIcon(cancelIcon || 'rowCancel', opts);
        } else {
            const html = renderDzIcon(removeIcon || 'rowRemove', opts);
            btn.toggleAttribute('data-custom-icon', !!html);
            btn.innerHTML = html;
        }
    });
}

/**
 * Repaint every named icon slot under `root` ({@link ICON_NAME_ATTR}: status
 * glyphs, row Pause / Resume / Retry buttons, the summary icon) in place — an
 * icon map or hook changed (core `iconsChanged()`, C-CA-40 / C-CA-42). A slot
 * inside a row gets the row's `{ file }` in the hooks' ctx.
 */
export function repaintNamedIcons(
    root: ParentNode,
    findFile: (id: string) => FileState | undefined,
    iconOptions: DzIconOptions
): void {
    root.querySelectorAll<HTMLElement>(`[${ICON_NAME_ATTR}]`).forEach((el) => {
        const id = el.closest<HTMLElement>('[data-file-id]')?.dataset.fileId;
        const file = id ? findFile(id) : undefined;
        el.innerHTML = renderDzIcon(el.getAttribute(ICON_NAME_ATTR), file ? rowIconOptions(file, iconOptions) : iconOptions);
    });
}

/**
 * Per-row Remove (✕) button — always rendered; `--hidden` (layout kept) when
 * the file isn't user-removable, disabled while `cancelling`. A `remove-icon`
 * (read by {@link renderDzIcon}) replaces the CSS-masked glyph
 * (`data-custom-icon` switches the mask off).
 */
export function renderRemoveButton(file: FileState, baseClass: string, removable = true, icon?: string | null, label: LabelFn = defaultLabel, isDisabled = false, iconOptions?: DzIconOptions): string {
    const html = renderDzIcon(icon || 'rowRemove', rowIconOptions(file, iconOptions));
    const custom = html ? ' data-custom-icon' : '';
    return `<button type="button" ${removeButtonAttrs(file, baseClass, removable, label, isDisabled)}${custom}>${html}</button>`;
}

/**
 * Marks an element whose content is a row's file-type icon (not a thumbnail),
 * so {@link repaintFileIcons} can find it; a thumbnail swap removes it.
 */
export const FILE_ICON_ATTR = 'data-dz-file-icon';

/**
 * A row's file-type icon → HTML. The value comes from `getFileIcon`
 * (`getFileIconCallback` → `fileIcons[<ext>]` → `fileIcons[<category>]` →
 * the built-in inline-SVG icon) and goes through {@link renderDzIcon} like
 * every other icon input: markup raw, a built-in name, the store's /
 * page-wide `renderIconCallback`, an icon-font class list
 * (`fa-solid fa-file-pdf` → `<i class="dz__icon fa-solid fa-file-pdf">`), else
 * text. The hooks' ctx carries the row's `{ file }`.
 */
export function renderFileIcon(file: FileState, opts: RowTemplateOptions = {}): string {
    return renderDzIcon(getFileIcon(file.file, opts.iconOverrides, opts.iconContext), rowIconOptions(file, opts.iconOptions));
}

/** Whether the icon slot shows a thumbnail `<img>` rather than the file-type icon. */
function isThumbnailShown(file: FileState, useThumbnail: boolean): boolean {
    return useThumbnail && !!file.previewUrl;
}

/** ` data-dz-file-icon` when the slot holds the file-type icon, else ''. */
export function fileIconSlotAttr(file: FileState, useThumbnail: boolean): string {
    return isThumbnailShown(file, useThumbnail) ? '' : ` ${FILE_ICON_ATTR}`;
}

/**
 * Inner content for the icon slot — `<img>` when thumbnail mode is on and
 * the file already has a preview URL, else the file-type icon
 * ({@link renderFileIcon}).
 */
export function renderPlaceholderInner(file: FileState, useThumbnail: boolean, opts: RowTemplateOptions = {}): string {
    if (isThumbnailShown(file, useThumbnail)) {
        return `<img src="${escapeHtml(file.previewUrl)}" alt="">`;
    }
    return renderFileIcon(file, opts);
}

/**
 * Repaint every rendered file-type icon under `root` in place (the page-wide
 * `window.components.renderIconCallback` changed — core `iconsChanged()`,
 * C-CA-40). Only slots marked {@link FILE_ICON_ATTR} are touched, so
 * thumbnails, rows, scroll and focus survive.
 */
export function repaintFileIcons(
    root: ParentNode,
    findFile: (id: string) => FileState | undefined,
    opts: Pick<RowTemplateOptions, 'iconOverrides' | 'iconContext' | 'iconOptions'>
): void {
    root.querySelectorAll<HTMLElement>(`[${FILE_ICON_ATTR}]`).forEach((slot) => {
        const id = slot.closest<HTMLElement>('[data-file-id]')?.dataset.fileId;
        const file = id ? findFile(id) : undefined;
        if (file) slot.innerHTML = renderFileIcon(file, opts);
    });
}

/**
 * Per-row action button (pause / resume / retry — see `actionForStatus`).
 * The slot is ALWAYS in the DOM so column widths stay reserved as state
 * transitions. When there's no applicable action (pending / complete) the
 * `--hidden` modifier hides the button visually and drops it from the tab
 * order.
 */
export function renderRowActionButton(file: FileState, baseClass: string, labelFn: LabelFn = defaultLabel, isDisabled = false, iconOptions?: DzIconOptions): string {
    const action = actionForStatus(file.status);
    const hidden = !action;
    const cls = hidden ? `${baseClass} ${baseClass}--hidden` : baseClass;
    const inert = hidden ? ' tabindex="-1" aria-hidden="true"' : '';
    const texts = action ? rowActionTexts(action, file, labelFn) : null;
    const label = texts ? escapeHtml(texts.aria) : '';
    const title = texts ? escapeHtml(texts.title) : '';
    const dataAction = action ?? '';
    const icon = action ? renderDzIcon(rowActionIconName(action), rowIconOptions(file, iconOptions)) : '';
    const iconName = action ? ` ${ICON_NAME_ATTR}="${rowActionIconName(action)}"` : '';
    return `<button type="button" class="${cls}" data-dz-action="row-action" data-row-action="${dataAction}" data-file-id="${file.id}" aria-label="${label}" title="${title}"${iconName}${inert}${isDisabled ? ' disabled' : ''}>${icon}</button>`;
}

/**
 * Text next to a row's progress bar: the percent, or "Cancelling…" while a
 * cancel waits for the upload handler to settle.
 */
export function progressLabel(file: FileState, label: LabelFn = defaultLabel, locale?: string | null): string {
    return file.status === 'cancelling' ? label('messages.cancelling') : formatPercent(file.progress, 1, locale);
}

/**
 * Attribute block for the always-rendered remove button. Hidden buttons
 * stay in the DOM (layout reserved) but are inert.
 */
export function removeButtonAttrs(file: FileState, baseClass: string, removable = true, label: LabelFn = defaultLabel, isDisabled = false): string {
    const cls = removable ? baseClass : `${baseClass} ${baseClass}--hidden`;
    const inert = removable ? '' : ' tabindex="-1" aria-hidden="true"';
    // Disabled while a cancel is waiting for the handler to settle, or while the store is disabled.
    const disabled = file.status === 'cancelling' || isDisabled ? ' disabled' : '';
    return `class="${cls}" data-dz-action="remove" data-file-id="${file.id}" aria-label="${escapeHtml(label('ariaLabels.removeFile', { ctx: fileLabelContext(file) }))}"${inert}${disabled}`;
}

export function renderListItem(file: FileState, opts: RowTemplateOptions = {}): string {
    const reorderAttr = opts.reorderEligible ? ' data-reorder-bucket="complete"' : '';
    const removable = opts.removable !== false;
    const p = opts.parts;
    const label = opts.label ?? defaultLabel;
    return `
        <div class="dz__file-item dz__file-item--list" data-file-id="${file.id}" data-status="${file.status}"${reorderAttr}${busyAttr(file)}>
            ${showPart(p, 'name') ? `<span class="dz__file-item-name">${escapeHtml(file.name)}</span>` : ''}
            ${showPart(p, 'action') ? renderRowActionButton(file, 'dz__file-item-action', label, opts.isDisabled, opts.iconOptions) : ''}
            ${showPart(p, 'cancel') ? renderCancelButton(file, 'dz__file-item-action', opts) : ''}
            ${showPart(p, 'progress') ? `<div class="dz__file-item-progress">${listProgressInner(file, label, opts.locale)}</div>` : ''}
            ${showPart(p, 'status') ? renderStatusPill(file, 'dz__file-item-status', label, opts.iconOptions) : ''}
            ${showPart(p, 'remove') ? renderRemoveButton(file, 'dz__file-item-remove', removable, opts.removeIcon, label, opts.isDisabled, opts.iconOptions) : ''}
        </div>
    `;
}

/**
 * The inside of a list row's `.dz__file-item-progress` block (bar + text) —
 * also what the rolling progress slot restores when its callback goes back
 * to the default.
 */
export function listProgressInner(file: FileState, label: LabelFn = defaultLabel, locale?: string | null): string {
    return `<div class="dz__file-item-progress-bar"><div class="dz__file-item-progress-fill" style="width: ${file.progress}%"></div></div><span class="dz__file-item-progress-text">${escapeHtml(progressLabel(file, label, locale))}</span>`;
}

export function renderDetailedItem(file: FileState, opts: RowTemplateOptions = {}): string {
    const category = getFileTypeCategory(file.file);
    const useThumbnail = opts.useThumbnail ?? false;
    const inner = renderPlaceholderInner(file, useThumbnail, opts);
    const reorderAttr = opts.reorderEligible ? ' data-reorder-bucket="complete"' : '';
    const removable = opts.removable !== false;
    const p = opts.parts;
    const label = opts.label ?? defaultLabel;
    const showSize = showPart(p, 'size');
    const showType = showPart(p, 'type');
    const meta = (showSize || showType) ? `<div class="dz__file-item-meta">
                    ${showSize ? `<span class="dz__file-item-size">${formatFileSize(file.size, opts.locale)}</span>` : ''}
                    ${showType ? `<span class="dz__file-item-type">${escapeHtml(file.type || label('labels.unknownType'))}</span>` : ''}
                </div>` : '';
    return `
        <div class="dz__file-item dz__file-item--detailed" data-file-id="${file.id}" data-status="${file.status}"${reorderAttr}${busyAttr(file)}>
            ${showPart(p, 'icon') ? `<div class="dz__file-item-icon dz__file-item-icon--${category}"${fileIconSlotAttr(file, useThumbnail)}>${inner}</div>` : ''}
            <div class="dz__file-item-info">
                ${showPart(p, 'name') ? `<div class="dz__file-item-name">${escapeHtml(file.name)}</div>` : ''}
                ${meta}
                ${showPart(p, 'progress') ? `<div class="dz__file-item-progress">
                    <div class="dz__file-item-progress-bar">
                        <div class="dz__file-item-progress-fill" style="width: ${file.progress}%"></div>
                    </div>
                    <span class="dz__file-item-progress-text">${escapeHtml(progressLabel(file, label, opts.locale))}</span>
                </div>` : ''}
            </div>
            ${showPart(p, 'action') ? renderRowActionButton(file, 'dz__file-item-action', label, opts.isDisabled, opts.iconOptions) : ''}
            ${showPart(p, 'cancel') ? renderCancelButton(file, 'dz__file-item-action', opts) : ''}
            ${showPart(p, 'status') ? renderStatusPill(file, 'dz__file-item-status', label, opts.iconOptions) : ''}
            ${showPart(p, 'remove') ? renderRemoveButton(file, 'dz__file-item-remove', removable, opts.removeIcon, label, opts.isDisabled, opts.iconOptions) : ''}
        </div>
    `;
}

export function renderGridItem(file: FileState, opts: RowTemplateOptions = {}): string {
    const isImage = isImageFile(file.file);
    const useThumbnail = opts.useThumbnail ?? true;
    const reorderAttr = opts.reorderEligible ? ' data-reorder-bucket="complete"' : '';
    const removable = opts.removable !== false;
    const p = opts.parts;
    const label = opts.label ?? defaultLabel;
    const inner = !showPart(p, 'icon')
        ? ''
        : isImage && useThumbnail && file.previewUrl
            ? `<img src="${escapeHtml(file.previewUrl)}" alt="${escapeHtml(file.name)}" class="dz__preview-item-image">`
            : `<div class="dz__preview-item-placeholder" ${FILE_ICON_ATTR}>${renderFileIcon(file, opts)}</div>`;
    const showName = showPart(p, 'name');
    const showAction = showPart(p, 'action');
    const showCancel = showPart(p, 'cancel');
    const showRemove = showPart(p, 'remove');
    return `
        <div class="dz__preview-item ${isImage ? 'dz__preview-item--image' : ''}" data-file-id="${file.id}" data-status="${file.status}"${reorderAttr}${busyAttr(file)}>
            ${inner}
            <div class="dz__preview-item-scrim" aria-hidden="true"></div>
            ${showName ? `<div class="dz__preview-item-overlay">
                <span class="dz__preview-item-name">${escapeHtml(file.name)}</span>
            </div>` : ''}
            ${showPart(p, 'status') ? renderStatusPill(file, 'dz__preview-item-status', label, opts.iconOptions) : ''}
            ${showPart(p, 'progress') ? `<div class="dz__preview-item-progress-bar">
                <div class="dz__preview-item-progress-fill" style="width: ${file.progress}%"></div>
            </div>` : ''}
            ${(showAction || showCancel || showRemove) ? `<div class="dz__preview-item-hover-actions">
                ${showAction ? renderRowActionButton(file, 'dz__preview-item-action', label, opts.isDisabled, opts.iconOptions) : ''}
                ${showCancel ? renderCancelButton(file, 'dz__preview-item-action', opts) : ''}
                ${showRemove ? renderRemoveButton(file, 'dz__preview-item-remove', removable, opts.removeIcon, label, opts.isDisabled, opts.iconOptions) : ''}
            </div>` : ''}
        </div>
    `;
}

export function renderBadgeItem(file: FileState, opts: RowTemplateOptions = {}): string {
    const statusClass = file.status !== 'pending' ? `dz__badge--${file.status}` : '';
    const useThumbnail = opts.useThumbnail ?? false;
    const inner = renderPlaceholderInner(file, useThumbnail, opts);
    const reorderAttr = opts.reorderEligible ? ' data-reorder-bucket="complete"' : '';
    const removable = opts.removable !== false;
    const p = opts.parts;
    const label = opts.label ?? defaultLabel;
    return `
        <span class="dz__badge ${statusClass}" data-file-id="${file.id}" data-status="${file.status}"${reorderAttr}${busyAttr(file)}>
            <span class="dz__badge-text" title="${escapeHtml(file.name)}">
                ${showPart(p, 'icon') ? `<span class="dz__badge-icon"${fileIconSlotAttr(file, useThumbnail)}>${inner}</span>` : ''}
                ${showPart(p, 'name') ? `<span class="dz__badge-name">${escapeHtml(file.name)}</span>` : ''}
                ${showPart(p, 'action') ? renderRowActionButton(file, 'dz__badge-action', label, opts.isDisabled, opts.iconOptions) : ''}
                ${showPart(p, 'cancel') ? renderCancelButton(file, 'dz__badge-action', opts) : ''}
                ${showPart(p, 'status') ? renderStatusPill(file, 'dz__badge-status', label, opts.iconOptions) : ''}
            </span>
            ${showPart(p, 'remove') ? renderRemoveButton(file, 'dz__badge-remove', removable, opts.removeIcon, label, opts.isDisabled, opts.iconOptions) : ''}
        </span>
    `;
}
