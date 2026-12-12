/**
 * Choice lists from the process document (updated version). Each list is shown as suggestions:
 * the operator can pick a value or type another one. Keys are "step.field".
 */
export const LISTS: Record<string, string[]> = {
  // Process document, step 23: network reference update
  // Priority presentation, rule 7: sensitive clients raise the impact
  // Priority presentation, rule 8: a change of situation requalifies the priority
  // Priority presentation, rule 9: the requesting unit may propose a priority, it cannot impose one
  'priority.unit_proposed_priority': ['P0', 'P1', 'P2', 'P3'],
  // T1 (temporary restoration) is step 17, not step 16 (process document)
};

/** Short names shown in the list (the stored value stays the same). */
export const WO_TYPE_LABELS: Record<string, string> = {
  'Preventive Maintenance': 'Preventive Maintenance (PM)',
  'Corrective Maintenance': 'Corrective Maintenance (CM)',
  'Network Restoration': 'Network Restoration (NR)',
  'Emergency Intervention': 'Emergency Intervention (EI)',
};

/** Returns of the process: the same rules as the server (Workflow::REJECTION_RULES). */
export const REJECTION_RULES: { step: string; field: string; values: string[]; resolvers: string[] }[] = [
  // Step 21 (document): "Demande de complément" returns the work for additional information.
  { step: 'wmc_validation', field: 'decision', values: ['Requires Correction'], resolvers: ['field_report', 'wmc_validation'] },
];

export const listFor = (step: string, field: string): string[] | undefined => LISTS[`${step}.${field}`];
