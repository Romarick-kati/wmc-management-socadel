<?php

namespace App\Models;

use CodeIgniter\Model;

class UserModel extends Model
{
    protected $table            = 'users';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $protectFields    = true;
    protected $allowedFields    = ['full_name', 'email', 'password_hash', 'role', 'language', 'is_active', 'api_token_hash', 'token_expires_at', 'created_at', 'updated_at', 'avatar_path'];
    protected $useTimestamps    = false;
}
