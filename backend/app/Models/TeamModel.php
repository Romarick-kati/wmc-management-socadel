<?php

namespace App\Models;

use CodeIgniter\Model;

class TeamModel extends Model
{
    protected $table            = 'field_teams';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $protectFields    = true;
    protected $allowedFields    = [
        'latitude', 'longitude', 'geo_status', 'geo_source','name', 'base', 'zone', 'leader_name', 'members', 'availability', 'created_at', 'updated_at'];
    protected $useTimestamps    = false;
}
