<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Auth;
use App\Libraries\Settings;

/**
 * Attachments: incident photographs and documents (step 2), field intervention
 * photographs (step 19 "pièces jointes (photos)") and supporting documents.
 * Files are stored OUTSIDE the public folder (writable/uploads) and are only served
 * to authenticated users, after the permission check.
 */
class AttachmentController extends ApiController
{
    private const CATEGORIES_INCIDENT = ['incident_photo', 'document'];
    /** Files that can run code (scripts, executables, server pages) are never accepted. */
    private const BLOCKED_EXT = ['php', 'phtml', 'phar', 'php3', 'php4', 'php5', 'asp', 'aspx', 'jsp', 'cgi', 'pl', 'py', 'rb', 'sh', 'bash', 'zsh', 'bat', 'cmd', 'com', 'exe', 'msi', 'scr', 'dll', 'vbs', 'vbe', 'ps1', 'js', 'jse', 'wsf', 'jar', 'app', 'apk', 'html', 'htm', 'svg', 'xhtml', 'xml'];
    private const CATEGORIES_WO       = ['field_photo', 'document'];

    /** Accepted real content types (checked with finfo, never trusting the browser) per extension. */
    private const MIMES = [
        'jpg'  => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 'webp' => ['image/webp'],
        'pdf'  => ['application/pdf'],
        'doc'  => ['application/msword', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
        'xls'  => ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
        'csv'  => ['text/csv', 'text/plain', 'application/csv'],
        'txt'  => ['text/plain'],
    ];
    private const INLINE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

    /** Every attachment in the system, of every incident (archived ones included), with its incident number and folder. */
    public function listAll()
    {
        if ($deny = Access::deny('attachments')) { return $deny; }
        $q = trim((string) $this->request->getGet('q'));
        $b = db_connect()->table('attachments a')
            ->select('a.id, a.incident_id, a.work_order_id, a.category, a.original_name, a.mime_type, a.size_bytes, a.created_at, u.full_name AS uploaded_by_name, w.wo_number, w.team_id, t.name AS team_name, i.incident_number')
            ->join('incidents i', 'i.id = a.incident_id', 'left')
            ->join('users u', 'u.id = a.uploaded_by', 'left')
            ->join('work_orders w', 'w.id = a.work_order_id', 'left')
            ->join('field_teams t', 't.id = w.team_id', 'left');
        if ($q !== '') {
            $b->groupStart()->like('a.original_name', $q)->orLike('i.incident_number', $q)->orLike('w.wo_number', $q)->groupEnd();
        }

        return $this->ok(['data' => $b->orderBy('a.id', 'DESC')->get()->getResultArray()]);
    }

    public function listForIncident($id = null)
    {
        if ($deny = Access::deny('attachments')) { return $deny; }
        $rows = db_connect()->table('attachments a')
            ->select('a.id, a.incident_id, a.work_order_id, a.category, a.original_name, a.mime_type, a.size_bytes, a.sha256, a.description, a.created_at, u.full_name AS uploaded_by_name, w.wo_number')
            ->join('users u', 'u.id = a.uploaded_by', 'left')
            ->join('work_orders w', 'w.id = a.work_order_id', 'left')
            ->where('a.incident_id', (int) $id)->orderBy('a.id', 'DESC')->get()->getResultArray();

        return $this->ok(['data' => $rows, 'limits' => $this->limits()]);
    }

    public function listForWorkOrder($id = null)
    {
        if ($deny = Access::deny('attachments')) { return $deny; }
        $rows = db_connect()->table('attachments a')
            ->select('a.id, a.incident_id, a.work_order_id, a.category, a.original_name, a.mime_type, a.size_bytes, a.sha256, a.description, a.created_at, u.full_name AS uploaded_by_name, w.wo_number')
            ->join('users u', 'u.id = a.uploaded_by', 'left')
            ->join('work_orders w', 'w.id = a.work_order_id', 'left')
            ->where('a.work_order_id', (int) $id)->orderBy('a.id', 'DESC')->get()->getResultArray();

        return $this->ok(['data' => $rows, 'limits' => $this->limits()]);
    }

    public function uploadToIncident($id = null)
    {
        $incident = db_connect()->table('incidents')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $incident) { return $this->fail('Incident not found.', 404); }

        return $this->store((int) $incident['id'], null, self::CATEGORIES_INCIDENT, 'attachment_added', '2', 'reception');
    }

    public function uploadToWorkOrder($id = null)
    {
        $wo = db_connect()->table('work_orders')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $wo) { return $this->fail('Work order not found.', 404); }

        return $this->store((int) $wo['incident_id'], (int) $wo['id'], self::CATEGORIES_WO, 'attachment_added', '19', 'execution');
    }

    public function download($id = null)
    {
        return $this->send((int) $id, false);
    }

    public function view($id = null)
    {
        return $this->send((int) $id, true);
    }

    private function limits(): array
    {
        return [
            'max_size_mb'    => (int) Settings::get('attachments.max_size_mb'),
            'photo_types'    => Settings::get('attachments.photo_types'),
            'document_types' => Settings::get('attachments.document_types'),
        ];
    }

    private function store(int $incidentId, ?int $woId, array $categories, string $stepKey, string $stepNo, string $module)
    {
        if ($deny = Access::deny('attachments')) { return $deny; }

        $in       = $this->request->getPost();
        $category = (string) ($in['category'] ?? '');
        if (! in_array($category, $categories, true)) {
            return $this->fail('Invalid category.', 422, ['category' => 'invalid']);
        }
        $description = isset($in['description']) ? mb_substr(trim((string) $in['description']), 0, 255) : null;

        $files = [];
        foreach ($this->request->getFiles() as $group) {
            foreach (is_array($group) ? $group : [$group] as $f) { $files[] = $f; }
        }
        if (! $files) {
            return $this->fail('No file received.', 422, ['file' => 'required']);
        }

        $maxBytes   = (int) Settings::get('attachments.max_size_mb') * 1024 * 1024;
        $db         = db_connect();
        $saved      = [];
        $rejected   = [];

        foreach ($files as $file) {
            $name = $file->getClientName();
            if (! $file->isValid() || $file->hasMoved()) { $rejected[] = ['name' => $name, 'reason' => 'upload_failed']; continue; }
            $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            // Any type is accepted, except files that can run code on a computer or a server (security).
            if (in_array($ext, self::BLOCKED_EXT, true) || $ext === '') { $rejected[] = ['name' => $name, 'reason' => $ext === '' ? 'no_extension' : 'type_not_allowed']; continue; }
            if ($file->getSize() > $maxBytes || $file->getSize() === 0) { $rejected[] = ['name' => $name, 'reason' => 'size']; continue; }
            $real = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getTempName()) ?: 'application/octet-stream';
            // the type follows the content: an image is a photo, any other file is a document (documents of any type are accepted)
            $isImage = str_starts_with($real, 'image/');
            // a file named as an image that is not an image (renamed or damaged) is refused; any other non-image is a document
            if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'heic'], true) && ! $isImage && $category !== 'document') {
                $rejected[] = ['name' => $name, 'reason' => 'content_mismatch']; continue;
            }
            $fileCategory = ($category !== 'document' && $isImage) ? $category : 'document';

            // the folder limits set by the administrator (number of files, total megabytes)
            $folderQ = db_connect()->table('attachments')->select('COUNT(*) AS n, COALESCE(SUM(size_bytes),0) AS bytes')->where('incident_id', $incidentId);
            $folderQ = $woId === null ? $folderQ->where('work_order_id IS NULL', null, false) : $folderQ->where('work_order_id', $woId);
            $now = $folderQ->get()->getRowArray();
            if ((int) $now['n'] + 1 > (int) Settings::get('attachments.max_files_per_folder')) { $rejected[] = ['name' => $name, 'reason' => 'folder_full']; continue; }
            if ((int) $now['bytes'] + $file->getSize() > (int) Settings::get('attachments.max_mb_per_folder') * 1048576) { $rejected[] = ['name' => $name, 'reason' => 'folder_size']; continue; }

            // the same file is kept once per folder (registration, or one work order): no double storage
            $dupHash = hash_file('sha256', $file->getTempName());
            $dupQ = db_connect()->table('attachments')->where('sha256', $dupHash)->where('incident_id', $incidentId);
            $dupQ = $woId === null ? $dupQ->where('work_order_id IS NULL', null, false) : $dupQ->where('work_order_id', $woId);
            if ($dupQ->countAllResults() > 0) { $rejected[] = ['name' => $name, 'reason' => 'already_in_folder']; continue; }

            $dir = WRITEPATH . 'uploads/attachments/' . date('Y/m');
            if (! is_dir($dir) && ! mkdir($dir, 0775, true) && ! is_dir($dir)) { $rejected[] = ['name' => $name, 'reason' => 'storage']; continue; }
            $stored = bin2hex(random_bytes(20));
            $hash   = hash_file('sha256', $file->getTempName());
            $size   = $file->getSize();
            $file->move($dir, $stored);

            // a TIFF or HEIC photo is converted to JPEG so that it shows in the browser; the JPEG replaces it
            if ($category !== 'document' && in_array($ext, \App\Libraries\ImageConverter::CONVERTIBLE, true)) {
                $jpeg = $dir . '/' . $stored . '.jpg';
                if (\App\Libraries\ImageConverter::toJpeg($dir . '/' . $stored, $jpeg)) {
                    @unlink($dir . '/' . $stored);
                    $stored = $stored . '.jpg';
                    $name   = preg_replace('/\.[^.]+$/', '', $name) . '.jpg';
                    $real   = 'image/jpeg';
                    $size   = (int) filesize($jpeg);
                    $hash   = hash_file('sha256', $jpeg);
                }
            }

            $db->table('attachments')->insert([
                'incident_id'   => $incidentId, 'work_order_id' => $woId, 'category' => $fileCategory,
                'original_name' => mb_substr(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/', '_', $name), 0, 255),
                'stored_name'   => date('Y/m') . '/' . $stored, 'mime_type' => $real, 'size_bytes' => $size, 'sha256' => $hash,
                'description'   => $description ?: null, 'uploaded_by' => Auth::id(), 'created_at' => \App\Libraries\Clock::now(),
            ]);
            $attId = (int) $db->insertID();
            $this->journal($incidentId, $woId, $stepKey, $stepNo, ['attachment_id' => $attId, 'name' => $name, 'category' => $fileCategory, 'size_bytes' => $size]);
            $saved[] = ['id' => $attId, 'name' => $name];
        }

        $code = $saved ? 201 : 422;

        return $this->response->setStatusCode($code)->setJSON([
            'message' => $saved ? 'Attachments saved.' : 'No file was accepted.',
            'saved'   => $saved, 'rejected' => $rejected, 'errors' => (object) [],
        ]);
    }

    private function send(int $id, bool $inline)
    {
        if ($deny = Access::deny('attachments')) { return $deny; }
        $a = db_connect()->table('attachments')->where('id', $id)->get()->getRowArray();
        if (! $a) { return $this->fail('Attachment not found.', 404); }
        $path = WRITEPATH . 'uploads/attachments/' . $a['stored_name'];
        if (! is_file($path)) { return $this->fail('File missing on the server.', 410); }

        $disp = ($inline && in_array($a['mime_type'], self::INLINE, true)) ? 'inline' : 'attachment';
        $safe = str_replace(['"', "\r", "\n"], '', $a['original_name']);

        return $this->response
            ->setHeader('Content-Type', $a['mime_type'])
            ->setHeader('Content-Disposition', $disp . '; filename="' . $safe . '"; filename*=UTF-8\'\'' . rawurlencode($a['original_name']))
            ->setHeader('X-Content-Type-Options', 'nosniff')
            ->setHeader('Cache-Control', 'private, max-age=300')
            ->setBody(file_get_contents($path));
    }

    /** The incident folder: all its attachments, grouped by work order and category, as one ZIP download. */
    public function folderForIncident($id = null)
    {
        if ($deny = Access::deny('attachments')) { return $deny; }
        $db = db_connect();
        $inc = $db->table('incidents')->select('incident_number')->where('id', (int) $id)->get()->getRowArray();
        if (! $inc) { return $this->fail('Incident not found.', 404); }
        $rows = $db->table('attachments a')->select('a.stored_name, a.original_name, a.category, a.work_order_id, w.wo_number')
            ->join('work_orders w', 'w.id = a.work_order_id', 'left')
            ->groupStart()->where('a.incident_id', (int) $id)->orWhere('w.incident_id', (int) $id)->groupEnd()
            ->orderBy('a.id', 'ASC')->get()->getResultArray();

        $zip = new \App\Libraries\StoredZip();
        $used = [];
        $missing = 0;
        foreach ($rows as $r) {
            $path = WRITEPATH . 'uploads/attachments/' . $r['stored_name'];
            if (! is_file($path)) { $missing++; continue; }
            $folder = $r['wo_number'] ? preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $r['wo_number']) : 'incident';
            $name = $folder . '/' . preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $r['category']) . '/' . preg_replace('/[^\p{L}\p{N}._ -]/u', '_', (string) $r['original_name']);
            $base = $name; $n = 2;
            while (isset($used[$name])) { $name = preg_replace('/(\.[^.\/]*)?$/', ' (' . $n++ . ')$0', $base, 1); }
            $used[$name] = true;
            $zip->add($name, (string) file_get_contents($path));
        }
        if ($rows === []) { return $this->fail('This incident has no attachments.', 404); }

        return $this->response
            ->setHeader('Content-Type', 'application/zip')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $inc['incident_number'] . '-folder.zip"')
            ->setHeader('X-Content-Type-Options', 'nosniff')
            ->setBody($zip->output());
    }
}
