import { upload } from './api';

/**
 * Background upload of the files chosen at registration. The registration is saved first and the user is
 * taken to the incident at once; the files are sent in batches, and the progress is shown in a banner.
 */
export interface UploadJob { id: number; incidentId: number; label: string; total: number; done: number; state: 'sending' | 'done' | 'error'; message?: string }
type Item = { file: File; category: 'incident_photo' | 'document' };

let jobs: UploadJob[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => { jobs = [...jobs]; listeners.forEach((fn) => fn()); };

export const subscribeUploads = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const uploadJobs = () => jobs;

const BATCH = 4; // files per request

export function queueUpload(incidentId: number, label: string, items: Item[]): void {
  if (!items.length) return;
  const job: UploadJob = { id: ++seq, incidentId, label, total: items.length, done: 0, state: 'sending' };
  jobs = [job, ...jobs];
  emit();
  void run(job, items);
}

async function run(job: UploadJob, items: Item[]) {
  const groups = (['incident_photo', 'document'] as const).map((cat) => items.filter((x) => x.category === cat)).filter((g) => g.length);
  try {
    for (const group of groups) {
      for (let i = 0; i < group.length; i += BATCH) {
        const slice = group.slice(i, i + BATCH);
        const form = new FormData();
        form.append('category', slice[0].category);
        slice.forEach((x) => form.append('files[]', x.file));
        const res = await upload<{ saved: unknown[]; rejected: { name: string; reason: string }[] }>(`/incidents/${job.incidentId}/attachments`, form);
        job.done += slice.length;
        if (res.rejected?.length) job.message = res.rejected.map((x) => `${x.name} (${x.reason})`).join(' · ');
        emit();
      }
    }
    job.state = 'done';
  } catch (e) {
    job.state = 'error';
    job.message = e instanceof Error ? e.message : 'upload';
  }
  emit();
  if (job.state === 'done') setTimeout(() => { jobs = jobs.filter((j) => j.id !== job.id); emit(); }, 4000);
}
