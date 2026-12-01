<?php

namespace App\Database\Seeds;

use CodeIgniter\Database\Seeder;

/**
 * One account per role listed in CDC section 13.3.
 * The default password is a TEMPORARY value: change it before any real use.
 * Run:  php spark db:seed UserSeeder
 */
class UserSeeder extends Seeder
{
    public function run()
    {
        $password = (string) env('wmc.seedPassword', '');
        if ($password === '') {
            if (ENVIRONMENT === 'production') {
                throw new \RuntimeException('Set wmc.seedPassword in .env before seeding a production database.');
            }
            $password = 'Socadel@2026'; // development and test only
        }
        $now      = date('Y-m-d H:i:s');

        $accounts = [
            ['Administrateur WMC',            'admin@socadel.local',      'administrator'],
            ['Superviseur WMC',               'superviseur@socadel.local','wmc_supervisor'],
            ['Opérateur WMC',                 'operateur@socadel.local',  'wmc_operator'],
            ['Responsable Référentiel Réseau','referentiel@socadel.local','network_reference_manager'],
            ["Chef d'Équipe",                 'chef.equipe@socadel.local','team_leader'],
            ['Technicien Terrain',            'technicien@socadel.local', 'field_technician'],
        ];

        foreach ($accounts as [$name, $email, $role]) {
            if ($this->db->table('users')->where('email', $email)->countAllResults() > 0) {
                continue;
            }
            $this->db->table('users')->insert([
                'full_name'     => $name,
                'email'         => $email,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'role'          => $role,
                'language'      => 'fr',
                'is_active'     => 1,
                'created_at'    => $now,
            ]);
        }
    }
}
