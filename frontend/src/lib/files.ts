import { api, del, fetchBlob, saveBlob } from './api';

export interface AttRow {
  id: number; original_name: string; mime_type: string | null; category: string; size_bytes: number | null;
  created_at: string; uploaded_by_name?: string | null; work_order_id: number | null; wo_number?: string | null;
  incident_id: number; incident_number: string; team_name?: string | null;
}

/** A file is a photo when its content is an image (the type follows the file, not the category chosen at upload). */
export const isImageRow = (a: { original_name?: string; mime_type: string | null }) =>
  (a.mime_type ?? '').startsWith('image/') || (!a.mime_type && /\.(jpe?g|png|gif|webp|bmp|tiff?|heic)$/i.test(a.original_name ?? ''));
export const isPhotoRow = (a: { original_name?: string; category?: string; mime_type: string | null }) => isImageRow(a);
/** Translation key of the type shown on the screens: Photo or Document. */
export const kindKey = (a: { original_name?: string; mime_type: string | null }) => (isImageRow(a) ? 'att.kind.photo' : 'att.kind.document');

/** Opens a file in a new tab. The tab opens at once (so a popup blocker does not stop it), then the file is loaded into it. */
export async function openFile(a: { id: number }): Promise<boolean> {
  const tab = window.open('about:blank', '_blank');
  try {
    const url = URL.createObjectURL(await fetchBlob(`/attachments/${a.id}/view`));
    if (tab) tab.location.href = url; else window.location.href = url;
    return true;
  } catch {
    tab?.close();
    return false;
  }
}

export async function downloadFile(a: { id: number; original_name: string }): Promise<boolean> {
  try { saveBlob(await fetchBlob(`/attachments/${a.id}/download`), a.original_name); return true; }
  catch { return false; }
}

export async function deleteFile(id: number): Promise<boolean> {
  try { await del(`/attachments/${id}`); return true; } catch { return false; }
}

/** Every attachment in the system, of every incident (archived ones included), from the server in one call. */
export async function loadAllAttachments(): Promise<AttRow[]> {
  const r = await api.get<{ data: AttRow[] }>('/attachments');
  // the server sends numbers as text: they are converted here, so comparisons between ids work
  return r.data.map((x) => ({
    ...x,
    id: Number(x.id),
    incident_id: Number(x.incident_id),
    work_order_id: x.work_order_id == null ? null : Number(x.work_order_id),
    size_bytes: x.size_bytes == null ? null : Number(x.size_bytes),
  }));
}
