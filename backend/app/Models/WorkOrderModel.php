<?php

namespace App\Models;

use CodeIgniter\Model;

class WorkOrderModel extends Model
{
    protected $table            = 'work_orders';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $protectFields    = true;
    protected $allowedFields    = ['wo_number', 'incident_id', 'intervention_type', 'actions', 'skills', 'materials', 'resources', 'authorisations', 'team_id', 'team_leader', 'status', 'intervention_status', 'network_modified', 'created_by', 'created_at', 'updated_at'];
    protected $useTimestamps    = false;
}
