/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const cache = new Map();
const verificationForms = [];
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = { exports: {} };
  cache.set(file, loadedModule);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    fileName: file,
  }).outputText;
  const localRequire = (id) => {
    if (id === "react") return { ...require("react"), useState: (initial) => [initial, (value) => { if (initial === null) verificationForms.push(value); }] };
    if (id.startsWith("@/")) return load(`src/${id.slice(2)}.ts`);
    if (id.startsWith(".")) {
      const base = path.resolve(path.dirname(file), id);
      return load(fs.existsSync(base + ".ts") ? base + ".ts" : base + ".tsx");
    }
    return require(id);
  };
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename: file })(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

async function main() {
  const { publicCodeRequestSchema, publicConfirmationSchema } = load("src/lib/foundation/contracts/public-confirmation.ts");
  const ConfirmationForm = load("src/app/(foundation-contracts)/uczestnictwo/potwierdz/ConfirmationForm.tsx").default;
  const fields = {
    participantFirstName: "Test", participantLastName: "Wdrożenia", groupId: "G5",
    birthDate: "2012-06-15", sex: "M", municipality: "rokietnica", town: "Rokietnica",
    street: "  Testowa  ", houseNumber: " 23A/2 ", signerType: "parent",
    signerFirstName: "Test", signerLastName: "Opiekuna", email: "test@example.com", phone: "+48 000 000 000",
    participationAccepted: true, residenceConfirmed: true, authorityConfirmed: true,
    privacyAcknowledged: true, accessibilityContact: false,
  };
  const { formatParticipantAddress } = load("src/lib/foundation/contracts/address.ts");
  assert.equal(formatParticipantAddress("", "1", "Bytyń"), "Bytyń, nr 1");
  let sent;
  const originalFetch = global.fetch, OriginalFormData = global.FormData;
  global.fetch = async (url, options) => {
    assert.equal(url, "/api/foundation-contract/public-confirmation");
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({ ok: true }) };
  };
  global.FormData = class {
    *[Symbol.iterator]() { yield* Object.entries(fields); }
    has(key) { return fields[key] === true; }
  };
  try {
    const tree = ConfirmationForm({ groups: [], documents: { terms: [], privacy: [] } });
    const markup = require("react-dom/server").renderToStaticMarkup(tree);
    assert.ok(markup.indexOf("1. Dane opiekuna") < markup.indexOf("2. Dane dziecka"));
    assert.ok(markup.indexOf("2. Dane dziecka") < markup.indexOf("3. Adres zamieszkania"));
    const checkboxInputs = markup.match(/<input[^>]*type="checkbox"[^>]*>/g);
    assert.equal(checkboxInputs.length, 5);
    assert.equal(checkboxInputs.filter((input) => input.includes('required=""')).length, 4);
    await tree.props.children[0].props.onSubmit({ preventDefault() {}, currentTarget: {} });
    assert.equal(sent.action, "code");
    assert.equal(publicCodeRequestSchema.safeParse(sent.form).success, true,
      "The actual client request must satisfy the strict API code schema");
    assert.equal("birthDate" in sent.form, false);
    assert.equal("address" in sent.form, false);
    assert.equal("participationAccepted" in sent.form, false);
    const confirmation = verificationForms.at(-1);
    assert.equal(publicConfirmationSchema.safeParse(confirmation).success, true);
    assert.equal(confirmation.address, "Testowa 23A/2, Rokietnica");
    assert.equal("street" in confirmation, false);
    assert.equal("houseNumber" in confirmation, false);
    for (const municipality of ["tarnowo_podgorne", "rokietnica", "kazmierz", "szamotuly"])
      assert.equal(publicConfirmationSchema.safeParse({ ...confirmation, municipality }).success, true);
    assert.equal(publicConfirmationSchema.safeParse({ ...confirmation, municipality: "poznan" }).success, false);
  } finally {
    global.fetch = originalFetch;
    global.FormData = OriginalFormData;
  }
  console.log("OK: guardian/child/address order; four required confirmations; structured addresses with house/unit numbers and no-street villages; four municipalities only; strict code and confirmation API compatibility.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
