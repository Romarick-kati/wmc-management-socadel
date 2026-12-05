import { api, del, fetchBlob, saveBlob } from './api';

export interface AttRow {
  id: number; original_name: string; mime_type: string | null; category: string; size_bytes: number | null;
  created_at: string; uploaded_by_name?: string | null; work_order_id: number | null; wo_number?: string | null;
  incident_id: number; incident_number: string;
}

export const isPhotoRow = (a: { category: string; mime_type: string | null }) =>
  a.category.includes('photo') || (a.mime_type ?? '').startsWith('image/');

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

/** Every attachment of every incident, each with its incident number and folder. */
export async function loadAllAttachments(): Promise<AttRow[]> {
  const incidents: { id: number; incident_number: string }[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await api.get<{ data: { id: number; incident_number: string }[] }>(`/incidents?per_page=100&page=${page}`);
    incidents.push(...r.data);
    if (r.data.length < 100) break;
  }
  const lists = await Promise.all(incidents.map((i) =>
    api.get<{ data: Omit<AttRow, 'incident_id' | 'incident_number'>[] }>(`/incidents/${i.id}/attachments`)
      .then((r) => r.data.map((a) => ({ ...a, incident_id: i.id, incident_number: i.incident_number })))
      .catch(() => [] as AttRow[])));
  return lists.flat().sort((x, y) => (y.created_at > x.created_at ? 1 : -1));
}
