<?php

namespace App\Models;

use CodeIgniter\Model;

class NetworkTaskModel extends Model
{
    protected $table            = 'network_tasks';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $protectFields    = true;
    protected $allowedFields    = ['task_number', 'incident_id', 'work_order_id', 'status', 'modification_type', 'description', 'equipment', 'systems_updated', 'assigned_to', 'notes', 'created_at', 'updated_at', 'closed_at'];
    protected $useTimestamps    = false;
}
