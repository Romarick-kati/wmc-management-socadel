/**
 * The workflow messages come from the server in English. They are translated here, to the current language,
 * by their text. A message that is not known is shown as the server sent it.
 */
const RULES: { re: RegExp; key: string }[] = [
  { re: /^Every work order must be closed/i, key: 'srv.woClosed' },
  { re: /^Every work order must be finished/i, key: 'srv.woFinished' },
  { re: /^The reference sheet \(step 23\)/i, key: 'srv.refSheet' },
  { re: /^The work order must be validated by WMC/i, key: 'srv.woValidated' },
  { re: /^The network reference must be updated \(step 24\) before this work order/i, key: 'srv.refBeforeWo' },
  { re: /^The work was returned at step (\w+)/i, key: 'srv.returned' },
  { re: /^The work is blocked/i, key: 'srv.blocked' },
  { re: /^The network reference must be updated \(step 24\)[^:]*:\s*(.*)$/i, key: 'srv.refUpdate' },
  { re: /^A refusal needs a comment/i, key: 'srv.commentRefusal' },
  { re: /^The comment is mandatory/i, key: 'srv.commentMandatory' },
  { re: /^Not required: the network was not modified/i, key: 'srv.notModified' },
  { re: /^Step '(\w+)' must be recorded first/i, key: 'srv.mustFirst' },
  { re: /^The field report must be corrected/i, key: 'srv.resubmit' },
  { re: /^The incident must be oriented/i, key: 'srv.mustOrient' },
  { re: /^No blockage is recorded/i, key: 'srv.noBlockage' },
  { re: /^A field team must be designated/i, key: 'srv.mustTeam' },
  { re: /^The incident has no position yet/i, key: 'srv.noPosition' },
  { re: /^Invalid or missing values/i, key: 'srv.invalid' },
  { re: /^A team with this name already exists/i, key: 'team.nameExists' },
];

export function translateServerMessage(msg: string | undefined, t: (k: string) => string): string {
  if (!msg) return '';
  for (const r of RULES) {
    const m = r.re.exec(msg);
    if (m) return t(r.key).replace('{x}', m[1] ?? '');
  }
  return msg;
}
