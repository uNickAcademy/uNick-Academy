const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

function load(file, dependencies = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  const module = { exports: {} }
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { ...globals })(
    name => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name), module, module.exports,
  )
  return module.exports
}

const campaign = load('src/lib/vouchers/campaign.ts')
function visit({ locale = 'pl', now = '2026-12-04T12:00:00+01:00' } = {}) {
  const effects = []
  const dialog = { open: false, shows: 0, showModal() { this.open = true; this.shows++ }, close() { this.open = false } }
  class BrowserDate extends Date { static now() { return Date.parse(now) } }
  const component = load('src/app/components/voucher/GiftVoucherPopup.tsx', {
    react: { useRef: () => ({ current: dialog }), useEffect: effect => effects.push(effect), useCallback: callback => callback },
    './GiftVoucherPopup.module.css': {},
    '@/lib/vouchers/campaign': campaign,
  }, {
    Date: BrowserDate,
    // A previous dismissal exists in this returning visitor's browser.
    sessionStorage: { getItem: () => '1', setItem: () => { throw new Error('Dismissal must not suppress the next visit') } },
  })
  const element = component.default({ locale })
  const cleanup = effects[0]()
  return { dialog, element, cleanup }
}

const first = visit()
assert.equal(first.dialog.shows, 1)
let canceled = false
first.element.props.onCancel({ preventDefault() { canceled = true } })
assert.equal(canceled, true)
assert.equal(first.dialog.open, false)
first.cleanup()
assert.equal(visit().dialog.open, true, 'Returning visitor must see the popup without a preview query')
assert.equal(visit({ locale: 'en' }).dialog.open, false)
assert.equal(visit({ now: '2026-12-03T23:59:59+01:00' }).dialog.open, false)
assert.equal(visit({ now: '2026-12-24T23:59:59+01:00' }).dialog.open, true)
assert.equal(visit({ now: '2026-12-25T00:00:00+01:00' }).dialog.open, false)

const config = load('src/app/lib/site-config.js', {}, { process: { env: {} } })
const pl = load('src/app/lib/dictionaries/pl.js').default
const en = load('src/app/lib/dictionaries/en.js').default
const nav = config.getPrimaryNav('pl', pl)
assert.deepEqual(JSON.parse(JSON.stringify(nav.find(item => item.href === '/voucher'))), { label: 'Vouchery świąteczne', href: '/voucher' })
assert.equal(config.getPrimaryNav('en', en).some(item => item.href === '/voucher'), false)
assert.ok(config.getFooterNav('pl', pl).some(group => group.links.some(item => item.href === '/voucher')))
console.log('Gift voucher discovery passed: repeat visits after dismissal, Escape, campaign dates, Polish navigation and footer link.')
