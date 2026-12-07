/**
 * Demo helper for render callbacks: file.status → the icon and tooltip of a row's
 * data-dz-action="row-action" button. The component dispatches the matching store call
 * (pauseFile / resumeFile / retryFile) for the same status; null = no button.
 */

export function getRowActionIcon(status) {
    if (status === 'uploading') return { icon: '⏸', title: 'Pause' };
    if (status === 'paused') return { icon: '▶', title: 'Resume' };
    if (status === 'error') return { icon: '🔄', title: 'Retry' };
    return null;
}
