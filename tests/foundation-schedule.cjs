/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const cache = new Map();
function load(file, mocks = {}) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = {exports: {}};
  cache.set(file, loadedModule);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}, fileName: file,
  }).outputText;
  const req = id => Object.hasOwn(mocks, id) ? mocks[id]
    : id.startsWith('@/') ? load(`src/${id.slice(2)}.ts`)
    : id.startsWith('.') ? load(path.resolve(path.dirname(file), id) + '.ts') : require(id);
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {filename: file})(req, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

async function main() {
  const {contractGroups} = load('src/lib/foundation/contracts/groups.ts');
  const {contractPreview} = load('src/lib/foundation/contracts/preview.ts');
  const {confirmationMessage} = load('src/lib/foundation/contracts/mailing.ts');
  const {correctedContractSchedule, SCHEDULE_CORRECTION_NOTICE} = load('src/lib/foundation/contracts/schedule-correction.ts');
  const {generateContractPdf} = load('src/lib/foundation/contracts/pdf.ts');
  const {invitation, participant} = contractPreview();
  const expected = {
    G1: 'Środa 16:30–17:30', G2: 'Środa 17:40–19:40', G9: 'Środa 17:40–19:40',
    G3: 'Wtorek 16:30–17:30', G4: 'Wtorek 17:30–18:30',
    G5: 'Czwartek 16:30–17:30', G6: 'Czwartek 17:30–18:30',
    G7: 'Czwartek 15:00–16:00', G8: 'Czwartek 16:15–17:15',
  };
  const out = process.env.FOUNDATION_SCHEDULE_PDF_OUTPUT;
  if (out) fs.mkdirSync(out, {recursive: true});
  for (const group of contractGroups) {
    assert.equal(group.schedule.split(' · ')[0], expected[group.id]);
    const [, sh, sm, eh, em] = group.schedule.match(/(\d{2}):(\d{2})–(\d{2}):(\d{2})/);
    assert.equal((+eh * 60 + +em) - (+sh * 60 + +sm), ['G2', 'G9'].includes(group.id) ? 120 : 60, group.id);
    if (['G7', 'G8'].includes(group.id)) assert.ok(group.schedule.includes('Zespół Szkół Technicznych, ul. Nowa 60'));
    const message = confirmationMessage({groups: [group], grammatical_gender: 'neutral', first_support: group.firstSupport}, 'https://example.test/');
    assert.ok(message.text.includes(expected[group.id]));
    assert.ok(message.text.includes(group.title.split(' — ')[0]));
    if (out) fs.writeFileSync(path.join(out, `${group.id}.pdf`), await generateContractPdf(participant, {...invitation, groups: [group], first_support: group.firstSupport}, '2026-12-01T20:00:00Z'));
  }
  assert.equal(contractGroups.find(g => g.id === 'G7').title, 'Teenage Talk');
  const currentG4 = contractGroups.find(g => g.id === 'G4');
  const oldG4 = {...currentG4, schedule: currentG4.schedule.replace('17:30–18:30', '17:30–19:30')};
  const archived = {...invitation, groups: [oldG4], first_support: currentG4.firstSupport};
  const before = JSON.stringify(archived);
  const corrected = correctedContractSchedule(archived);
  assert.equal(JSON.stringify(archived), before, 'Archived snapshot must remain unchanged');
  assert.equal(corrected.groups[0].schedule, currentG4.schedule);
  assert.equal(correctedContractSchedule({...invitation, groups: [currentG4]}), null);
  assert.equal(correctedContractSchedule({...invitation, groups: [{...oldG4, location: 'Inna miejscowość'}]}), null);
  const message = confirmationMessage({groups: [oldG4], grammatical_gender: 'neutral', first_support: '2026-12-01'}, 'https://example.test/');
  assert.ok(message.text.includes('17:30–18:30'));
  assert.ok(!message.text.includes('17:30–19:30'));
  if (out) fs.writeFileSync(path.join(out, 'G4-correction.pdf'), await generateContractPdf(participant, corrected, '2026-12-01T20:00:00Z', SCHEDULE_CORRECTION_NOTICE));
  let context = null;
  const row = {pdf_base64: Buffer.from('original PDF bytes').toString('base64'), participant, snapshot: archived, created_at: '2026-12-01T20:00:00Z'};
  const route = load('src/app/api/admin/foundation-contracts/[id]/route.ts', {
    '@/lib/foundation/contracts/server': {
      adminContext: async () => context,
      json: (body, status = 200) => Response.json(body, {status}),
      pdfResponse: base64 => new Response(Buffer.from(base64, 'base64'), {headers: {'Content-Type': 'application/pdf'}}),
    },
  });
  const request = suffix => ({nextUrl: new URL(`https://example.test/contract${suffix}`)});
  const params = {params: Promise.resolve({id: invitation.id})};
  assert.equal((await route.GET(request('?version=corrected'), params)).status, 403);
  const query = {select: () => query, eq: () => query, maybeSingle: async () => ({data: row, error: null})};
  context = {db: {from: () => query}};
  assert.equal(await (await route.GET(request(''), params)).text(), 'original PDF bytes');
  const fixed = await route.GET(request('?version=corrected'), params);
  assert.equal(fixed.status, 200);
  assert.ok(fixed.headers.get('Content-Disposition').includes('KOREKTA'));
  assert.equal(JSON.stringify(archived), before);
  assert.equal(row.pdf_base64, Buffer.from('original PDF bytes').toString('base64'));
  row.snapshot = {...invitation, groups: [currentG4]};
  assert.equal((await route.GET(request('?version=corrected'), params)).status, 409);
  console.log('OK: all nine schedules; 60 minutes except Creative 120; ZST course/venue; mail uses canonical schedule; correction preserves original.');
}
main().catch(error => {console.error(error); process.exitCode = 1;});
