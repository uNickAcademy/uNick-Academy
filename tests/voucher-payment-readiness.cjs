const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const ts=require('typescript')
function probe({configured=true,authorize=true,methods=[],httpOk=true}={}){
 let tokens=0,requests=0,now=Date.parse('2026-12-04T12:00:00Z')
 const code=ts.transpileModule(fs.readFileSync('src/lib/vouchers/payment-readiness.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 const module={exports:{}}
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date:{now:()=>now},process:{env:{}},AbortSignal,fetch:async(url,options)=>{requests++;assert.equal(url,'https://secure.payu.com/api/v2_1/paymethods');assert.equal(options.method,undefined);assert.equal(options.headers.Authorization,'Bearer test-token');return{ok:httpOk,json:async()=>({payByLinks:methods})}}})(name=>name==='./config'?{configurationReady:()=>configured}:{payuToken:async()=>{tokens++;if(!authorize)throw new Error('test authorization failure');return'test-token'}},module,module.exports)
 return{check:module.exports.paymentReadiness,counts:()=>({tokens,requests}),advance:ms=>{now+=ms}}
}
;(async()=>{
 let p=probe({configured:false});assert.equal((await p.check()).ready,false);assert.deepEqual(p.counts(),{tokens:0,requests:0})
 p=probe({authorize:false});assert.equal((await p.check()).ready,false);assert.deepEqual(p.counts(),{tokens:1,requests:0})
 p=probe({methods:[{value:'blik',status:'DISABLED'}]});assert.equal((await p.check()).ready,false)
 p=probe({httpOk:false});assert.equal((await p.check()).ready,false)
 p=probe({methods:[{value:'blik',status:'ENABLED'},{value:'c',status:'ENABLED'},{value:'m',status:'ENABLED'},{value:'o',status:'DISABLED'}]})
 const results=await Promise.all([p.check(),p.check()]);assert.equal(results[0].ready,true);assert.equal(JSON.stringify(results[0].methods),JSON.stringify(['blik','card','transfer']));assert.deepEqual(p.counts(),{tokens:1,requests:1})
 assert.equal(JSON.stringify(results[0]).includes('test-token'),false)
 await p.check();assert.deepEqual(p.counts(),{tokens:1,requests:1})
 p.advance(60001);await p.check();assert.deepEqual(p.counts(),{tokens:2,requests:2})
 console.log('Payment readiness passed: missing configuration, rejected authorization, disabled/failed methods, active BLIK/card/bank, concurrent checks, TTL and no secret leakage.')
})().catch(e=>{console.error(e);process.exitCode=1})
