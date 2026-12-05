<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Home::index');

// CORS pre-flight requests (answered by the 'wmccors' filter)
$routes->options('(:any)', static fn () => '');

$routes->group('api', static function (RouteCollection $routes) {
    // Public
    $routes->post('auth/login', 'AuthController::login');

    // Authenticated
    $routes->group('', ['filter' => 'auth'], static function (RouteCollection $routes) {
        $routes->get('auth/me', 'AuthController::me');
        $routes->post('auth/logout', 'AuthController::logout');
        $routes->put('auth/language', 'AuthController::language');
        $routes->post('auth/avatar', 'AuthController::uploadAvatar');
        $routes->get('auth/avatar', 'AuthController::avatar');

        $routes->get('stats', 'StatsController::index');
        $routes->get('time', 'TimeController::now');
        $routes->get('analytics', 'AnalyticsController::index');
        $routes->get('access-requests', 'AccessRequestController::index');
        $routes->post('access-requests', 'AccessRequestController::create');
        $routes->post('access-requests/(:num)/approve', 'AccessRequestController::approve/$1');
        $routes->post('access-requests/(:num)/reject', 'AccessRequestController::reject/$1');

        // Archive (incidents, work orders) and permanent removal of unused reference data
        $routes->delete('incidents/(:num)', 'TrashController::deleteIncident/$1');
        $routes->delete('work-orders/(:num)', 'TrashController::deleteWorkOrder/$1');
        $routes->delete('units/(:num)', 'TrashController::deleteUnit/$1');
        $routes->delete('field-teams/(:num)', 'TrashController::deleteTeam/$1');
        $routes->delete('attachments/(:num)', 'TrashController::deleteAttachment/$1');
        $routes->get('trash', 'AdminController::trash');
        $routes->get('trash/incidents/(:num)', 'AdminController::archivedIncident/$1');
        $routes->delete('trash/incidents/(:num)/permanent', 'AdminController::deleteArchivedIncident/$1');
        $routes->post('trash/incidents/(:num)/restore', 'AdminController::restoreIncident/$1');
        $routes->post('trash/work-orders/(:num)/restore', 'AdminController::restoreWorkOrder/$1');

        // Read-only database viewer (administrator)
        $routes->get('db/tables', 'AdminController::dbTables');
        $routes->get('db/tables/(\w+)', 'AdminController::dbRows/$1');
        $routes->get('config', 'SettingsController::config');
        $routes->get('settings', 'SettingsController::index');
        $routes->put('settings/(.+)', 'SettingsController::update/$1');

        // Proposed features (switchable in Settings)
        $routes->get('notifications', 'NotificationController::index');
        $routes->post('notifications/read-all', 'NotificationController::readAll');
        $routes->post('notifications/(:num)/read', 'NotificationController::read/$1');
        $routes->get('map/incidents', 'MapPlanningController::map');
        $routes->get('export/incidents.csv', 'ExportController::incidents');
        $routes->get('export/work-orders.csv', 'ExportController::workOrders');
        $routes->get('planning', 'MapPlanningController::planning');

        // Attachments (incident photos/documents, field photos)
        $routes->get('attachments', 'AttachmentController::listAll');
        $routes->get('incidents/(:num)/attachments', 'AttachmentController::listForIncident/$1');
        $routes->get('incidents/(:num)/attachments/folder', 'AttachmentController::folderForIncident/$1');
        $routes->post('incidents/(:num)/position', 'IncidentController::setPosition/$1');
        $routes->post('incidents/(:num)/travel', 'IncidentController::travel/$1');
        $routes->post('incidents/(:num)/attachments', 'AttachmentController::uploadToIncident/$1');
        $routes->get('work-orders/(:num)/attachments', 'AttachmentController::listForWorkOrder/$1');
        $routes->post('work-orders/(:num)/travel', 'WorkOrderController::autoTravel/$1');
        $routes->post('work-orders/(:num)/attachments', 'AttachmentController::uploadToWorkOrder/$1');
        $routes->get('attachments/(:num)/download', 'AttachmentController::download/$1');
        $routes->get('attachments/(:num)/view', 'AttachmentController::view/$1');

        // Steps 1-5 and 24, 26 (incident scope)
        $routes->get('incidents', 'IncidentController::index');
        $routes->post('incidents', 'IncidentController::create');
        $routes->get('incidents/(:num)', 'IncidentController::show/$1');
        $routes->put('incidents/(:num)', 'IncidentController::update/$1');
        $routes->post('incidents/(:num)/geocode', 'IncidentController::geocode/$1');
        $routes->get('incidents/(:num)/duplicates', 'IncidentController::duplicates/$1');
        $routes->post('incidents/(:num)/steps/(:segment)', 'WorkflowController::incidentStep/$1/$2');

        // Steps 6-21 (work order scope)
        $routes->get('work-orders', 'WorkOrderController::index');
        $routes->post('work-orders', 'WorkOrderController::create');
        $routes->get('work-orders/eligible', 'WorkOrderController::eligible');
        $routes->get('work-orders/(:num)', 'WorkOrderController::show/$1');
        $routes->post('work-orders/(:num)/steps/(:segment)', 'WorkflowController::workOrderStep/$1/$2');

        // Teams and exploitation units
        $routes->get('field-teams', 'ReferenceController::teams');
        $routes->post('field-teams', 'ReferenceController::createTeam');
        $routes->put('field-teams/(:num)', 'ReferenceController::updateTeam/$1');
        $routes->get('units', 'ReferenceController::units');
        $routes->post('units', 'ReferenceController::createUnit');
        $routes->put('units/(:num)', 'ReferenceController::updateUnit/$1');

        // Steps 22-23
        $routes->get('network-tasks', 'NetworkTaskController::index');
        $routes->put('network-tasks/(:num)', 'NetworkTaskController::update/$1');
    });
});
