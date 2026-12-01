/**
 * DropzoneEngine — the non-rendering store behind `<web-dropzone>`.
 *
 * File state, the validation / add pipeline, the upload worker pool, the
 * status / progress mutator, reorder timers, persisted-state load / save and
 * the overall-progress aggregate. No DOM. `WebDropzone` (the renderer)
 * extends it and overrides the protected lifecycle hooks.
 *
 * Interaction model (web-components-core SPEC §12.5): the engine REPORTS,
 * the element EMITS. Every happening goes through `dispatchEngineEvent(name, detail)`:
 * the renderer's `onEngineEvent` hook reacts first (DOM patches), then the
 * host's `dispatchEngineEvent` (`<web-dropzone>` → `this.emit()`: the `on*` twin + a
 * non-composed DOM event on the host). A standalone engine (no host) attaches
 * its own context and dispatches the same non-composed events on its
 * `element`. Every callback gets ONE ctx built by `ctx()` / `contextBase`,
 * carrying `controller` + `element` non-enumerably.
 *
 * The class stays exported for standalone / headless use; `<web-dropzone>`
 * never exposes it — the public API is `el.controller` (`DropzoneController`).
 */

import { fileLogger, initLogger, uiLogger } from './logger';
import { announce, createFrameScheduler, createStateStore, createThrottle, dispatch, runBeforeCallback, withComponentContext, type FrameScheduler, type StateStore, type Throttle } from '@keenmate/web-components-core';
import { createDropzoneController, type DropzoneController } from './controller';
import { createLabelFn, fileLabelContext, labelTemplate, type BoundLabelFn, type DropzoneLabelKey, type LabelFn, type LabelParams } from './labels';
import { runAction, type ActionSource } from '@keenmate/web-components-core/actions';
import type {
    DropzoneAction,
    DropzoneActionContext,
    DropzoneActionEventDetail,
    DropzoneActionItem,
    DropzoneContext,
    DropzoneEngineEventName,
    DropzoneCallbackContext,
    DropzoneRenderContext,
    EngineEventDetail,
    FileUploadContext
} from './interaction';
import {
    validateFile as validateFilePure,
    dedupeKeyFor,
    createFileState
} from './file-pipeline';
import type {
    DropzoneEngineOptions,
    DedupeMode,
    FileState,
    RejectedFile,
    AddFilesOptions,
    DropzoneState,
    OverallProgress,
    FileCancelResult,
    FileUploadResult,
    FileCountLabelContext,
    CountLimitLabelContext,
    SizeLimitLabelContext,
    RejectedFileLabelContext,
    UploadResultLabelContext
} from './types';
// Module-level pure helpers + DEFAULT_CONFIG live in `./dropzone-shared`
// so both core and renderer can import them without circular dependencies.
import {
    formatFileSize,
    isImageFile,
    createImagePreview,
    generateFileId,
    DEFAULT_CONFIG
} from './dropzone-shared';

/** Statuses a cancel applies to (a `cancelling` file joins its running cancel). */
const CANCELLABLE: ReadonlySet<FileState['status']> = new Set(['uploading', 'pending', 'paused']);

/** Sentinel: an upload attempt was detached by a cancel that timed out. */
/** The options a render callback's ctx reflects (`labels`, `isReadonly`, `isDisabled`) or that change its strings. */
const RENDER_CONTEXT_KEYS = ['labels', 'locale', 'translateCallback', 'isReadonly', 'isDisabled'] as const;

const DETACHED: unique symbol = Symbol('detached');

/**
 * The host an engine reports to — `<web-dropzone>` passes itself, its
 * controller getter and a `dispatchEngineEvent` that routes to `emit()`.
 */
export interface DropzoneEngineHost {
    /** The host element — `element` on every ctx / event detail. */
    element: HTMLElement;
    /** The public facade — `controller` on every ctx / event detail. */
    getController(): DropzoneController;
    /** Emit a public event (the element attaches the context). */
    dispatchEngineEvent<K extends DropzoneEngineEventName>(name: K, detail: EngineEventDetail<K>): void;
    /**
     * The persisted-UI-state handle (core `createStateStore()`, SPEC §12.17),
     * made by the element on itself so it outlives a store rebuild. Without a
     * host the engine makes its own on `element`.
     */
    stateStore?: StateStore<DropzoneState>;
}

/**
 * One button activation for {@link DropzoneEngine.activateAction} — what a
 * renderer (the store, a satellite, a headless UI) passes when its button is
 * clicked.
 */
export interface DropzoneActionRequest {
    /** The built-in action. */
    action: DropzoneAction;
    /** The row's file id — row actions (`remove`, `cancel`, `pause`, `resume`, `retry`). */
    fileId?: string;
    /** Where it was triggered — `'row-toolbar'` for row buttons, `'toolbar'` for bulk ones. */
    source: ActionSource;
    /** The clicked button. */
    triggerElement?: HTMLElement;
    /** The click / keydown that triggered it. */
    sourceEvent?: Event;
    /**
     * Replaces the engine's built-in for this activation (a renderer-only
     * behaviour, e.g. `add-more` opening the file dialog). Runs in the
     * built-in slot: after `beforeActionCallback` and the item's `onClick`.
     */
    runBuiltIn?: (detail: DropzoneActionEventDetail) => void | Promise<void>;
}

/** The label key of each action's item text (row actions get a `FileLabelContext`). */
const ACTION_TEXT_KEYS = {
    'remove': 'ariaLabels.removeFile',
    'cancel': 'ariaLabels.cancelFile',
    'pause': 'ariaLabels.pauseFile',
    'resume': 'ariaLabels.resumeFile',
    'retry': 'ariaLabels.retryFile',
    'pause-all': 'buttons.pauseAll',
    'resume-all': 'buttons.resumeAll',
    'cancel-all': 'buttons.cancelAll',
    'retry-all': 'buttons.retryAll',
    'clear': 'buttons.clearAll',
    'add-more': 'buttons.addMore'
} as const satisfies Record<DropzoneAction, DropzoneLabelKey>;

/**
 * Non-rendering store. `WebDropzone` extends this and adds DOM rendering.
 *
 * The class is left non-abstract because users can construct it directly
 * for headless / mode-3 scenarios where they own all rendering. In that
 * case the protected hooks below stay as their no-op defaults, the engine
 * is its own controller (`engine.controller`), and events dispatch on
 * `element`.
 */
export class DropzoneEngine {
    // ========================================================================
    // CORE STATE (data + pipelines, no DOM)
    // ========================================================================
    protected element: HTMLElement;
    protected config: DropzoneEngineOptions;
    protected files: FileState[] = [];

    // ---- Upload pipeline state — only relevant when `uploadFileCallback`
    //      (Mode A store-level) or `FileState.uploadFileCallback` (Mode B
    //      per-file) is set. ------------------------------------------------
    /** AbortController per in-flight upload, used by pause/cancel/remove. */
    protected controllers = new Map<string, AbortController>();
    /** File IDs the user paused. A paused file aborts its handler and stays
     *  out of the worker pool's pending pickup. resumeFile() removes the
     *  entry and re-queues. */
    protected pausedIds = new Set<string>();
    /** Set of file IDs currently claimed by a worker. Prevents two workers
     *  from racing onto the same file when the queue is mid-drain. */
    protected activeIds = new Set<string>();
    /** Wake-ups for files sleeping in an auto-retry backoff (see `sleepBackoff`). */
    protected backoffWakers = new Map<string, () => void>();
    /**
     * The handler attempt in flight per file: its AbortController, a promise
     * settling when the handler settles (either way), and `detach()` — which
     * ends the attempt's run at once (a cancel that timed out), freeing the
     * concurrency slot and making any later result stale.
     */
    protected attempts = new Map<string, { ctrl: AbortController; settled: Promise<void>; detach: () => void }>();
    /** Cancels in progress per file — repeated `cancelFile` calls join them. */
    protected cancels = new Map<string, Promise<FileCancelResult | null>>();
    /** Set by `destroy()`: the queue stops, late handler results and timers
     *  are ignored, and no further events are emitted. */
    protected isDestroyed = false;
    /** True while the worker pool is draining (at least one worker alive). */
    protected isDrainingQueue = false;
    /** Number of live upload workers. uploadAll() tops this up to
     *  `config.concurrency` so a re-entrant call (retryAll's loop, files added
     *  mid-drain) refills idle slots instead of waiting for a busy worker. */
    protected activeWorkerCount = 0;
    /** Settles when the current drain's last worker exits — what every
     *  uploadAll() call made during that drain resolves with. */
    private drainPromise: Promise<void> | null = null;
    private settleDrain: ((error?: unknown) => void) | null = null;
    private drainError: unknown = undefined;
    /** Files a worker picked up during the current drain — counted for the "upload complete" announcement. */
    private drainFileIds = new Set<string>();
    /** Pending reorder timers per file id, used to delay the visual move of
     *  a row from the "unresolved" bucket to the "complete" bucket (see
     *  `sinkCompletedDelay`). A file with a pending timer is NOT yet
     *  reorder-eligible — the timer firing IS the eligibility signal.
     *  Cancelled if the file un-completes (retry) or is removed before
     *  the timer fires. */
    protected reorderTimers = new Map<string, number>();

    // ---- Progress throttling ---------------------------------------------
    /**
     * Per-file progress throttling: one core leading + trailing
     * `createThrottle` per file (made with the `progressThrottle` window it
     * was created for — remade when that changes). The latest value waits in
     * `latestProgress`; the trailing run flushes it, so the final value (e.g.
     * 100%) is never dropped. See `progressThrottle` config.
     */
    protected progressThrottles: Map<string, { ms: number; throttle: Throttle }> = new Map();
    protected latestProgress: Map<string, number> = new Map();

    // ---- Coalesced files-change event state ------------------------------
    /**
     * Any granular emit (`file-add` / `file-remove` / `file-progress` /
     * `file-status-change`) marks the file id dirty and schedules an rAF;
     * the rAF dispatches a single `files-change` with the current snapshot.
     * Mode-3 / reactive consumers subscribe to this one event instead of the
     * four granular ones to get one diff per frame.
     */
    protected dirtyFileIds: Set<string> = new Set();
    protected readonly filesChangedFrame: FrameScheduler = createFrameScheduler(() => {
        const changedIds = Array.from(this.dirtyFileIds);
        this.dirtyFileIds.clear();
        this.dispatchEngineEvent('files-change', { changedIds, files: this.getFiles() });
    });

    // ---- Interaction model -----------------------------------------------
    /** The host this engine reports to (`<web-dropzone>`); null when standalone. */
    protected readonly host: DropzoneEngineHost | null;
    /** Standalone only: the engine's own facade (`createDropzoneController(() => this)`). */
    private ownController: DropzoneController | null = null;
    /**
     * Prototype for hot-path ctx objects (per-row icon / per-file validation):
     * `controller` / `element` as getters, so a ctx built with
     * `Object.create(contextBase)` inherits them (non-enumerable, one
     * allocation per ctx).
     */
    readonly contextBase: DropzoneContext;
    /** {@link contextBase} plus `labels` (read live) for a hot-path callback ctx (`validateCallback`). */
    readonly callbackContextBase: DropzoneCallbackContext;
    /**
     * {@link callbackContextBase} plus the render values (`isReadonly`,
     * `isDisabled` — read live) for a hot-path RENDER ctx (`getFileIconCallback`).
     */
    readonly renderContextBase: DropzoneRenderContext;
    /**
     * Bumped when a value a render callback receives changes (`labels`,
     * `locale`, `translateCallback`, the page-wide locale, `isReadonly`,
     * `isDisabled`): the renderer re-runs the callbacks it would otherwise
     * reuse (an element row returned by `renderFileItemCallback`).
     */
    protected renderContextVersion = 0;

    /**
     * UI-string lookup over `config.labels` (per-key overrides → built-in
     * English) — `label('ariaLabels.cancelFile', { name })`. Reads the live config, so a
     * `labels` change applies on the next render.
     */
    readonly label: BoundLabelFn = createLabelFn(
        () => this.config.labels,
        () => this.config.hostElement ?? this.element,
        () => this.config.translateCallback,
        () => this.config.locale
    );

    constructor(element: HTMLElement, options: DropzoneEngineOptions = {}, host?: DropzoneEngineHost) {
        this.element = element;
        this.config = { ...DEFAULT_CONFIG, ...options };
        this.host = host ?? null;
        const engine = this;
        this.contextBase = Object.create(Object.prototype, {
            controller: { get: () => engine.controller },
            element: { get: () => engine.contextElement }
        }) as DropzoneContext;
        this.callbackContextBase = Object.create(this.contextBase, {
            labels: { get: () => engine.label.view }
        }) as DropzoneCallbackContext;
        this.renderContextBase = Object.create(this.callbackContextBase, {
            isReadonly: { get: () => !!engine.config.isReadonly },
            isDisabled: { get: () => !!engine.config.isDisabled }
        }) as DropzoneRenderContext;
        initLogger.debug('DropzoneEngine initialized', { config: this.config });
    }

    /** The public facade every ctx / event detail carries. */
    get controller(): DropzoneController {
        if (this.host) return this.host.getController();
        return (this.ownController ??= createDropzoneController(() => this));
    }

    /** `element` on every ctx / event detail — the host, or `element` when standalone. */
    protected get contextElement(): HTMLElement {
        return this.host?.element ?? this.element;
    }

    /** Attach `controller` + `element` (non-enumerable) to a callback ctx, in place. */
    ctx<T extends object>(fields: T): T & DropzoneContext {
        return withComponentContext(fields, this.controller, this.contextElement);
    }

    /**
     * A (non-render) CALLBACK's ctx: {@link ctx} plus `labels` (the label lookup
     * as a core `LabelsView`) — `before*Callback`s, `uploadFileCallback`. Event
     * details stay {@link ctx}.
     */
    callbackCtx<T extends object>(fields: T): T & DropzoneCallbackContext {
        return this.ctx(Object.assign(fields, { labels: this.label.view }));
    }

    /**
     * A RENDER callback's ctx: {@link callbackCtx} plus `isReadonly` and
     * `isDisabled` (the effective state).
     */
    renderCtx<T extends object>(fields: T): T & DropzoneRenderContext {
        return this.callbackCtx(Object.assign(fields, {
            isReadonly: !!this.config.isReadonly,
            isDisabled: !!this.config.isDisabled
        }));
    }

    /**
     * The page-wide labels / locale changed (core `localeChanged()`): re-render
     * in place with the same config — the labels resolve the new strings and
     * the render callbacks re-run.
     */
    refreshLabels(): void {
        this.renderContextVersion++;
        this.setOptions({});
    }

    /**
     * Report a happening: the renderer's {@link onEngineEvent} reacts first,
     * then the host emits it (or, standalone, a non-composed `CustomEvent`
     * with the context attached is dispatched on `element`).
     */
    protected dispatchEngineEvent<K extends DropzoneEngineEventName>(name: K, detail: EngineEventDetail<K>): void {
        // A destroyed store is silent: late handler results, timers and
        // previews resolving after teardown must not reach the host.
        if (this.isDestroyed) return;
        this.onEngineEvent(name, detail);
        if (this.host) this.host.dispatchEngineEvent(name, detail);
        else dispatch(this.element, name, this.ctx(detail as object));
    }

    /** Renderer hook — react to an engine happening before it is emitted. */
    protected onEngineEvent<K extends DropzoneEngineEventName>(_name: K, _detail: EngineEventDetail<K>): void { /* renderer override */ }

    /** Renderer hook — `setOptions` re-rendered; refresh aggregate surfaces. */
    protected onConfigApplied(): void { /* renderer override */ }

    // ========================================================================
    // PROTECTED RENDERER LIFECYCLE HOOKS
    //
    // Only structural / lifecycle hooks live here. State-driven updates
    // (per-file patches, popover refresh, summary / selector badge / overall
    // progress) flow through `dispatchEngineEvent()` → the renderer's `onEngineEvent`
    // hook (`file-progress`, `file-status-change`, `file-update`,
    // `file-add`, `file-remove`, `change`) and `onConfigApplied`.
    //
    // Empty defaults so `DropzoneEngine` is usable on its own (headless / mode-3
    // scenarios); `WebDropzone` overrides each lifecycle hook with the
    // matching DOM logic.
    // ========================================================================

    /** Initial render. Called from `setOptions`'s rebuild path. */
    protected render(): void { /* renderer override */ }

    /** Rebuild the inline file list area (or files-inside container).
     *  Called after add / remove / clear so the row set is recreated
     *  fresh — per-tick updates fly through `file-progress` /
     *  `file-status-change` instead. */
    protected renderFileList(): void { /* renderer override */ }

    /** Apply a reorder-timer payload to the renderer (move the row's
     *  bucket dataset, re-sort popover, re-render capped list). Called
     *  from `scheduleReorder`'s `apply()` callback. Kept as a hook (rather
     *  than an event) because it's purely internal coordination — no
     *  consumer-facing reason to surface it. */
    protected reconcileRowOrder(
        _id: string,
        _becomingComplete: boolean
    ): void { /* renderer override */ }

    /** Subscribe / re-subscribe to drag events on the (configurable)
     *  overlay target. */
    protected setupOverlayTarget(): void { /* renderer override */ }

    /** Tear down the overlay listeners + remove any live overlay node. */
    protected cleanupOverlay(): void { /* renderer override */ }

    /** Detach drag / drop / click / input listeners. */
    protected detachEventListeners(): void { /* renderer override */ }

    /** Attach drag / drop / click / input listeners. The renderer also
     *  switches its `onEngineEvent` reactions on here so the in-class DOM
     *  stays in sync with state mutations. */
    protected attachEventListeners(): void { /* renderer override */ }

    // ========================================================================
    // PUBLIC READ API
    // ========================================================================

    /**
     * Get all current files
     */
    getFiles(): FileState[] {
        return [...this.files];
    }

    /**
     * Always `true` on a live engine — the controller facade reads it (and
     * answers `false` while the element has no engine yet / any more).
     */
    get isReady(): boolean {
        return true;
    }

    /**
     * `true` while any file is `pending`, `uploading`, `paused` or
     * `cancelling` — work that leaving the page would lose. Guard
     * navigation with it (an app `beforeunload` listener, an SPA router guard).
     */
    get hasActiveUploads(): boolean {
        return this.files.some(f =>
            f.status === 'pending' || f.status === 'uploading' || f.status === 'paused' || f.status === 'cancelling');
    }

    /**
     * The merged options (engine defaults + the constructor options + every
     * `setOptions()` since), read-only. Replaced, never mutated, by
     * `setOptions()` — re-read it after a change.
     */
    getOptions(): Readonly<DropzoneEngineOptions> {
        return this.config;
    }

    /** The file with this id, or `null`. */
    getFileById(id: string): FileState | null {
        return this.files.find(f => f.id === id) ?? null;
    }

    /**
     * Add files programmatically. The optional `opts` (Mode B — see
     * ARCHITECTURE.md) carries per-file routing the contributing picker
     * wants stamped onto each new FileState: `uploadFileCallback` overrides
     * the store-level handler for these specific files, `uploadMetadata`
     * is handed to the handler via `FileUploadContext.uploadMetadata`.
     * Omit `opts` for Mode A — files inherit the store's handler.
     */
    addFiles(fileList: FileList | File[], opts?: AddFilesOptions): Promise<void> {
        const files = Array.from(fileList);
        return this.processFiles(files, opts);
    }

    /**
     * Remove one file by ID — `removeFiles([id], opts)`.
     */
    removeFile(id: string, opts?: { shouldConfirm?: boolean }): Promise<void> {
        return this.removeFiles([id], opts);
    }

    /**
     * Remove files by ID (the pair of `addFiles`). Pass `{ shouldConfirm: true }` to
     * run the `beforeFilesRemoveCallback` gate ONCE with every file being
     * removed — `false` cancels the whole batch silently. Default (no opts)
     * skips the gate, matching the "programmatic calls are intentional"
     * stance. Unknown ids are ignored. Fires `file-remove` (+ `file-delete`
     * when the file has server-side state) per file, then one `change`.
     */
    async removeFiles(ids: readonly string[], opts?: { shouldConfirm?: boolean }): Promise<void> {
        const wanted = new Set(ids);
        const targets = this.files.filter(f => wanted.has(f.id));
        if (targets.length === 0) return;

        if (opts?.shouldConfirm && this.config.beforeFilesRemoveCallback) {
            const gate = await runBeforeCallback(
                this.config.beforeFilesRemoveCallback,
                this.callbackCtx({ files: targets, allFiles: this.getFiles() }),
                'beforeFilesRemoveCallback'
            );
            if (gate.isRejected) return;
        }

        // Remove on a running file = cancel, then remove: its handler gets
        // the signal and up to `cancelTimeout` to settle (the row shows
        // `cancelling`). Nothing running → no wait, the removal is synchronous.
        const running = this.files.filter(f =>
            wanted.has(f.id) && (f.status === 'uploading' || f.status === 'cancelling'));
        if (running.length > 0) await Promise.all(running.map(f => this.runCancel(f.id)));

        // The async steps may have run while other code paths mutated
        // `this.files` — dropFiles re-resolves the ids.
        const present = new Set(this.files.map(f => f.id));
        const removed = targets.filter(f => present.has(f.id));
        this.dropFiles(ids);

        // `{ shouldConfirm: true }` = a user removal (row ✕, Clear all) — say it.
        if (opts?.shouldConfirm) this.announceParts(removed.map(f => this.announceLabel('ariaLabels.announceRemoved', { ctx: fileLabelContext(f) })));
    }

    /**
     * Remove every file synchronously, aborting any upload (handlers get
     * their signal; no cancel timeout is waited for). Reports it like a
     * removal — `file-remove` (+ `file-delete`) per file and one `change`.
     * For teardown paths that can't wait: the element's mode-flip rebuild.
     */
    dropAllFiles(): void {
        this.dropFiles(this.files.map(f => f.id));
    }

    /** Synchronous removal core shared by `removeFiles` / `dropAllFiles`. */
    protected dropFiles(ids: readonly string[]): void {
        const wanted = new Set(ids);
        const removed = this.files.filter(f => wanted.has(f.id));
        if (removed.length === 0) return;
        for (const file of removed) this.releaseFile(file.id);
        this.files = this.files.filter(f => !wanted.has(f.id));

        fileLogger.debug('Files removed', { count: removed.length, ids: removed.map(f => f.id) });

        // file-delete fires on top of file-remove whenever the file has
        // server-side state worth cleaning up — completed files (server has
        // the full blob) OR any file whose handler stashed metadata via
        // setMetadata (e.g. a tus.io session URL from a partial upload). The
        // renderer reacts to file-remove (drops cached row element) and to
        // change (refreshes summary / selector badge / overall progress).
        for (const file of removed) {
            this.dispatchRemoveEvent(file);
            if (this.hasServerSideState(file)) this.dispatchDeleteEvent(file);
        }
        this.dispatchChangeEvent();

        // Re-render the row set — per-tick updates flow through events,
        // but add / remove / clear still rebuild the inline list.
        this.renderFileList();
    }

    /**
     * Drop every per-file runtime resource for a file that is leaving the
     * list: abort its in-flight upload, forget pause state, cancel its
     * reorder + progress-throttle timers. The FileState itself is spliced by
     * the caller.
     */
    protected releaseFile(id: string): void {
        // Clearing pausedIds first prevents the run path's catch branch from
        // flipping the (already-removed) file to 'paused'.
        this.pausedIds.delete(id);
        this.controllers.get(id)?.abort();
        this.controllers.delete(id);
        this.attempts.get(id)?.detach();
        this.attempts.delete(id);
        this.activeIds.delete(id);
        this.wakeBackoff(id);
        const pendingReorder = this.reorderTimers.get(id);
        if (pendingReorder !== undefined) {
            clearTimeout(pendingReorder);
            this.reorderTimers.delete(id);
        }
        this.clearThrottlePending(id);
        this.progressThrottles.delete(id);
    }

    /**
     * Decide whether this file has server-side state that the app should
     * clean up on removal. Either:
     *   - the upload finished (server holds the full blob), OR
     *   - the handler stashed metadata via ctx.setMetadata — implying it
     *     learned a session URL / upload-id during a partial attempt, even
     *     if the upload itself never completed (pause-then-remove flow).
     */
    protected hasServerSideState(file: FileState): boolean {
        if (file.status === 'complete') return true;
        return !!file.metadata && Object.keys(file.metadata).length > 0;
    }

    /**
     * Remove every file — `removeFiles(<all ids>, opts)`. Same gate semantics.
     */
    clear(opts?: { shouldConfirm?: boolean }): Promise<void> {
        return this.removeFiles(this.files.map(f => f.id), opts);
    }

    // ========================================================================
    // ACTIONS (core `/actions`, SPEC §12.12)
    // ========================================================================

    /** Bulk action items, one per action (the busy guard is per item). */
    private readonly bulkActionItems = new Map<DropzoneAction, DropzoneActionItem>();
    /** Row action items, one per (file, action) — a pending remove of one row never blocks another. */
    private readonly rowActionItems = new WeakMap<FileState, Map<DropzoneAction, DropzoneActionItem>>();

    private actionItemFor(action: DropzoneAction, file: FileState | undefined): DropzoneActionItem {
        const cache = file
            ? (this.rowActionItems.get(file) ?? this.rowActionItems.set(file, new Map()).get(file)!)
            : this.bulkActionItems;
        let item = cache.get(action);
        if (!item) cache.set(action, item = { action });
        // Same object every time (the busy key); the text follows the current labels.
        item.text = this.label(ACTION_TEXT_KEYS[action], file ? { ctx: fileLabelContext(file) } : undefined);
        return item;
    }

    /**
     * Activate a dropzone button through core `runAction`:
     * `beforeActionCallback` (`false` cancels everything) → the item's
     * `onClick` → the built-in (which still asks its own gate —
     * `beforeFilesRemoveCallback`, `beforeFilesCancelCallback`) → the
     * `action` event (a notification after the fact: `files` is the state the
     * built-in left). Nothing runs while the store is disabled, nor a row
     * action on a file that is gone / cancelling, nor `remove` / `clear`
     * while read-only. Resolves `true` when the action ran (not cancelled).
     */
    activateAction(request: DropzoneActionRequest): Promise<boolean> {
        if (this.isDestroyed || this.config.isDisabled) return Promise.resolve(false);
        const { action, fileId } = request;
        const file = fileId !== undefined ? this.files.find(f => f.id === fileId) : undefined;
        if (fileId !== undefined && (!file || file.status === 'cancelling')) return Promise.resolve(false);
        if ((action === 'remove' || action === 'clear') && this.config.isReadonly) return Promise.resolve(false);

        const item = this.actionItemFor(action, file);
        const detail = this.ctx({
            ...(file ? { file } : {}),
            files: this.getFiles(),
            action,
            item,
            source: request.source,
            ...(request.sourceEvent ? { sourceEvent: request.sourceEvent } : {}),
            ...(request.triggerElement ? { triggerElement: request.triggerElement } : {}),
            // Built-in buttons carry only internal data-* (data-dz-action, data-file-id).
            dataset: {}
        }) as DropzoneActionEventDetail;

        return runAction<DropzoneActionContext, DropzoneAction>({
            detail,
            beforeActionCallback: this.config.beforeActionCallback ?? undefined,
            runBuiltIn: (d) => {
                // An async beforeActionCallback may outlive the store (a rebuild / destroy).
                if (this.isDestroyed) return;
                return request.runBuiltIn ? request.runBuiltIn(d) : this.runBuiltInAction(d.action, d.file?.id);
            },
            dispatchAction: (d) => {
                d.files = this.getFiles();
                this.dispatchEngineEvent('action', d);
            }
        });
    }

    /** The built-in behaviour of each action (`add-more` has none in a headless store). */
    protected runBuiltInAction(action: DropzoneAction | 'custom', id: string | undefined): void | Promise<void> {
        switch (action) {
            case 'remove': return id !== undefined ? this.removeFile(id, { shouldConfirm: true }) : undefined;
            case 'cancel': return id !== undefined ? this.cancelFile(id) : undefined; // asks beforeFilesCancelCallback
            case 'pause': if (id !== undefined) this.pauseFile(id); return;
            case 'resume': return id !== undefined ? this.resumeFile(id) : undefined;
            case 'retry': if (id !== undefined) this.retryFile(id); return;
            case 'pause-all': this.pauseAll(); return;
            case 'resume-all': return this.resumeAll();
            case 'cancel-all': return this.cancelAll();
            case 'retry-all': this.retryAll(); return;
            case 'clear': return this.clear({ shouldConfirm: true });
            default: return;
        }
    }

    /**
     * Merge `partial` into the current options and apply it in place: re-renders
     * the component, re-binds event listeners, and re-applies the file list /
     * summary / hidden inputs against the new options (files and drag / popover
     * state survive). Every option applies in place — nothing needs a new engine.
     */
    setOptions(partial: Partial<DropzoneEngineOptions>): void {
        const prevOverlayTarget = this.config.overlayTarget;
        if (RENDER_CONTEXT_KEYS.some((key) => key in partial && partial[key] !== this.config[key])) this.renderContextVersion++;
        this.config = { ...this.config, ...partial };
        initLogger.debug('Config updated', { config: this.config });

        // Tear down and rebuild the in-element DOM. The dropzone's DOM is
        // small and rebuilding is cheaper than diffing — but we keep state
        // (this.files, this.dragActive, this.isPopoverOpen) intact so the
        // user-visible selection survives. `attachEventListeners` also
        // re-enables the renderer's `onEngineEvent` reactions; we fire the
        // internal `dz-config-changed` after re-render (`onConfigApplied` for
        // the renderer, a DOM signal for satellites) so the summary / overall
        // progress / selector badge / rows refresh against the new DOM.
        //
        // IMPORTANT: this dispatches `dz-config-changed`, NOT the public
        // `change`. `change` means "the file selection changed" — emitting it
        // on a config update conflated the two and, worse, let a consumer that
        // mutates config inside a `change` handler feed back into `setOptions`
        // forever (infinite loop / frozen tab). Renderers + satellites listen
        // to BOTH events; external `change` listeners only hear real selection
        // changes.
        this.detachEventListeners();
        this.render();
        this.attachEventListeners();
        this.renderFileList();
        this.dispatchConfigChangedEvent();

        // Overlay target replumb only if the target actually changed —
        // listeners on document are cheap but the cleanup is observable
        // (other dropzones on the page could be relying on document-level
        // dragenter, so we don't want to thrash this unnecessarily).
        if ('overlayTarget' in partial && partial.overlayTarget !== prevOverlayTarget) {
            this.cleanupOverlay();
            this.setupOverlayTarget();
        }
    }

    /**
     * Destroy the component
     */
    destroy(): void {
        if (this.isDestroyed) return;
        this.isDestroyed = true;
        // Stop the queue: workers exit at their next pickup, sleeping retries
        // wake and bail, and handlers get their AbortSignal so the app's
        // XHR / fetch is cancelled too. Their late results are ignored.
        for (const ctrl of this.controllers.values()) ctrl.abort();
        this.controllers.clear();
        this.pausedIds.clear();
        this.activeIds.clear();
        for (const wake of [...this.backoffWakers.values()]) wake();
        this.backoffWakers.clear();
        for (const attempt of this.attempts.values()) attempt.detach();
        this.attempts.clear();
        this.clearAllReorderTimers();

        // Cancel the coalesced files-change frame; drop every per-file throttle.
        this.filesChangedFrame.cancel();
        for (const { throttle } of this.progressThrottles.values()) throttle.cancel();
        this.progressThrottles.clear();
        this.latestProgress.clear();

        this.detachEventListeners();
        this.cleanupOverlay();
        // `onDestroy` is the renderer's catch-all teardown — it wipes the
        // element's innerHTML, closes the popover (if open), and drops any
        // other renderer-only references. Core stays oblivious to the
        // popover surface.
        this.onDestroy();
        initLogger.debug('DropzoneEngine destroyed');
    }

    /** Final destroy hook — renderer override clears the element's DOM
     *  (`element.innerHTML = ''`) and drops any other renderer-only
     *  references. */
    protected onDestroy(): void { /* renderer override */ }

    // ========================================================================
    // PROGRESS + STATUS MUTATORS
    // ========================================================================

    /**
     * Update file progress (for upload tracking). Patches the affected row in
     * place rather than rebuilding the entire file list — important for upload
     * pipelines that emit progress events at 50ms intervals across many files.
     */
    updateFileProgress(id: string, progress: number): void {
        const throttleMs = this.config.progressThrottle ?? 0;
        if (throttleMs <= 0) {
            this.flushProgressTick(id, progress);
            return;
        }

        // Core leading + trailing throttle per file: runs now when the window
        // has passed, else once at its end with the latest value.
        this.latestProgress.set(id, progress);
        let entry = this.progressThrottles.get(id);
        if (!entry || entry.ms !== throttleMs) {
            entry?.throttle.cancel();
            entry = {
                ms: throttleMs,
                throttle: createThrottle(() => {
                    const latest = this.latestProgress.get(id);
                    this.latestProgress.delete(id);
                    if (latest !== undefined) this.flushProgressTick(id, latest);
                }, throttleMs)
            };
            this.progressThrottles.set(id, entry);
        }
        entry.throttle.schedule();
    }

    /**
     * Apply a single progress tick — clamp value, auto-flip status, run
     * the centralized mutator so events fire atomically, then patch the
     * row. Hot-path helper for `updateFileProgress`; also used by the
     * throttle's trailing-edge timer with the latest stashed progress
     * value.
     */
    protected flushProgressTick(id: string, progress: number): void {
        const file = this.files.find(f => f.id === id);
        if (!file) return;
        const clamped = Math.max(0, Math.min(100, progress));
        let newStatus = file.status;
        if (clamped > 0 && clamped < 100 && file.status === 'pending') {
            newStatus = 'uploading';
        } else if (clamped === 100 && file.status === 'uploading') {
            newStatus = 'complete';
        }
        // Row patch is event-driven now — `mutateFileState` emits
        // `file-progress` (and `file-status-change` when status flips);
        // the renderer's listener on the host element does the DOM write.
        this.mutateFileState(file, { progress: clamped, status: newStatus });
        fileLogger.debug('File progress updated', { id, progress: file.progress, status: file.status });
    }

    /** Drop a file's held progress tick (a queued trailing run). */
    protected clearThrottlePending(id: string): void {
        this.progressThrottles.get(id)?.throttle.cancel();
        this.latestProgress.delete(id);
    }

    /**
     * Set file status (pending, uploading, complete, error). Patches the
     * affected row in place — see updateFileProgress.
     */
    setFileStatus(id: string, status: FileState['status'], error?: string): void {
        const file = this.files.find(f => f.id === id);
        if (!file) return;

        if (error) file.error = error;
        // 'complete' implies progress=100 — bundle into one mutator call so
        // the status-changed and progress events fire atomically. The
        // renderer's `file-status-change` listener patches the row.
        this.mutateFileState(
            file,
            status === 'complete' ? { status, progress: 100 } : { status }
        );

        fileLogger.debug('File status updated', { id, status, error });
    }

    /**
     * Centralized status/progress mutator. **All** status and progress
     * mutations must route through here so the substrate events
     * (`file-progress`, `file-status-change`) fire at every transition.
     * Direct `file.status = …` / `file.progress = …` writes leave
     * satellite renderers stale.
     *
     * `progress` is clamped to [0, 100]. No-op mutations (status equals
     * prev, progress equals prev) do not emit. `file.error` is intentionally
     * out of scope — events only carry status / progress; callers handle
     * error inline.
     */
    protected mutateFileState(
        file: FileState,
        patch: { status?: FileState['status']; progress?: number }
    ): void {
        const oldStatus = file.status;
        const prevProgress = file.progress;

        if (patch.status !== undefined) file.status = patch.status;
        if (patch.progress !== undefined) {
            file.progress = Math.max(0, Math.min(100, patch.progress));
        }

        if (file.status !== oldStatus) {
            // Crossing the `complete` boundary (re)starts the delayed visual
            // reorder — here, not in a renderer, so every surface (in-class
            // list, popover, `<web-dropzone-list>` satellite) gets it.
            if (this.config.shouldSinkCompleted &&
                (oldStatus === 'complete' || file.status === 'complete')) {
                this.scheduleReorder(file.id, file.status === 'complete');
            }
            this.dispatchFileStatusChanged(file, oldStatus, file.status);
        }
        if (file.progress !== prevProgress) {
            this.dispatchFileProgress(file);
        }
    }

    // ========================================================================
    // UPLOAD PIPELINE — component-driven uploads when uploadFileCallback is set
    // ========================================================================

    /**
     * Re-queue a single file's upload after a failure (error / cancelled) and
     * fire `file-retry` so apps with their own handler can re-run it. Symmetric
     * with the pause/resume design: the COMPONENT preserves `file.progress`
     * and the HANDLER decides whether to continue from the partial offset
     * (resume-aware, e.g. tus.io HEAD then PATCH from the server's offset) or
     * reset and start fresh (single-shot endpoints). Handlers that always
     * start from 0 can simply call `ctx.setProgress(0)` on their first tick — the
     * bar snaps back from the old failure point as expected. Clears `error`
     * and flips status to `pending`; `file.progress` is unchanged so
     * `ctx.startBytes` reflects the last known offset — except for a
     * `cancelled` file, which restarts from 0 (the server-side state of a
     * cancelled upload is assumed gone; `resumeFile` behaves the same).
     */
    retryFile(id: string): void {
        const file = this.files.find(f => f.id === id);
        if (!file || this.isDestroyed || file.status === 'cancelling') return;
        const wasCancelled = file.status === 'cancelled';
        this.pausedIds.delete(id);
        // Cancel any pending reorder + release the "complete" bucket
        // immediately. Belt-and-braces: patchFileRow's boundary check
        // also covers this when the row is in the rendered DOM, but
        // calling scheduleReorder(id, false) directly handles the case
        // where the row is hidden behind a Show-more cap (querySelector
        // returns null and the inline branch skips).
        if (this.config.shouldSinkCompleted) {
            this.scheduleReorder(id, false);
        }
        file.error = undefined;
        this.mutateFileState(file, wasCancelled ? { status: 'pending', progress: 0 } : { status: 'pending' });
        fileLogger.debug('File retry requested', { id, name: file.name, startPercent: file.progress });
        this.dispatchRetryEvent(file);
        // Component-driven mode: re-queue via the worker pool. A call made
        // mid-drain joins it and refills idle workers up to `concurrency`, so
        // retryAll calling retryFile in a loop runs the retries in parallel.
        // Mode B: a
        // per-file handler also qualifies; uploadAll's per-worker filter
        // skips files with neither.
        if (file.uploadFileCallback || this.config.uploadFileCallback) {
            void this.uploadAll();
        }
    }

    /**
     * Retry every file currently in the 'error' or 'cancelled' state. Each
     * retry fires its own `file-retry` event so apps with a single
     * upload-handler wired to `file-add` can wire the same handler to
     * `file-retry` and have bulk retry "just work". When the component-driven
     * pipeline (`uploadFileCallback`) is active, retryFile() also re-queues
     * the file — the queue drains via uploadAll() called at the end.
     */
    retryAll(): void {
        // Snapshot the ids first — retryFile mutates each file's status, so
        // iterating over a live filter would skip every other entry.
        const failedIds = this.files
            .filter(f => f.status === 'error' || f.status === 'cancelled')
            .map(f => f.id);
        for (const id of failedIds) {
            this.retryFile(id);
        }
    }

    /**
     * Drain the queue of pending files through a worker pool of size
     * `config.concurrency`. A call made while a drain is running tops the pool
     * back up to `concurrency` (workers that found nothing to do have already
     * exited) and resolves with that same drain — so `retryAll()` retrying N
     * files in a loop, or files added mid-drain, use every free slot.
     */
    uploadAll(): Promise<void> {
        if (this.isDestroyed) return Promise.resolve();
        const concurrency = Math.max(1, this.config.concurrency ?? 1);

        if (!this.drainPromise) {
            this.isDrainingQueue = true;
            this.drainError = undefined;
            this.drainPromise = new Promise<void>((resolve, reject) => {
                this.settleDrain = (error?: unknown) => (error === undefined ? resolve() : reject(error));
            });
        }
        const drain = this.drainPromise;

        // Mode B: skip files that have neither a per-file handler nor a
        // store-level handler. Otherwise the worker spins picking up files
        // that runUpload would immediately drop, never marking activeIds.
        const hasHandler = (f: FileState) =>
            !!(f.uploadFileCallback || this.config.uploadFileCallback);

        const worker = async (): Promise<void> => {
            try {
                while (!this.isDestroyed) {
                    const next = this.files.find(f =>
                        f.status === 'pending' &&
                        !this.pausedIds.has(f.id) &&
                        !this.activeIds.has(f.id) &&
                        hasHandler(f)
                    );
                    if (!next) return;
                    this.activeIds.add(next.id);
                    this.drainFileIds.add(next.id);
                    try {
                        await this.runUpload(next.id);
                    } finally {
                        this.activeIds.delete(next.id);
                    }
                }
            } catch (error) {
                if (this.drainError === undefined) this.drainError = error;
            } finally {
                this.activeWorkerCount--;
                if (this.activeWorkerCount === 0) {
                    const settle = this.settleDrain;
                    const error = this.drainError;
                    this.isDrainingQueue = false;
                    this.drainPromise = null;
                    this.settleDrain = null;
                    this.drainError = undefined;
                    this.announceDrainEnd();
                    settle?.(error);
                }
            }
        };

        // Count every new worker before starting any: a worker that finds
        // nothing exits synchronously, and must not see the count hit 0 (and
        // settle the drain) while its siblings are still being spawned.
        const missing = concurrency - this.activeWorkerCount;
        if (missing > 0) {
            this.activeWorkerCount += missing;
            for (let i = 0; i < missing; i++) void worker();
        }
        return drain;
    }

    /**
     * Upload a single file by ID immediately, bypassing the queue. Useful for
     * "upload-on-demand" UIs (e.g. each row has its own upload button).
     */
    async uploadFile(id: string): Promise<void> {
        // Mode B: a per-file handler is enough — the file might have come
        // in via a picker that owns its own handler, even if the store
        // itself has none.
        const file = this.files.find(f => f.id === id);
        if (!file) return;
        if (!file.uploadFileCallback && !this.config.uploadFileCallback) return;
        if (this.activeIds.has(id)) return;
        this.activeIds.add(id);
        try {
            await this.runUpload(id);
        } finally {
            this.activeIds.delete(id);
        }
    }

    /** Pause an in-flight upload. The handler's AbortSignal fires; the file
     *  status flips to 'paused' synchronously (the handler's late settle is
     *  ignored). resumeFile() re-queues it with the progress preserved. */
    pauseFile(id: string): void {
        const file = this.files.find(f => f.id === id);
        if (!file || (file.status !== 'pending' && file.status !== 'uploading')) return;
        this.pausedIds.add(id);
        this.controllers.get(id)?.abort();
        // Paused during an auto-retry backoff: wake the sleeper so the slot
        // frees now (it sees the pause and bails).
        this.wakeBackoff(id);
        this.mutateFileState(file, { status: 'paused' });
    }

    /**
     * Un-pause a file and re-queue it. The worker pool picks it up on its
     * next iteration (or immediately if no workers are running). Progress is
     * preserved across pause → resume so the handler can resume mid-stream
     * if its server supports it (HTTP Content-Range, tus.io, etc); the
     * handler receives the preserved offset via `ctx.startBytes`.
     *
     * A cancelled file restarts from 0 — exactly like `retryFile` — since
     * the server-side state of a cancelled upload is assumed gone.
     */
    async resumeFile(id: string): Promise<void> {
        const file = this.files.find(f => f.id === id);
        if (!file) return;
        if (file.status === 'cancelled') {
            this.retryFile(id);
            return;
        }
        if (file.status !== 'paused') return;
        this.pausedIds.delete(id);
        // Preserve progress — handler resumes from ctx.startBytes.
        file.error = undefined;
        this.mutateFileState(file, { status: 'pending' });
        await this.uploadAll();
    }

    /**
     * Cancel a file's upload. Applies to `uploading` / `pending` / `paused`
     * files (a `cancelling` one joins the cancel already running); anything
     * else is a no-op. Resolves when the cancel has finished.
     *
     * - Nothing running (pending, paused, between retry attempts, or an
     *   app-driven upload) → `cancelled` at once.
     * - A handler running → status `cancelling`, its `signal` aborts, and the
     *   cancel waits up to `cancelTimeout` ms for it to settle. Settles in
     *   time (reject OR resolve) → `cancelled`. Times out →
     *   `cancelTimeoutBehavior`: `error` (status `error`, `file.error =
     *   'cancel-timeout'`, retryable) or `remove` (the file is removed).
     *   The concurrency slot frees when the handler settles or the timeout
     *   fires; anything it reports after the timeout is ignored.
     *
     * Unlike pauseFile(), a cancelled file won't auto-resume — the user has
     * to retry (which restarts from 0).
     */
    async cancelFile(id: string): Promise<void> {
        const file = this.files.find(f => f.id === id);
        if (!file || this.isDestroyed) return;
        if (file.status === 'cancelling') {
            await this.runCancel(id); // join the running cancel — no second ask
            return;
        }
        if (!CANCELLABLE.has(file.status)) return;
        if (!(await this.askCancel([file]))) return;
        await this.runCancel(id);
    }

    /**
     * Run `beforeFilesCancelCallback` (if set) for `files`; `true` = proceed.
     * Core `runBeforeCallback` contract: one ctx, may be async, `false` (or a
     * throw) vetoes.
     */
    protected async askCancel(files: FileState[]): Promise<boolean> {
        const gate = this.config.beforeFilesCancelCallback;
        if (!gate) return true;
        const result = await runBeforeCallback(
            gate,
            this.callbackCtx({ files, allFiles: this.getFiles() }),
            'beforeFilesCancelCallback'
        );
        return !result.isRejected;
    }

    /** The cancel rule (no gate): join a running cancel or start one. */
    protected runCancel(id: string): Promise<FileCancelResult | null> {
        const running = this.cancels.get(id);
        if (running) return running;
        const file = this.files.find(f => f.id === id);
        if (!file || this.isDestroyed) return Promise.resolve(null);
        if (!CANCELLABLE.has(file.status)) return Promise.resolve(null);
        const cancel = this.performCancel(file).then(result => {
            if (result) this.dispatchCancelEvent(file, result);
            return result;
        }).finally(() => {
            if (this.cancels.get(id) === cancel) this.cancels.delete(id);
        });
        this.cancels.set(id, cancel);
        return cancel;
    }

    protected async performCancel(file: FileState): Promise<FileCancelResult | null> {
        const id = file.id;
        // Distinguish cancel from pause, and drop any held progress tick so
        // no `file-progress` lands after the cancel.
        this.pausedIds.delete(id);
        this.clearThrottlePending(id);

        const attempt = this.attempts.get(id);
        if (!attempt) {
            // No handler running: pending / paused / between retry attempts
            // (wake the sleeper — it sees the status and bails, freeing the
            // slot) / an app-driven upload.
            this.controllers.get(id)?.abort();
            this.controllers.delete(id);
            this.wakeBackoff(id);
            this.mutateFileState(file, { status: 'cancelled' });
            return 'cancelled';
        }

        this.mutateFileState(file, { status: 'cancelling' });
        attempt.ctrl.abort();
        const timeoutMs = Math.max(0, this.config.cancelTimeout ?? DEFAULT_CONFIG.cancelTimeout ?? 2000);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const outcome = await Promise.race([
            attempt.settled.then(() => 'settled' as const),
            new Promise<'timeout'>(resolve => { timer = setTimeout(() => resolve('timeout'), timeoutMs); })
        ]);
        clearTimeout(timer);
        // End the attempt: frees the slot now (timeout) and makes any later
        // result from the handler stale.
        if (this.controllers.get(id) === attempt.ctrl) this.controllers.delete(id);
        if (this.attempts.get(id) === attempt) this.attempts.delete(id);
        attempt.detach();
        this.clearThrottlePending(id);
        if (this.isDestroyed || !this.files.includes(file)) return null;

        if (outcome === 'settled') {
            this.mutateFileState(file, { status: 'cancelled' });
            return 'cancelled';
        }
        fileLogger.warn('Cancel timed out — the upload handler ignored its AbortSignal', {
            id, name: file.name, timeoutMs
        });
        if ((this.config.cancelTimeoutBehavior ?? 'error') === 'remove') {
            this.dropFiles([id]);
            return 'timeout-remove';
        }
        file.error = 'cancel-timeout';
        this.mutateFileState(file, { status: 'error' });
        return 'timeout-error';
    }

    /**
     * Cancel every `uploading` / `pending` / `paused` file (complete / error
     * / cancelled files are untouched; `cancelling` ones are joined). Asks
     * `beforeFilesCancelCallback` ONCE with every file being cancelled.
     * Resolves when every cancel finished (see {@link cancelFile}).
     */
    async cancelAll(): Promise<void> {
        const targets = this.files.filter(f => CANCELLABLE.has(f.status));
        if (targets.length > 0 && !(await this.askCancel(targets))) return;
        await this.cancelAllNow();
    }

    /**
     * {@link cancelAll} without the gate — for teardown (the element leaving
     * the page): every running handler still gets its signal and up to
     * `cancelTimeout` to settle.
     */
    async cancelAllNow(): Promise<void> {
        // Start every cancel in one synchronous pass, so a slot freed by one
        // cancel can't hand a not-yet-cancelled queued file to a worker.
        const ids = this.files
            .filter(f => CANCELLABLE.has(f.status) || f.status === 'cancelling')
            .map(f => f.id);
        await Promise.all(ids.map(id => this.runCancel(id)));
    }

    /** Pause every uploading / pending file. */
    pauseAll(): void {
        for (const f of [...this.files]) {
            if (f.status === 'uploading' || f.status === 'pending') {
                this.pauseFile(f.id);
            }
        }
    }

    /** Resume every paused file. Progress is preserved so handlers see a
     *  non-zero `ctx.startBytes` and can resume mid-stream. */
    async resumeAll(): Promise<void> {
        for (const f of this.files) {
            if (f.status === 'paused') {
                this.pausedIds.delete(f.id);
                // Progress preserved — handler sees startBytes > 0.
                f.error = undefined;
                this.mutateFileState(f, { status: 'pending' });
            }
        }
        await this.uploadAll();
    }

    /**
     * Internal: run the upload handler for a single file, drive the status
     * machine, and apply the retry policy on failure (attempts separated by
     * an interruptible backoff — a pause / cancel / removal / destroy during
     * the wait ends the run at once). The worker pool calls this — direct
     * callers should use uploadFile() so the activeIds bookkeeping stays
     * consistent.
     */
    protected async runUpload(id: string): Promise<void> {
        for (let attempt = 0; ; attempt++) {
            const retryDelay = await this.runAttempt(id, attempt);
            if (retryDelay === null) return;
            await this.sleepBackoff(id, retryDelay);
            // Bail out cleanly if the file was paused / cancelled / removed
            // (or the store destroyed) during the backoff window.
            const file = this.files.find(f => f.id === id);
            if (this.isDestroyed || !file || this.pausedIds.has(id) || file.status !== 'uploading') {
                fileLogger.debug('Auto-retry: stopped during the delay', {
                    id, reason: !file ? 'removed' : this.isDestroyed ? 'destroyed' : file.status
                });
                return;
            }
            fileLogger.debug('Auto-retry: starting attempt', {
                id, name: file.name, attempt: attempt + 2, progress: file.progress
            });
        }
    }

    /**
     * One handler invocation. Returns the backoff delay (ms) when the retry
     * policy asks for another attempt, otherwise `null` (done: complete /
     * error / paused / cancelled / stale).
     *
     * A result that arrives after the attempt went stale — the file was
     * removed or cancelled, the store destroyed, or a newer attempt took its
     * place — is ignored, so nothing is emitted for it.
     */
    protected async runAttempt(id: string, attempt: number): Promise<number | null> {
        const file = this.files.find(f => f.id === id);
        if (!file || this.isDestroyed) return null;
        if (this.pausedIds.has(id)) return null;
        // Mode B precedence: a file-stamped handler (set by the contributing
        // picker at add-time, see ARCHITECTURE.md) wins over the store-level
        // handler. Mode A files just inherit `config.uploadFileCallback`.
        const handler = file.uploadFileCallback ?? this.config.uploadFileCallback;
        if (!handler) return null;

        const ctrl = new AbortController();
        this.controllers.set(id, ctrl);
        const isCurrent = (): boolean =>
            !this.isDestroyed && this.controllers.get(id) === ctrl && this.files.includes(file);

        // Flip to uploading. Progress is NOT reset here — the caller
        // (resumeFile / retryFile / processFiles) controls that. Pause/resume
        // and retry-after-failure preserve `file.progress`, so a resume-aware
        // handler sees a non-zero `startBytes` and can decide whether to
        // continue or restart. A cancelled file restarts from 0 (retryFile /
        // resumeFile reset it — its server-side state is assumed gone).
        file.error = undefined;
        this.mutateFileState(file, { status: 'uploading' });
        // Snapshot the pre-attempt progress as the "last known-good"
        // baseline. The handler ticks ctx.setProgress optimistically (bytes
        // SENT, not bytes ACKNOWLEDGED) as data flies up the wire — if
        // the request ultimately rejects, those bytes never landed on
        // the server, so the bar has to snap back to this baseline
        // before the retry / error path takes over. Pause / cancel keep
        // the optimistic value (user intent, not failure) — only the
        // failure branch in the catch below uses this.
        const baselineProgress = file.progress;

        // Build the per-call ctx — startBytes/startPercent reflect the
        // file's preserved progress, metadata carries any state previously
        // stashed by the handler via setMetadata, and setMetadata mutates
        // file.metadata in place so subsequent attempts (after pause /
        // retry) can recover it via ctx.metadata.
        const ctx: FileUploadContext = this.callbackCtx({
            file: file.file,
            signal: ctrl.signal,
            setProgress: (p: number) => {
                // Guard against late progress callbacks after abort / removal
                // — updateFileProgress would auto-flip status to 'uploading'
                // and overwrite the abort outcome.
                if (ctrl.signal.aborted || !isCurrent()) return;
                this.updateFileProgress(id, p);
            },
            startBytes: Math.floor(file.size * (file.progress / 100)),
            startPercent: file.progress,
            metadata: file.metadata,
            setMetadata: (patch: Record<string, unknown>) => {
                file.metadata = { ...(file.metadata ?? {}), ...patch };
            },
            uploadMetadata: file.uploadMetadata
        });

        // Call the handler synchronously (a sync throw is a failure), then race
        // it against `detach` — a cancel that timed out ends this run (frees
        // the slot) without waiting for a handler that ignores its signal.
        let handlerPromise: Promise<void | FileUploadResult>;
        try {
            handlerPromise = Promise.resolve(handler(ctx));
        } catch (syncError) {
            handlerPromise = Promise.reject(syncError);
        }
        let detach!: () => void;
        const detached = new Promise<typeof DETACHED>(resolve => { detach = () => resolve(DETACHED); });
        const settled = handlerPromise.then(() => undefined, () => undefined);
        this.attempts.set(id, { ctrl, settled, detach });

        try {
            const result = await Promise.race([handlerPromise, detached]);
            if (result === DETACHED || !isCurrent()) return null; // stale — ignore the late result
            // Settled while cancelling: the cancel owns the outcome (`cancelled`
            // even on success — the user asked to cancel).
            if (this.cancels.has(id)) return null;
            // Success — patch + emit. Merge any FileUploadResult fields the
            // handler returned (metadata, downloadUrl, etc.) into the file
            // state atomically with the complete flip. Restricted shape (only
            // the four whitelisted fields) so handlers can't accidentally
            // overwrite id / file / status / progress / error.
            //
            // `file-update` covers the non-status/non-progress field writes
            // so the renderer's listener picks up `previewUrl` / `name`
            // changes; the subsequent `mutateFileState` emits the
            // status-changed + progress events that trigger the row's
            // status-pill / bar-fill patch.
            let didMerge = false;
            if (result) {
                if (result.metadata !== undefined)    { file.metadata    = result.metadata;    didMerge = true; }
                if (result.downloadUrl !== undefined) { file.downloadUrl = result.downloadUrl; didMerge = true; }
                if (result.previewUrl !== undefined)  { file.previewUrl  = result.previewUrl;  didMerge = true; }
                if (result.name !== undefined)        { file.name        = result.name;        didMerge = true; }
            }
            if (didMerge) this.dispatchFileUpdated(file);
            this.mutateFileState(file, { status: 'complete', progress: 100 });
            this.dispatchUploadedEvent(file);
            return null;
        } catch (err) {
            if (!isCurrent()) return null; // stale — ignore the late failure
            if (ctrl.signal.aborted || this.cancels.has(id)) {
                // Aborted by pause (pauseFile already flipped the status) or
                // by a cancel (which owns the outcome).
                return null;
            }
            const msg = err instanceof Error ? err.message : this.label('errors.upload');
            const policy = this.config.retryPolicy ?? {};
            const maxAttempts = Math.max(1, policy.attempts ?? 1);
            fileLogger.debug('Auto-retry: handler rejected', {
                id, name: file.name, progress: file.progress, attempt: attempt + 1, maxAttempts, error: msg
            });
            // Snap-back behaviour is the contract of `progressMode`:
            //   - optimistic: the handler may report ctx.setProgress before the
            //     bytes are acknowledged; on failure those bytes never
            //     landed, so we drop back to the pre-attempt baseline.
            //   - pessimistic: the handler is contracted to only report
            //     acknowledged bytes; the bar already reflects committed
            //     state and must not go backwards (forward-only or stop).
            const isOptimistic = (this.config.progressMode ?? 'optimistic') === 'optimistic';
            if (isOptimistic && file.progress !== baselineProgress) {
                fileLogger.debug('Auto-retry: snapping progress back to the baseline (optimistic mode)', {
                    id, name: file.name, from: file.progress, to: baselineProgress
                });
                this.mutateFileState(file, { progress: baselineProgress });
            }
            if (attempt + 1 < maxAttempts) {
                // Auto-retry preserves `file.progress` to match the manual
                // `retryFile` path — the HANDLER decides whether to continue
                // (resume-aware) or restart by calling `ctx.setProgress(0)`.
                const delay = (policy.delayMs ?? 1000) * Math.pow(policy.backoff ?? 2, attempt);
                fileLogger.debug('Auto-retry: scheduling the next attempt', {
                    id, name: file.name, delayMs: delay, progress: file.progress,
                    startBytes: Math.floor(file.size * (file.progress / 100))
                });
                return delay;
            }
            fileLogger.debug('Auto-retry: giving up — attempts exhausted', {
                id, name: file.name, maxAttempts, progress: file.progress
            });
            file.error = msg;
            // Status flip to 'error' fires `file-status-change`; the
            // renderer's listener patches the row.
            this.mutateFileState(file, { status: 'error' });
            return null;
        } finally {
            if (this.controllers.get(id) === ctrl) this.controllers.delete(id);
            if (this.attempts.get(id)?.ctrl === ctrl) this.attempts.delete(id);
        }
    }

    /** Wait out an auto-retry backoff; {@link wakeBackoff} ends it early. */
    private sleepBackoff(id: string, ms: number): Promise<void> {
        return new Promise<void>(resolve => {
            const done = (): void => {
                clearTimeout(timer);
                if (this.backoffWakers.get(id) === done) this.backoffWakers.delete(id);
                resolve();
            };
            const timer = setTimeout(done, ms);
            this.backoffWakers.set(id, done);
        });
    }

    /** End a file's auto-retry backoff now (pause / cancel / remove / destroy). */
    protected wakeBackoff(id: string): void {
        this.backoffWakers.get(id)?.();
    }

    // ========================================================================
    // FILE PROCESSING (validation + add pipeline)
    // ========================================================================

    protected async processFiles(files: File[], opts?: AddFilesOptions): Promise<void> {
        const { accepted, rejected: rejectedFiles } = this.validateBatch(files);
        let acceptedFiles = accepted;

        // User-confirmation / transform gate. Runs ONCE per batch, AFTER all
        // sync validation passes. Files don't enter the queue (no
        // `file-add`, not in `this.files`) until it answers. `false` moves
        // them to `rejectedFiles` with `code: 'rejected'` so the consumer
        // can distinguish user-cancel from validator-reject; a `File[]`
        // replaces the batch (validated again — the gate is not re-run).
        if (acceptedFiles.length > 0 && this.config.beforeFilesAddCallback) {
            const gate = await runBeforeCallback<object, unknown>(
                this.config.beforeFilesAddCallback,
                this.callbackCtx({ files: [...acceptedFiles], existingFiles: this.getFiles() }),
                'beforeFilesAddCallback'
            );
            if (gate.isRejected) {
                for (const file of acceptedFiles) {
                    rejectedFiles.push({
                        file,
                        validation: {
                            isValid: false,
                            error: this.label('errors.rejected'),
                            code: 'rejected'
                        }
                    });
                }
                acceptedFiles = [];
            } else if ('value' in gate && Array.isArray(gate.value)) {
                const replacement: unknown[] = gate.value;
                const replaced = this.validateBatch(replacement.filter((f): f is File => f instanceof File));
                acceptedFiles = replaced.accepted;
                rejectedFiles.push(...replaced.rejected);
            }
        }

        this.commitFiles(acceptedFiles.map(file => createFileState(file, generateFileId(), opts)), rejectedFiles);
    }

    /**
     * Run the stateless + stateful checks (count cap, per-file validation,
     * dedupe, total-size cap) over a batch against the current selection.
     */
    protected validateBatch(files: File[]): { accepted: File[]; rejected: RejectedFile[] } {
        const acceptedFiles: File[] = [];
        const rejectedFiles: RejectedFile[] = [];

        // Seed the dedupe set with the existing selection so a subsequent
        // "Add more" (or repeat drop) skips files already on the list. The
        // set also catches duplicates *within the same incoming batch*
        // (e.g. user picks the same file twice in a single dialog).
        const mode: DedupeMode = (this.config.dedupeMode ?? DEFAULT_CONFIG.dedupeMode) as DedupeMode;
        const seenKeys = new Set<string>(
            mode === 'none' ? [] : this.files.map(f => dedupeKeyFor(f.file, mode))
        );

        // Stateful caps. The running total seeds from the bytes already in
        // the selection; each accepted file is added to it so two files that
        // would each fit on their own can't both squeak in past the cap.
        // FluentUI uses the same running-total pattern.
        const maxCount = this.config.maxFileCount ?? 0;
        const maxTotal = this.config.maxTotalSize ?? 0;
        let runningCount = this.files.length;
        let runningTotal = maxTotal > 0 ? this.files.reduce((sum, f) => sum + f.size, 0) : 0;

        for (const file of files) {
            // Count cap — done first so an over-cap drop accepts what fits
            // and rejects only the overflow (vs. rejecting the whole batch).
            if (maxCount > 0 && runningCount >= maxCount) {
                rejectedFiles.push({
                    file,
                    validation: {
                        isValid: false,
                        error: this.label('errors.maxFileCount', { ctx: { count: maxCount } satisfies CountLimitLabelContext }),
                        code: 'count'
                    }
                });
                continue;
            }

            const validation = validateFilePure(file, this.config, this.getFiles(), this.callbackContextBase, this.label);
            if (!validation.isValid) {
                rejectedFiles.push({ file, validation });
                continue;
            }

            if (mode !== 'none') {
                const key = dedupeKeyFor(file, mode);
                if (seenKeys.has(key)) {
                    rejectedFiles.push({
                        file,
                        validation: {
                            isValid: false,
                            error: this.label('errors.duplicate', { ctx: fileLabelContext(file) }),
                            code: 'duplicate'
                        }
                    });
                    continue;
                }
                seenKeys.add(key);
            }

            // Total-size cap — last gate before accept so the running total
            // only advances for files that passed every other check.
            if (maxTotal > 0 && runningTotal + file.size > maxTotal) {
                rejectedFiles.push({
                    file,
                    validation: {
                        isValid: false,
                        error: this.label('errors.maxTotalSize', { ctx: { size: formatFileSize(maxTotal, this.config.locale), bytes: maxTotal } satisfies SizeLimitLabelContext }),
                        code: 'size'
                    }
                });
                continue;
            }

            runningCount++;
            runningTotal += file.size;
            acceptedFiles.push(file);
        }

        return { accepted: acceptedFiles, rejected: rejectedFiles };
    }

    /** Commit an accepted batch: state, previews, events, re-render, auto-upload. */
    protected commitFiles(acceptedFiles: FileState[], rejectedFiles: RejectedFile[]): void {
        // Single mode (`multiple="false"`): only the first accepted file is
        // taken (the rest are rejected with code `count`), and it REPLACES the
        // current file(s) — which leave like a removal: the cancel rule for a
        // running upload (signal + `cancel-timeout`; the old row shows
        // "Cancelling…" until it settles), then `file-remove` (+ `file-delete`)
        // and `change`. Nothing running → that happens synchronously, before
        // the new file's `file-add`.
        if (!this.config.isMultiple && acceptedFiles.length > 0) {
            const [first, ...extra] = acceptedFiles;
            for (const file of extra) {
                rejectedFiles.push({
                    file: file.file,
                    validation: { isValid: false, error: this.label('errors.maxFileCount', { ctx: { count: 1 } satisfies CountLimitLabelContext }), code: 'count' }
                });
            }
            acceptedFiles = [first];
            const replaced = this.files.map(f => f.id);
            if (replaced.length > 0) void this.removeFiles(replaced);
        }

        // Add accepted files
        if (acceptedFiles.length > 0) {
            this.files.push(...acceptedFiles);

            fileLogger.debug('Files added', { count: acceptedFiles.length });

            // Generate previews for images
            acceptedFiles.forEach(fileState => {
                if (isImageFile(fileState.file)) {
                    void this.generatePreview(fileState);
                }
            });

            // Emit events
            acceptedFiles.forEach(file => this.dispatchAddEvent(file));
            this.dispatchChangeEvent();
        }

        // Handle rejected files
        if (rejectedFiles.length > 0) {
            fileLogger.warn('Files rejected', { count: rejectedFiles.length, rejectedFiles });
            this.dispatchRejectEvent(rejectedFiles);
        }

        // ONE screen-reader announcement per drop / pick: the added count, then each rejection.
        this.announceParts([
            acceptedFiles.length > 0 ? this.announceLabel('ariaLabels.announceAdded', { ctx: { count: acceptedFiles.length } satisfies FileCountLabelContext }) : '',
            ...rejectedFiles.map(r => this.announceLabel('ariaLabels.announceRejected', { ctx: { ...fileLabelContext(r.file), reason: r.validation.error ?? '' } satisfies RejectedFileLabelContext }))
        ]);

        // Re-render the row set. Per-file events were already reported
        // above (`file-add` for each accepted file, `change` from
        // `dispatchChangeEvent`); the renderer's `onEngineEvent` picks up the
        // summary / selector badge / overall-progress refresh AND the
        // open-popover refresh.
        this.renderFileList();

        // Auto-upload kicks in once the new files are committed to state, the
        // UI has reflected the additions, and the file-add event has fired.
        // The worker pool's re-entrancy guard collapses overlapping calls.
        // Mode B: a per-file handler stamped via opts.uploadFileCallback also
        // qualifies — uploadAll's filter picks the right handler per file.
        const hasAnyHandler =
            !!this.config.uploadFileCallback ||
            acceptedFiles.some(f => !!f.uploadFileCallback);
        if (
            acceptedFiles.length > 0 &&
            hasAnyHandler &&
            this.config.shouldAutoUpload !== false
        ) {
            void this.uploadAll();
        }
    }

    protected async generatePreview(fileState: FileState): Promise<void> {
        try {
            const previewUrl = await createImagePreview(fileState.file);
            // Removed (or the store destroyed) while the preview was read.
            if (this.isDestroyed || !this.files.includes(fileState)) return;
            fileState.previewUrl = previewUrl;
            fileLogger.debug('Preview generated', { id: fileState.id, name: fileState.name });

            // Signal the previewUrl write via `file-update` so the
            // renderer's hook patches the row (grid mode swaps the
            // placeholder for the data URL; other modes are no-op
            // visually but still keep the DOM in sync with FileState).
            this.dispatchFileUpdated(fileState);
        } catch (error) {
            fileLogger.warn('Failed to generate preview', { id: fileState.id, error });
        }
    }

    // ========================================================================
    // REORDER TIMERS
    // ========================================================================

    /**
     * Return a snapshot of `this.files` ordered for rendering. When
     * `shouldSinkCompleted` is on, reorder-eligible files (status
     * 'complete' AND no pending reorder timer) slide to the end via a
     * stable sort (so within each bucket the original add order is
     * preserved). Used by the popover render path and the inline list's
     * cap-render slice; the inline list itself uses CSS `order` for
     * already-rendered rows.
     *
     * Eligibility (not raw `status === 'complete'`) means the popover
     * sort respects the same `sinkCompletedDelay` window the inline
     * CSS rule does — files mid-delay stay in the unresolved bucket.
     */
    getOrderedFiles(): FileState[] {
        if (!this.config.shouldSinkCompleted) return this.files;
        return this.files
            .map((f, i) => ({ f, i, complete: this.isReorderEligible(f) ? 1 : 0 }))
            .sort((a, b) => (a.complete - b.complete) || (a.i - b.i))
            .map(x => x.f);
    }

    /** A file is reorder-eligible when its status is `complete` AND no
     *  delay timer is pending for it. Used by the popover sort and by
     *  the inline render functions to stamp `data-reorder-bucket`. */
    isReorderEligible(file: FileState): boolean {
        if (!this.config.shouldSinkCompleted) return false;
        if (file.status !== 'complete') return false;
        return !this.reorderTimers.has(file.id);
    }

    /**
     * Schedule (or cancel) the delayed reorder for a file. Called from
     * `patchFileRow` whenever a row's status crosses the complete
     * boundary, and from teardown paths (`removeFile`, `retryFile`,
     * `clear`) to clean up.
     *
     * The visible row's `data-reorder-bucket` is the single source of
     * truth for CSS — set when the timer fires, cleared when the file
     * un-completes. The id-set `reorderEligibleIds` mirrors this for the
     * non-DOM render paths (popover sort, cap re-render).
     */
    protected scheduleReorder(id: string, becomingComplete: boolean): void {
        // Always cancel any pending timer first; the caller's intent
        // overrides whatever the previous transition queued.
        const pending = this.reorderTimers.get(id);
        if (pending !== undefined) {
            clearTimeout(pending);
            this.reorderTimers.delete(id);
        }

        if (!this.config.shouldSinkCompleted) return;

        const apply = () => {
            // The file may have been removed during the timer wait.
            const stillExists = this.files.some(f => f.id === id);
            if (!stillExists || this.isDestroyed) return;

            // Renderer hook does the DOM-side bucket flip, popover
            // re-sort, and capped-list re-render; satellites (the
            // `<web-dropzone-list>`) hear the internal `dz-reorder` signal
            // (non-bubbling, not public API — like `dz-config-changed`).
            this.reconcileRowOrder(id, becomingComplete);
            dispatch(this.contextElement, 'dz-reorder', { id, isComplete: becomingComplete }, { bubbles: false });
        };

        const delay = Math.max(0, this.config.sinkCompletedDelay ?? 1500);
        if (delay === 0) {
            // Microtask so cleanup hooks (remove / retry called in the
            // same tick) still get a chance to cancel.
            queueMicrotask(apply);
        } else {
            const handle = window.setTimeout(() => {
                this.reorderTimers.delete(id);
                apply();
            }, delay);
            this.reorderTimers.set(id, handle);
        }
    }

    /** Clear all pending reorder timers. Called from destroy / clear;
     *  individual cancellation goes through scheduleReorder(id, false). */
    protected clearAllReorderTimers(): void {
        for (const handle of this.reorderTimers.values()) clearTimeout(handle);
        this.reorderTimers.clear();
    }

    // ========================================================================
    // OVERALL PROGRESS (data only — NOT markup; renderer owns the strip)
    // ========================================================================

    /**
     * Aggregate upload stats across the current selection. Mirrors FluentUI
     * InputFile's overallProgress: completed files count for their full size,
     * uploading files contribute size × progress%. `hasActivity` is the gate
     * for showing the strip — pure pending selections (nothing uploaded yet)
     * keep the strip hidden so it doesn't appear at 0% before any upload
     * starts.
     *
     * Public so satellite surfaces (`<web-dropzone-progress>`) can read the
     * same aggregate without duplicating the calculation.
     */
    getOverallProgress(): OverallProgress {
        let uploadedBytes = 0;
        let totalBytes = 0;
        let completedCount = 0;
        let failedCount = 0;
        let uploadingCount = 0;
        let pausedCount = 0;
        let pendingCount = 0;
        let cancellingCount = 0;

        for (const f of this.files) {
            totalBytes += f.size;
            if (f.status === 'complete') {
                uploadedBytes += f.size;
                completedCount++;
            } else {
                // Every other state contributes whatever progress was last
                // reported. This keeps the overall bar smooth across status
                // transitions — particularly during resume where a file
                // momentarily goes paused → pending → uploading. If only
                // some of those states counted, the overall bar would animate
                // down then back up and the user sees a "jump back".
                uploadedBytes += Math.floor(f.size * (f.progress / 100));
                if (f.status === 'uploading') uploadingCount++;
                else if (f.status === 'paused') pausedCount++;
                else if (f.status === 'pending') pendingCount++;
                else if (f.status === 'cancelling') cancellingCount++;
                else if (f.status === 'error' || f.status === 'cancelled') {
                    // Cancelled rolls into "failed" for the overall readout —
                    // both need user intervention (retry) to ever finish.
                    failedCount++;
                }
                // 'pending' contributes only to uploadedBytes — no dedicated
                // counter, since pending isn't a "state the user acts on".
            }
        }

        const percent = totalBytes === 0
            ? 0
            : Math.min(100, (uploadedBytes / totalBytes) * 100);
        const hasActivity =
            uploadingCount > 0 || completedCount > 0 || failedCount > 0 || pausedCount > 0 || cancellingCount > 0;

        // Aggregate-state priority (drives the overall bar's color):
        //   error > uploading > paused > complete
        // Errors override everything else because a hidden errored file
        // (e.g. a badge off-screen) would otherwise blend into a partial
        // bar and the user wouldn't notice why the strip never hits 100%.
        // Active uploads win over paused so the bar reads as "live" while
        // anything's still moving; paused wins over complete so a "half
        // done, half paused" selection signals action-needed rather than
        // a happy in-progress state.
        const aggregateStatus: 'uploading' | 'paused' | 'error' | 'complete' =
            failedCount > 0          ? 'error'
          : uploadingCount > 0       ? 'uploading'
          : pausedCount > 0          ? 'paused'
          : completedCount === this.files.length && this.files.length > 0 ? 'complete'
          : 'uploading';

        return { uploadedBytes, totalBytes, completedCount, failedCount, uploadingCount, pausedCount, pendingCount, cancellingCount, percent, hasActivity, aggregateStatus };
    }

    // ========================================================================
    // SCREEN-READER ANNOUNCEMENTS (core `announce()`)
    // ========================================================================

    /** An announcement label — `''` when the consumer silenced it (its template is `''`). */
    protected announceLabel(key: DropzoneLabelKey, params?: LabelParams): string {
        return labelTemplate(this.config.labels, key) === '' ? '' : this.label(key, params);
    }

    /** Announce the non-empty parts as ONE polite message (a newer message replaces an unread one). */
    protected announceParts(parts: readonly string[]): void {
        if (this.isDestroyed) return;
        const text = parts.filter(Boolean).join('. ');
        if (text) announce(text, { document: this.contextElement.ownerDocument });
    }

    /** The upload pool drained: "Upload complete. Files: N" / "Uploaded: N, failed: M". */
    protected announceDrainEnd(): void {
        const ids = this.drainFileIds;
        this.drainFileIds = new Set();
        let done = 0;
        let failed = 0;
        for (const file of this.files) {
            if (!ids.has(file.id)) continue;
            if (file.status === 'complete') done++;
            else if (file.status === 'error') failed++;
        }
        if (done + failed === 0) return;
        this.announceParts([failed > 0
            ? this.announceLabel('ariaLabels.announceUploadFailed', { ctx: { done, failed, count: done + failed } satisfies UploadResultLabelContext })
            : this.announceLabel('ariaLabels.announceUploadDone', { ctx: { count: done } satisfies FileCountLabelContext })]);
    }

    // ========================================================================
    // EVENT EMISSION
    // ========================================================================

    protected dispatchAddEvent(file: FileState): void {
        this.dispatchEngineEvent('file-add', { file });
        this.markFilesChanged(file.id);
    }

    protected dispatchRemoveEvent(file: FileState): void {
        this.dispatchEngineEvent('file-remove', { file });
        this.markFilesChanged(file.id);
    }

    /**
     * Mark a file id as dirty and schedule the coalesced
     * `files-change` event for the next animation frame. Multiple
     * calls within the same frame collapse into a single dispatch
     * with the union of dirty ids. The dispatch carries the current
     * `getFiles()` snapshot — reactive consumers diff against their
     * own last-seen list.
     */
    protected markFilesChanged(id: string): void {
        this.dirtyFileIds.add(id);
        this.filesChangedFrame.schedule();
    }

    protected dispatchChangeEvent(): void {
        this.dispatchEngineEvent('change', { files: this.getFiles() });
    }

    /**
     * Internal re-render signal fired by `setOptions` (a config/attribute
     * change), kept distinct from the public `change` (a file-selection
     * change). Renderers and satellites listen to it to refresh their surfaces
     * against the rebuilt DOM; external consumers listening to `change` are not
     * disturbed — which is what prevents a config-mutating `change` handler from
     * looping back into `setOptions`. INTERNAL — not a public event: it is
     * dispatched (not bubbling, not composed) on the host element, where the
     * satellites bound to this store listen.
     */
    protected dispatchConfigChangedEvent(): void {
        this.onConfigApplied();
        dispatch(this.contextElement, 'dz-config-changed', undefined, { bubbles: false });
    }

    protected dispatchRejectEvent(rejectedFiles: RejectedFile[]): void {
        this.dispatchEngineEvent('file-reject', { rejectedFiles });
    }

    protected dispatchRetryEvent(file: FileState): void {
        this.dispatchEngineEvent('file-retry', { file });
    }

    protected dispatchUploadedEvent(file: FileState): void {
        this.dispatchEngineEvent('file-upload', { file });
    }

    /** `file-cancel` — a cancel finished (see {@link cancelFile}). */
    protected dispatchCancelEvent(file: FileState, result: FileCancelResult): void {
        this.dispatchEngineEvent('file-cancel', {
            file,
            result,
            uploadedBytes: Math.floor(file.size * (file.progress / 100)),
            metadata: file.metadata
        });
    }

    protected dispatchDeleteEvent(file: FileState): void {
        this.dispatchEngineEvent('file-delete', { file });
    }

    /**
     * Substrate event for satellite renderers (`<web-dropzone-list>`,
     * `<web-dropzone-indicator>`, …). Fires whenever a file's progress
     * value changes — including the implicit 0→100 jump on `setFileStatus`
     * → 'complete'. See ARCHITECTURE.md.
     */
    protected dispatchFileProgress(file: FileState): void {
        this.dispatchEngineEvent('file-progress', {
            id: file.id, progress: file.progress, status: file.status, file
        });
        this.markFilesChanged(file.id);
    }

    /**
     * Substrate event — fires whenever a file's status transitions.
     * `oldStatus !== newStatus` is guaranteed (no-op mutations are
     * suppressed in `mutateFileState`).
     */
    protected dispatchFileStatusChanged(
        file: FileState,
        oldStatus: FileState['status'],
        newStatus: FileState['status']
    ): void {
        this.dispatchEngineEvent('file-status-change', {
            id: file.id, oldStatus, newStatus, file
        });
        this.markFilesChanged(file.id);
    }

    /**
     * Substrate event — fires whenever a field on a FileState OTHER than
     * `progress` or `status` changes. Catch-all post-mutation refresh
     * signal for the renderer (`previewUrl` arriving from
     * `generatePreview`, `metadata` / `downloadUrl` / `name` returned
     * from a successful upload handler, etc.).
     *
     * Progress and status have their own dedicated events
     * (`file-progress`, `file-status-change`) so subscribers can opt
     * into the granularity they care about.
     */
    protected dispatchFileUpdated(file: FileState): void {
        this.dispatchEngineEvent('file-update', { file });
        this.markFilesChanged(file.id);
    }

    // ========================================================================
    // PERSISTED UI STATE
    // ========================================================================

    /**
     * Persisted UI state (core `createStateStore()`, SPEC §12.17): the host's
     * store when there is one, else the engine's own over `element`. Reads
     * `storageKey` / `loadStateCallback` / `saveStateCallback` from the live
     * config on every call — unset key = everything is a no-op. Default store:
     * `localStorage['km-state:<tag>:<storage-key>']`.
     */
    protected get stateStore(): StateStore<DropzoneState> {
        if (this.host?.stateStore) return this.host.stateStore;
        return (this.ownStateStore ??= createStateStore<DropzoneState>(this.element, {
            getConfig: () => this.config,
            toContext: (data) => this.ctx(data),
        }));
    }
    private ownStateStore: StateStore<DropzoneState> | null = null;
}
