/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript')
const cache=new Map()
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const module={exports:{}};cache.set(file,module);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;const req=id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id)+'.ts'):require(id);vm.runInThisContext(`(function(require,module,exports){${code}\n})`,{filename:file})(req,module,module.exports);return module.exports}
const model=load('src/lib/foundation/contracts/model.ts'),documents=load('src/lib/foundation/contracts/documents.ts'),pdf=load('src/lib/foundation/contracts/pdf.ts')
const invite={id:'0404626d-bab8-4ea3-a69c-17dc167f0c28',declaration_id:'a6d55837-a5dd-48e4-802f-de0f092bd0b1',participant_label:'Łucja Żółć-Testowa',groups:[{id:'kazmierz:podcasts_audio_video',title:'Podcasts',location:'Kaźmierz',schedule:'Wtorki 17:30 · ul. Nowowiejska 15',minAge:10,maxAge:16}],first_support:'2026-11-17',last_support:'2027-04-13',documents:documents.contractDocuments({grantNumber:'PRZYKŁAD — DANE FIKCYJNE',lgdNotice:'https://example.org/informacja-lgd',retention:'Przykładowa treść archiwizacji. Dokument wyłącznie do testu układu.',lgdPrivacy:documents.SETTINGS_DEFAULT.lgdPrivacy,ready:true}),created_at:'2026-11-13T20:00:00Z',expires_at:'2026-12-13T20:00:00Z',revoked_at:null}
const form={token:'a'.repeat(43),participantFirstName:'Łucja',participantLastName:'Żółć-Testowa',birthDate:'2012-06-15',sex:'K',municipality:'szamotuly',town:'Przecław',signerType:'parent',signerFirstName:'Agnieszka',signerLastName:'Żółć-Testowa',email:'rodzic@example.com',phone:'+48 600 000 000',accessibilityContact:true,participationAccepted:true,residenceConfirmed:true,privacyAcknowledged:true,authorityConfirmed:true}
const result=model.validateParticipant(form,invite,'2026-11-13');assert.equal(result.ok,true);assert.equal(result.data.ageAtStart,14);assert.equal('birthDate' in result.data,false);assert.equal('token' in result.data,false)
for(const change of [{birthDate:'2012-02-30'},{birthDate:'2030-01-01'},{birthDate:'2020-01-01'},{municipality:'poznan'},{participantFirstName:'Inna'},{phone:'abcd'},{participationAccepted:false},{authorityConfirmed:false},{privacyAcknowledged:false},{residenceConfirmed:false},{sex:'x'},{token:'bad'},{signerType:'adult'},{email:'=1+1'},{town:'=HYPERLINK("https://evil")',participantLastName:'<script>'}])assert.equal(model.validateParticipant({...form,...change},invite,'2026-11-13').ok,false,JSON.stringify(change))
const adultInvite={...invite,participant_label:'Jan Testowy',groups:[{...invite.groups[0],minAge:13,maxAge:18}]};const adult={...form,participantFirstName:'Jan',participantLastName:'Testowy',birthDate:'2008-11-13',signerType:'adult',signerFirstName:'Jan',signerLastName:'Testowy'};assert.equal(model.validateParticipant(adult,adultInvite,'2026-11-13').ok,true);assert.equal(model.validateParticipant({...adult,signerType:'parent'},adultInvite,'2026-11-13').ok,false)
assert.equal(model.validateParticipant({...adult,birthDate:'2008-11-14',signerType:'parent'},adultInvite,'2026-11-13').ok,true)
assert.equal(documents.configurationIssue({grantNumber:'',lgdNotice:'',retention:'',ready:false})!==null,true)
const csv=model.contactsCsv([{id:'test',created_at:'2026-11-13',snapshot:invite,participant:{...result.data,phone:'\t=HYPERLINK("https://evil")'},signed_at:null}]);assert.ok(csv.startsWith('\uFEFF'));assert.ok(csv.includes("'\t=HYPERLINK"));assert.ok(csv.includes('Przecław'));assert.ok(!csv.includes(form.birthDate));assert.ok(!csv.includes('accessibilityContact'));assert.equal(csv.split('\r\n').length,2)
const revised=model.contactsCsv([{id:'old',created_at:'2026-11-12',snapshot:invite,participant:{...result.data,email:'old@example.com'},signed_at:null},{id:'new',created_at:'2026-11-13',snapshot:invite,participant:result.data,signed_at:null}]);assert.equal(revised.split('\r\n').length,2);assert.ok(!revised.includes('old@example.com'));
assert.equal(documents.draftContractDocuments().draft,true);
assert.equal(documents.draftContractDocuments().grantNumber,'2/09.06/EFS+/2026/02');
assert.equal(documents.draftContractDocuments({...documents.SETTINGS_DEFAULT,grantNumber:''}).grantNumber,'DO UZUPEŁNIENIA');
assert.ok(documents.SETTINGS_DEFAULT.retention.includes('od 31 grudnia'));
assert.equal(documents.configurationIssue(documents.SETTINGS_DEFAULT)!==null,true);
assert.equal(documents.configurationIssue({...documents.SETTINGS_DEFAULT,ready:true}),null);
async function main() {
  const bytes = await pdf.generateContractPdf(result.data, invite, '2026-11-13T20:00:00Z');
  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
  const { PDFDocument } = require('pdf-lib');
  const parsed = await PDFDocument.load(bytes);
  assert.ok(parsed.getPageCount() >= 2);
  const publicInvite = { ...invite, documents: documents.contractDocuments({ ...documents.SETTINGS_DEFAULT, ready: true }, { paperOnly: true }) };
  const publicParticipant = { ...result.data, address: 'ul. Długa Testowa 123/45, 62-090 Rokietnica' };
  const publicBytes = await pdf.generateContractPdf(publicParticipant, publicInvite, '2026-11-30T19:30:00Z');
  const publicPacket = await PDFDocument.load(publicBytes);
  assert.ok(publicPacket.getPageCount() >= 8);
  assert.equal(publicInvite.documents.paperOnly, true);
  if (process.env.CONTRACT_TEST_OUTPUT) {
    fs.mkdirSync(process.env.CONTRACT_TEST_OUTPUT, { recursive: true });
    fs.writeFileSync(path.join(process.env.CONTRACT_TEST_OUTPUT, 'Przykladowa-umowa-DANE-FIKCYJNE.pdf'), bytes);
    fs.writeFileSync(path.join(process.env.CONTRACT_TEST_OUTPUT, 'Wspolny-formularz-umowa-DANE-FIKCYJNE.pdf'), publicBytes);
    fs.writeFileSync(path.join(process.env.CONTRACT_TEST_OUTPUT, 'Przykladowe-kontakty-DANE-FIKCYJNE.csv'), model.contactsCsv([{ id: 'test', created_at: '2026-11-13', snapshot: invite, participant: result.data, signed_at: null }]));
  }
  console.log('OK: invalid submissions, adulthood birthday, assigned participant, transient birth date, CSV safety, legacy PDF ' + parsed.getPageCount() + ' pages; public paper packet with address ' + publicPacket.getPageCount() + ' pages');
}
main().catch(e=>{console.error(e);process.exit(1)})
