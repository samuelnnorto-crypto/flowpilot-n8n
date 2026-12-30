import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createDesk} from '../local.mjs'
import {classify,emptyState,reduce,packet,report,sample} from '../engine.js'
const read=name=>JSON.parse(readFileSync(new URL('../workflow/'+name+'.json',import.meta.url)))
const run=(...events)=>events.reduce(reduce,emptyState())
const incident=sample[0]
test('fixture, retry clock and idempotency',()=>{
  const r=report(run(...sample))
  assert.deepEqual(r,read('receipt'))
  assert.deepEqual(r.requests.map(x=>x.state),['delivered','delivered','parked','review'])
  assert.deepEqual(r.outbox[0],{id:'R-204',route:'repair',attempts:3,elapsed:3000})
  assert.equal(r.outbox.length,2)
  assert.equal(r.history.at(5).code,'duplicate')
})
test('payment rule holds even with high repair score',()=>{
  const x=classify(incident.text+' Charge my card.')
  assert.equal(x.route,'repair')
  assert.equal(x.reason,'payment')
  assert.equal(classify('🌧').reason,'sparse')
  assert.equal(classify('Could you send a quote and a price estimate?').route,'estimate')
})
test('duplicate ID with changed payload cannot overwrite a record',()=>{
  const first=run(incident)
  const next=reduce(first,{...incident,text:'something else'})
  assert.equal(next.history.at(-1).code,'conflict')
  assert.deepEqual(next.tickets,first.tickets)
  assert.deepEqual(next.outbox,first.outbox)
  assert.equal(first.history.length,5)
})
test('human selection, denial and bounded retry',()=>{
  const s=run(...sample)
  const deny=reduce(s,{id:'R-207',action:'decline'})
  assert.equal(deny.outbox.length,2)
  assert.throws(()=>reduce(deny,{id:'R-207',action:'approve',route:'repair'}))
  const approved=reduce(s,{id:'R-207',action:'approve',route:'booking'})
  assert.equal(approved.outbox.at(-1).route,'booking')
  const retried=reduce(s,{id:'R-206',action:'retry'})
  assert.equal(retried.outbox.at(-1).attempts,4)
  assert.throws(()=>reduce(retried,{id:'R-206',action:'retry'}))
})
test('malformed or oversized input rejected before acceptance',()=>{
  for (const item of [null,'hi',[],{events:[]},{events:Array(41).fill(incident)},{...incident,text:' '},{...incident,text:'a'.repeat(321)},{...incident,failures:4},{...incident,action:'approve',route:'typo'},{...incident,id:'__proto__'}]) assert.throws(()=>packet(item))
})
test('n8n code in the committed export matches this implementation',()=>{
  const flow=read('flowpilot')
  assert.equal(flow.active,false)
  const exec=(index,json)=>new Function('$input',flow.nodes[index].parameters.jsCode)({first:()=>({json})})[0].json
  assert.deepEqual(exec(1,{}),read('request'))
  for(const data of [exec(1,{}),{body:read('request')}]) assert.deepEqual([3,4,5].reduce((x,n)=>exec(n,x),data),read('receipt'))
})
test('local HTTP receiver rolls back the whole invalid batch',async t=>{
  const server=createDesk()
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const post=events=>fetch('http://127.0.0.1:'+server.address().port+'/events',{method:'POST',body:JSON.stringify({events}),headers:{'content-type':'application/json'}})
  assert.equal((await post([incident,{id:'BOGUS',action:'retry'}])).status,400)
  assert.deepEqual(await (await post(sample)).json(),read('receipt'))
  assert.equal((await (await post([incident])).json()).outbox.length,2)
})
