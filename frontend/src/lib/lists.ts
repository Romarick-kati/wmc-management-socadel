/**
 * Choice lists from the process document (updated version). Each list is shown as suggestions:
 * the operator can pick a value or type another one. Keys are "step.field".
 */
export const LISTS: Record<string, string[]> = {
  // Process document, step 23: network reference update
  'reference_update.update_status': ['Not Started', 'In Progress', 'Updated', 'Verified', 'Not Required'],
  'reference_update.systems_updated': ['SIG — Geographic information system', 'SCADA — Supervision and control', 'DAO — Drawings and works data', 'Technical data', 'Plans / schematics', 'Knowledge base'],
  // Priority presentation, rule 7: sensitive clients raise the impact
  'impact.sensitive_client': ['Hospital or health centre', 'Emergency centre', 'Security infrastructure', 'Strategic installation', 'Critical telecommunication', 'Essential public infrastructure', 'Other priority client (reference list)'],
  // Priority presentation, rule 8: a change of situation requalifies the priority
  'priority.requalification_reason': ['Significant deterioration', 'Increased aggravation risk or stronger impact', 'Loss of redundancy or major aggravation', 'Immediate danger to people', 'Other'],
  // Priority presentation, rule 9: the requesting unit may propose a priority, it cannot impose one
  'priority.unit_proposed_priority': ['P0', 'P1', 'P2', 'P3'],
  'wo.intervention_type': ['Inspection', 'Diagnosis', 'Repair', 'Replacement', 'Preventive Maintenance', 'Corrective Maintenance', 'Network Restoration', 'Emergency Intervention', 'Emergency maintenance (EM)', 'Other'],
  'preparation.competency': ['Electrical Technician', 'Network Technician', 'Cable Technician', 'Transformer Technician', 'Civil Works Technician', 'Specialist Team', 'Other'],
  'preparation.materials_status': ['Not Started', 'In Preparation', 'Ready', 'Incomplete', 'Not Required'],
  'execution.authorisation_status': ['Pending', 'Approved', 'Rejected', 'Not Required'],
  'rex.rex_status': ['Not Required', 'Required', 'Pending', 'In Progress', 'Completed'],
  'qualify.incident_type': ['Electrical Network Fault', 'Power Outage', 'Equipment Failure', 'Cable Fault', 'Transformer Fault', 'Pole or Structure Damage', 'Electrical Hazard', 'Voltage Problem', 'Fire or Smoke', 'Other'],
  'qualify.symptoms': ['No Power', 'Partial Power Loss', 'Low Voltage', 'High Voltage', 'Intermittent Supply', 'Abnormal Noise', 'Smoke or Burning Smell', 'Visible Equipment Damage', 'Sparks', 'Other'],
  'qualify.identified_asset': ['Transformer', 'Power Line', 'Cable', 'Pole', 'Switch', 'Circuit Breaker', 'Substation', 'Meter', 'Other Equipment', 'Equipment Not Identified'],
  'safety.danger_people': ['No Known Danger', 'Potential Danger', 'Immediate Danger', 'Unknown / Requires Assessment'],
  'safety.material_risk': ['No Known Material Risk', 'Minor Material Risk', 'Significant Material Risk', 'Severe Material Risk', 'Unknown / Requires Assessment'],
  'safety.environmental_risk': ['No Known Environmental Risk', 'Minor Environmental Risk', 'Significant Environmental Risk', 'Severe Environmental Risk', 'Unknown / Requires Assessment'],
  'impact.service_impact': ['No Service Interruption', 'Partial Service Interruption', 'Complete Service Interruption', 'Intermittent Service', 'Degraded Service', 'Not Yet Assessed'],
  'planning.permits_authorisations': ['Not Required', 'Pending', 'Requested', 'Approved', 'Rejected'],
  'planning.network_constraints': ['No Known Constraints', 'Switching Required', 'Consignation Required', 'Access Restriction', 'Network Capacity Constraint', 'Other', 'To Be Determined'],
  'monitoring.escalation': ['Not Escalated', 'Escalated', 'Escalation Resolved'],
  'blockage.reason': ['Awaiting Materials', 'Awaiting Equipment', 'Awaiting Consignation', 'Awaiting Authorisation', 'Safety Issue', 'Access Problem', 'Weather Conditions', 'Technical Difficulty', 'Additional Resources Required', 'Other'],
  'blockage.status': ['Not Blocked', 'Blocked', 'Blockage Resolved'],
  'blockage.escalation': ['Not Escalated', 'Escalated', 'Escalation Resolved'],
  'departure.departure_confirmation': ['Not Confirmed', 'Confirmed', 'Delayed', 'Cancelled'],
  'departure.materials_check': ['Not Checked', 'Complete', 'Incomplete'],
  'arrival.arrival_status': ['Not Arrived', 'Arrived', 'Delayed'],
  'arrival.site_safety': ['Site Not Assessed', 'Site Secured', 'Safety Issue Identified', 'Access Restricted'],
  'arrival.contact_status': ['Contact Not Made', 'Contact Made', 'Contact Unavailable', 'Not Applicable'],
  'diagnosis.diagnosis_result': ['Fault Confirmed', 'Fault Not Confirmed', 'Fault Located', 'Fault Not Located', 'Multiple Faults Identified', 'Further Investigation Required'],
  'execution.tests_checks': ['Not Tested', 'Testing in Progress', 'Passed', 'Failed', 'Further Testing Required'],
  // T1 (temporary restoration) is step 17, not step 16 (process document)
  't1.restoration_status': ['Not Started', 'In Progress', 'Restored', 'Not Required'],
  't1.service_restored': ['Not Restored', 'Partially Restored', 'Temporarily Restored', 'Fully Restored'],
  'execution.resolution': ['Not Started', 'In Progress', 'Completed', 'Not Required'],
  'execution.final_tests': ['Pending', 'Passed', 'Failed', 'Requires Further Work'],
  'field_report.report_status': ['Draft', 'Submitted', 'Returned for Correction', 'Resubmitted'],
  'wmc_validation.decision': ['Pending Review', 'Approved', 'Rejected', 'Requires Correction'],
  'closure.customer_satisfaction': ['Not Requested', 'Pending Feedback', 'Satisfied', 'Unsatisfied', 'No Feedback Received'],
};

/** Short names shown in the list (the stored value stays the same). */
export const WO_TYPE_LABELS: Record<string, string> = {
  'Preventive Maintenance': 'Preventive Maintenance (PM)',
  'Corrective Maintenance': 'Corrective Maintenance (CM)',
  'Network Restoration': 'Network Restoration (NR)',
  'Emergency Intervention': 'Emergency Intervention (EI)',
};

/** Refusals of the process: the same rules as the server (Workflow::REJECTION_RULES). */
export const REJECTION_RULES: { step: string; field: string; values: string[]; resolvers: string[] }[] = [
  { step: 'wmc_validation', field: 'decision', values: ['Rejected', 'Requires Correction'], resolvers: ['field_report', 'wmc_validation'] },
  { step: 'planning', field: 'permits_authorisations', values: ['Rejected'], resolvers: ['planning'] },
  { step: 'execution', field: 'authorisation_status', values: ['Rejected'], resolvers: ['execution'] },
  { step: 'execution', field: 'tests_checks', values: ['Failed'], resolvers: ['execution'] },
  { step: 'field_report', field: 'report_status', values: ['Returned for Correction'], resolvers: ['field_report'] },
];

export const listFor = (step: string, field: string): string[] | undefined => LISTS[`${step}.${field}`];
