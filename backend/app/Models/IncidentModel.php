<?php

namespace App\Models;

use CodeIgniter\Model;

class IncidentModel extends Model
{
    protected $table            = 'incidents';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'incident_number', 'received_at', 'channel', 'source', 'reporter_information',
        'location', 'reported_location', 'occurred_at', 'duplicate_of_id', 'town', 'quarter', 'reporter_phone', 'nearby_places', 'geo_status', 'geo_source', 'geo_query', 'geo_points', 'latitude', 'longitude', 'description', 'related_equipment',
        'incident_type', 'voltage_level', 'priority', 'status', 'current_step', 'target_unit_id',
        'created_by', 'created_at', 'updated_at',
    ];

    protected bool $allowEmptyInserts = false;
    protected bool $updateOnlyChanged = true;
    protected $useTimestamps          = false;
}
