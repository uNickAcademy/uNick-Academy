/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    fileName: file,
  }).outputText;
  const localRequire = (id) => {
    if (id === "react") return { ...require("react"), useState: (initial) => [initial, () => {}] };
    if (id.startsWith("@/")) return load(`src/${id.slice(2)}.ts`);
    if (id.startsWith(".")) return load(path.resolve(path.dirname(file), id) + ".ts");
    return require(id);
  };
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename: file })(localRequire, module, module.exports);
  return module.exports;
}

async function main() {
  const { publicCodeRequestSchema, publicConfirmationSchema } = load("src/lib/foundation/contracts/public-confirmation.ts");
  const ConfirmationForm = load("src/app/(foundation-contracts)/uczestnictwo/potwierdz/ConfirmationForm.tsx").default;
  const fields = {
    participantFirstName: "Test", participantLastName: "Wdrożenia", groupId: "G5",
    birthDate: "2012-06-15", sex: "M", municipality: "rokietnica", town: "Rokietnica",
    address: "ul. Testowa 1, 62-090 Rokietnica", signerType: "parent",
    signerFirstName: "Test", signerLastName: "Opiekuna", email: "test@example.com", phone: "+48 000 000 000",
    participationAccepted: true, residenceConfirmed: true, authorityConfirmed: true,
    privacyAcknowledged: true, accessibilityContact: false,
  };
  assert.equal(publicConfirmationSchema.safeParse(fields).success, true);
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
    await tree.props.children[0].props.onSubmit({ preventDefault() {}, currentTarget: {} });
    assert.equal(sent.action, "code");
    assert.equal(publicCodeRequestSchema.safeParse(sent.form).success, true,
      "The actual client request must satisfy the strict API code schema");
    assert.equal("birthDate" in sent.form, false);
    assert.equal("address" in sent.form, false);
    assert.equal("participationAccepted" in sent.form, false);
  } finally {
    global.fetch = originalFetch;
    global.FormData = OriginalFormData;
  }
  console.log("OK: complete form validation; actual client code request matches strict API schema and excludes unnecessary personal data.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
