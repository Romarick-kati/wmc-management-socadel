// Front-end mirror of the backend step catalogue (app/Libraries/Workflow.php).
export type FieldType = 'text' | 'area' | 'bool' | 'int' | 'float' | 'dt' | 'select';
export interface FieldDef {
  name: string;
  type: FieldType;
  req?: boolean;
  options?: { value: string; label: string }[]; // label = dictionary key
  labelKey?: string; // overrides f.<name>
  wide?: boolean;
  /** Shown and sent only when another field has this value (for example the blockage details need "Yes"). */
  when?: { name: string; equals: boolean | string };
}
export interface StepDef {
  key: string;
  no: string;
  scope: 'incident' | 'work_order';
  requires: string[];
  fields: FieldDef[];
  phase: 2 | 3 | 4 | 5;
}

const opt = (prefix: string, values: string[]) => values.map((v) => ({ value: v, label: `${prefix}.${v}` }));
export const CHANNELS = ['phone', 'sms', 'whatsapp', 'email', 'radio', 'internal_app', 'customer_request', 'agent_report', 'other'];
export const SOURCES = ['customer', 'contact_center', 'ccr', 'exploitation', 'field_team', 'scada', 'agent', 'other'];
export const PRIORITIES = ['P0', 'P1', 'P2', 'P3'];
export const INCIDENT_STATUSES = ['New', 'Assigned', 'InProgress', 'Resolved', 'Closed', 'OnHold'];
export const WO_STATUSES = ['Created', 'Assigned', 'InProgress', 'Done', 'OnHold', 'Closed'];
export const TEAM_AVAILABILITY = ['Available', 'Assigned', 'InIntervention', 'Unavailable'];
export const NETWORK_STATUSES = ['ToProcess', 'InProgress', 'Updated', 'OnHold', 'Closed'];
export const NETWORK_SYSTEMS = ['sig', 'scada', 'dao', 'technical_data', 'plans_diagrams', 'knowledge_base'];
export const channelOptions = opt('ch', CHANNELS);
export const sourceOptions = opt('src', SOURCES);

const T = (name: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, type: 'area', ...extra });
const B = (name: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, type: 'bool', ...extra });
const DT = (name: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, type: 'dt', ...extra });

export const STEPS: Record<string, StepDef> = {
  qualify: { key: 'qualify', no: '3', scope: 'incident', requires: [], phase: 2, fields: [ { name: 'symptoms', type: 'text' },
    T('confirmed_location', { type: 'text' }), { name: 'latitude', type: 'float' }, { name: 'longitude', type: 'float' },
    T('incident_type', { type: 'text' }), T('consolidated_description'), T('identified_asset', { type: 'text' }),
  ] },
  safety: { key: 'safety', no: '4a', scope: 'incident', requires: ['qualify'], phase: 2, fields: [ { name: 'material_risk', type: 'text' }, { name: 'environmental_risk', type: 'text' },
    { name: 'level', type: 'select' }, { name: 'imminent_danger', type: 'select' }, T('danger_people'), { name: 'field_information', type: 'select' }, T('consulted_actors', { type: 'text' }), T('notes'),
  ] },
  impact: { key: 'impact', no: '4b', scope: 'incident', requires: ['safety'], phase: 2, fields: [
    { name: 'level', type: 'select' }, T('extent'), T('service_impact'), { name: 'customers_affected', type: 'int' }, { name: 'sensitive_client', type: 'text' }, { name: 'customers_band', type: 'select' }, T('network_impact'),
    T('zone_sensitivity'), T('consulted_actors', { type: 'text' }), T('notes'),
  ] },
  priority: { key: 'priority', no: '4c', scope: 'incident', requires: ['safety', 'impact'], phase: 2, fields: [ { name: 'requalification_reason', type: 'text' }, { name: 'unit_proposed_priority', type: 'text' },
    { name: 'priority', type: 'select', req: true, options: opt('p', PRIORITIES) }, T('justification'),
  ] },
  orient: { key: 'orient', no: '5', scope: 'incident', requires: ['priority'], phase: 3, fields: [
    { name: 'target_unit_id', type: 'select', req: true }, { name: 'notification_means', type: 'select', options: opt('nm', ['message', 'phone', 'radio']) }, T('notes'),
  ] },
  preparation: { key: 'preparation', no: '8', scope: 'work_order', requires: [], phase: 3, fields: [ { name: 'competency', type: 'text' }, { name: 'materials_status', type: 'text' },
    B('competencies_checked'), B('materials_prepared'), B('resources_validated'), T('safety_instructions'), T('coordination_notes'),
  ] },
  planning: { key: 'planning', no: '9', scope: 'work_order', requires: ['preparation'], phase: 3, fields: [
    DT('planned_start'), DT('planned_end'), T('permits_authorisations'), T('network_constraints'), T('stakeholder_information'),
  ] },
  team_designation: { key: 'team_designation', no: '10', scope: 'work_order', requires: ['planning'], phase: 3, fields: [
    { name: 'team_id', type: 'select', req: true }, T('team_leader', { type: 'text' }), T('briefing_notes'),
  ] },
  monitoring: { key: 'monitoring', no: '11', scope: 'work_order', requires: ['team_designation'], phase: 3, fields: [
    T('follow_up', { req: true }), T('escalation'),
  ] },
  ccr: { key: 'ccr', no: '12', scope: 'work_order', requires: ['team_designation'], phase: 4, fields: [
    T('manoeuvres'), B('consignation_required'), B('consignation_done'), B('agreement_given'), T('notes'),
  ] },
  departure: { key: 'departure', no: '13', scope: 'work_order', requires: ['team_designation'], phase: 4, fields: [ { name: 'departure_confirmation', type: 'text' }, { name: 'materials_check', type: 'text' },
    B('departure_confirmed', { req: true }), B('materials_checked'), DT('eta'),
  ] },
  arrival: { key: 'arrival', no: '14', scope: 'work_order', requires: ['departure'], phase: 4, fields: [ { name: 'arrival_status', type: 'text' }, { name: 'site_safety', type: 'text' }, { name: 'contact_status', type: 'text' },
    DT('arrived_at', { req: true }), B('area_secured'), T('contact_person', { type: 'text' }),
  ] },
  diagnosis: { key: 'diagnosis', no: '15', scope: 'work_order', requires: ['arrival'], phase: 4, fields: [ { name: 'diagnosis_result', type: 'text' },
    T('situation_analysis'), T('fault_location'), T('tests_measurements'), T('estimated_time', { type: 'text' }),
  ] },
  blockage: { key: 'blockage', no: '16', scope: 'work_order', requires: ['diagnosis'], phase: 4, fields: [
    B('blocked', { req: true }),
    { name: 'status', type: 'select', labelKey: 'f.blockage_status', when: { name: 'blocked', equals: true }, req: true, options: opt('iv', ['Blocked', 'WaitingResource', 'WaitingConsignation', 'WaitingAuthorisation']) },
    T('reason', { when: { name: 'blocked', equals: true }, req: true }), T('responsible', { type: 'text', when: { name: 'blocked', equals: true } }), T('expected_action', { when: { name: 'blocked', equals: true } }), T('delay', { type: 'text', when: { name: 'blocked', equals: true } }), T('escalation', { when: { name: 'blocked', equals: true } }),
  ] },
  blockage_resolved: { key: 'blockage_resolved', no: '16a', scope: 'work_order', requires: ['blockage'], phase: 4, fields: [T('resolution_notes')] },
  execution: { key: 'execution', no: '17', scope: 'work_order', requires: ['blockage'], phase: 4, fields: [ { name: 'authorisation_status', type: 'text' },
    T('work_done', { req: true }), T('tests_checks'),
  ] },
  t1: { key: 't1', no: '18', scope: 'work_order', requires: ['execution'], phase: 4, fields: [
    DT('restored_at'), { name: 'restoration_status', type: 'text' }, T('service_restored'), T('temporary_solution'), T('follow_up_needed'),
  ] },
  t2: { key: 't2', no: '19', scope: 'work_order', requires: ['execution'], phase: 4, fields: [
    DT('completed_at'), T('resolution'), T('final_tests'), B('returned_to_service'),
  ] },
  field_report: { key: 'field_report', no: '20', scope: 'work_order', requires: ['execution'], phase: 4, fields: [ { name: 'report_status', type: 'text' },
    T('work_summary', { req: true }), DT('actual_start'), DT('actual_end'), T('attachments_note'), B('team_signature'),
  ] },
  wmc_validation: { key: 'wmc_validation', no: '21', scope: 'work_order', requires: ['field_report'], phase: 5, fields: [
    { name: 'decision', type: 'select', req: true, options: opt('dec', ['Approved', 'Requires Correction']) }, T('comments', { req: true }),
  ] },
  network_decision: { key: 'network_decision', no: '22', scope: 'work_order', requires: ['wmc_validation'], phase: 5, fields: [
    B('network_modified', { req: true }), T('comment'),
  ] },
  gtr_sheet: { key: 'gtr_sheet', no: '23', scope: 'work_order', requires: ['network_decision'], phase: 5, fields: [
    T('location'), T('assets'), { name: 'modified_data', type: 'text', req: true }, T('evidence_notes'), B('sheet_validated', { req: true }),
  ] },
  reference_update: { key: 'reference_update', no: '24', scope: 'work_order', requires: ['gtr_sheet'], phase: 5, fields: [
    B('sig_updated'), B('scada_updated'), B('dao_updated'),
    B('quality_checked', { req: true }), T('comments'),
  ] },
  wo_closure: { key: 'wo_closure', no: '25', scope: 'work_order', requires: ['wmc_validation'], phase: 5, fields: [
    B('final_check', { req: true }), T('comments'),
  ] },
  closure: { key: 'closure', no: '25', scope: 'incident', requires: ['wo_closure'], phase: 5, fields: [
    B('supervisor_validation'), T('customer_satisfaction'), B('archiving_done'), T('comments'),
  ] },
  kpi_archive: { key: 'kpi_archive', no: '26', scope: 'incident', requires: ['closure'], phase: 5, fields: [
    T('comments'),
  ] },
  rex: { key: 'rex', no: '27', scope: 'incident', requires: ['kpi_archive'], phase: 5, fields: [ { name: 'rex_status', type: 'text' },
    T('causes_analysis'), T('corrective_actions'), T('lessons_learned'), T('good_practices'),
  ] },
};

export const WO_STEP_ORDER = [
  'preparation', 'planning', 'team_designation', 'monitoring', 'ccr', 'departure', 'arrival', 'diagnosis',
  'blockage', 'blockage_resolved', 'execution', 't1', 't2', 'field_report', 'wmc_validation', 'network_decision',
  'gtr_sheet', 'reference_update', 'wo_closure',
];

/** The 26 official steps (step 4 has three sub-steps). actor = lane of the consolidated workflow chart. */
export const OFFICIAL_STEPS: { no: string; phase: 1 | 2 | 3 | 4 | 5; actor: string; where: string; status?: 'outside' | 'partial' }[] = [
  { no: '1', phase: 1, actor: 'sources', where: '', status: 'outside' },
  { no: '2', phase: 1, actor: 'wmc', where: '/incidents' },
  { no: '3', phase: 2, actor: 'wmc', where: '/qualification' },
  { no: '4a', phase: 2, actor: 'wmc', where: '/qualification' },
  { no: '4b', phase: 2, actor: 'wmc', where: '/qualification' },
  { no: '4c', phase: 2, actor: 'wmc', where: '/qualification' },
  { no: '5', phase: 3, actor: 'wmc', where: '/coordination' },
  { no: '6', phase: 3, actor: 'wmc', where: '/work-orders' },
  { no: '7', phase: 3, actor: 'wmc', where: '/work-orders', status: 'partial' },
  { no: '8', phase: 3, actor: 'et', where: '/work-orders' },
  { no: '9', phase: 3, actor: 'et', where: '/work-orders' },
  { no: '10', phase: 3, actor: 'et', where: '/work-orders' },
  { no: '11', phase: 3, actor: 'et', where: '/work-orders' },
  { no: '12', phase: 4, actor: 'ccr', where: '/interventions' },
  { no: '13', phase: 4, actor: 'field', where: '/interventions' },
  { no: '14', phase: 4, actor: 'field', where: '/interventions' },
  { no: '15', phase: 4, actor: 'field', where: '/interventions' },
  { no: '16', phase: 4, actor: 'field', where: '/interventions' },
  { no: '16a', phase: 4, actor: 'field', where: '/interventions' },
  { no: '17', phase: 4, actor: 'field', where: '/interventions' },
  { no: '18', phase: 4, actor: 'field', where: '/interventions' },
  { no: '19', phase: 4, actor: 'field', where: '/interventions' },
  { no: '20', phase: 4, actor: 'field', where: '/interventions' },
  { no: '21', phase: 5, actor: 'wmc', where: '/validation' },
  { no: '22', phase: 5, actor: 'wmc', where: '/network' },
  { no: '23', phase: 5, actor: 'gtr', where: '/network' },
  { no: '24', phase: 5, actor: 'gtr', where: '/network' },
  { no: '25', phase: 5, actor: 'wmc', where: '/validation' },
  { no: '26', phase: 5, actor: 'wmc', where: '/reports' },
  { no: '27', phase: 5, actor: 'wmc', where: '/reports' },
];
