export interface User { id: number; full_name: string; email: string; role: string; language: 'fr' | 'en'; }

export interface Incident {
  id: number; incident_number: string; received_at: string | null; occurred_at: string | null; duplicate_of_id: number | null; duplicate_checked: number | boolean; channel: string | null; channel_detail: string | null; reporter_phone: string | null; town: string | null; quarter: string | null; nearby_places: string | null; geo_status: string | null; geo_source: string | null; geo_query: string | null; geo_points: string | null; source: string | null; reported_location: string | null;
  reporter_information: string | null; location: string | null; latitude: string | null; longitude: string | null;
  description: string | null; related_equipment: string | null; incident_type: string | null; voltage_level: string | null; priority: string | null;
  status: string; current_step: string; target_unit_id: number | null; target_unit_name?: string | null; created_by_name?: string | null;
  created_at: string; updated_at: string | null;
}

export interface WorkOrder {
  id: number; wo_number: string; incident_id: number; intervention_type: string; actions: string;
  skills: string | null; materials: string | null; resources: string | null; authorisations: string | null;
  team_id: number | null; team_name?: string | null; team_leader: string | null; status: string;
  intervention_status: string | null; network_modified: number | null; created_at: string;
  incident_number?: string; priority?: string | null; location?: string | null; validation?: string | null;
}

export interface WfEvent {
  id: number; incident_id: number; work_order_id: number | null; step_key: string; step_no: string;
  data: Record<string, unknown>; user_name?: string | null; created_at: string;
}

export interface Team {
  id: number; name: string; base: string | null; zone: string | null; leader_name: string | null;
  members: string | null; availability: string; work_orders_count?: string;
}
export interface Unit { id: number; name: string; zone: string | null; is_active: string | number; }

export interface NetworkTask {
  id: number; task_number: string; incident_id: number; work_order_id: number; status: string;
  modification_type: string | null; description: string | null; equipment: string | null;
  systems_updated: string[]; assigned_to: string | null; notes: string | null;
  incident_number?: string; wo_number?: string; created_at: string;
}

export interface IncidentDetail {
  incident: Incident; target_unit: Unit | null; work_orders: WorkOrder[]; network_tasks: NetworkTask[]; events: WfEvent[];
}
export interface Paged<T> { data: T[]; meta: { page: number; per_page: number; total: number; pages: number } }

export interface Stats {
  incidents: { total: number; by_status: Record<string, number>; by_priority: Record<string, number>; by_channel: Record<string, number>; by_step: Record<string, number> };
  work_orders: { total: number; by_status: Record<string, number>; by_intervention: Record<string, number>; pending_validation: number };
  teams: Record<string, number>;
  network_tasks: Record<string, number>;
  recent: Incident[];
}

export interface Attachment {
  id: number; incident_id: number; work_order_id: number | null; category: string; original_name: string;
  mime_type: string; size_bytes: number; sha256: string; description: string | null; created_at: string;
  uploaded_by_name: string | null; wo_number: string | null;
}

export interface AppConfig {
  modules: Record<string, boolean>;
  allowed: Record<string, boolean>;
  proposed_modules: string[];
  locked_modules: string[];
  safety_levels: string[];
  impact_levels: string[];
  priority_matrix: Record<string, string> | [];
  checklist: { id: string; fr: string; en: string; required: boolean }[];
  location: { require_text: boolean; require_coordinates: boolean };
  closure: Record<string, boolean>;
  attachments: { max_size_mb: number; photo_types: string[]; document_types: string[] };
  roles: string[];
  role: string;
  step_roles: Record<string, string[]>;
  field_information: string[] | null;
}

export interface Notification {
  id: number; event_type: string; incident_id: number | null; work_order_id: number | null; reference: string | null;
  created_at: string; incident_number: string | null; is_read: boolean;
}

export interface SettingRow {
  key: string; type: 'bool' | 'int' | 'list' | 'json' | 'text'; status: 'confirmed' | 'provisional' | 'unresolved'; group: string;
  source: string; value: unknown; default: unknown; customised: boolean; updated_at: string | null;
}
