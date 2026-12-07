/**
 * Demo helper: a line in a kit `.log-panel` for every file a dropzone rejects — its name, the
 * rejection code and the message. (The kit's `data-kmwc-event-log` prints the detail as JSON,
 * where a `File` shows as `{}`, so the `file-reject` detail is mapped to names first.)
 */
import { appendLogLine } from '@keenmate/web-components-devkit/examples';

export function logRejections(dropzone, panel) {
    dropzone.addEventListener('file-reject', (event) => {
        for (const { file, validation } of event.detail.rejectedFiles) {
            appendLogLine(panel, {
                name: `#${dropzone.id} file-reject`,
                detail: `${file.name} [${validation.code}] ${validation.error ?? ''}`,
                variant: 'danger',
            });
        }
    });
}
