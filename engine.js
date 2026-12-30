// An English-only text routing exercise. Training and inference run in memory.
// The public examples are fictional. No credentials or model downloads.
const corpus = {
  repair: [
    'The dishwasher motor stopped and makes a grinding noise',
    'Fix the leaking pipe and repair the broken kitchen tap',
    'Power failure the washing machine stopped working today',
    'Need a technician to fix a fridge that leaks water',
    'The boiler is broken and needs repair',
    'Replace the faulty motor on my dryer'
  ],
  estimate: [
    'Send a price estimate for a new kitchen installation',
    'Request a written quote for three replacement windows',
    'What will a complete installation cost',
    'I need pricing before I decide to buy a new unit',
    'Can I get an estimate for new cabinets',
    'Quote the cost of a replacement and parts'
  ],
  booking: [
    'Move my appointment to another day',
    'Book a morning appointment for next week',
    'Can we reschedule the visit to Friday afternoon',
    'Confirm my scheduled inspection tomorrow',
    'Please change the date of the booking',
    'Cancel the Tuesday visit on the calendar'
  ],
  billing: [
    'I was charged twice and would like a refund',
    'The invoice total is incorrect and the payment is pending',
    'Please reverse this charge on my card',
    'Refund the extra amount on the last bill',
    'Send a copy of my receipt for the payment',
    'The billing amount is wrong please check the invoice'
  ]
}
export const lanes = Object.keys(corpus)
const stop = new Set('the a an to for my that this will of i was need and is please on can we are before at in it today you'.split(' '))
function tokens(text) {
  return (text.toLowerCase().match(/[a-z]+/g) || []).filter(w => !stop.has(w) && w.length > 1)
}
function train() {
  const vocab = new Set()
  const classes = Object.entries(corpus).map(([route,examples])=>{
    const counts = new Map()
    const words = examples.flatMap(tokens)
    for (const w of words) {
      vocab.add(w)
      counts.set(w,(counts.get(w)||0)+1)
    }
    return {route,counts,docs:examples.length,total:words.length}
  })
  return {vocab,classes}
}
const model = train()
export function classify(text) {
  const known = tokens(text).filter(w=>model.vocab.has(w))
  const ranked = model.classes.map(({route,counts,docs,total}) => ({
    route, log: known.reduce((acc,w)=>acc+Math.log(((counts.get(w)||0)+1)/(total+model.vocab.size)),Math.log(docs))
  })).sort((a,b)=>b.log-a.log)
  const denom = ranked.reduce((sum,r)=>sum+Math.exp(r.log-ranked[0].log),0)
  const scores = Object.fromEntries(ranked.map(r=>[r.route,Math.exp(r.log-ranked[0].log)/denom]))
  const route = ranked[0].route
  const terms = [...new Set(known)]
  const sensitive = /\b(refunds?|invoic(?:e|es|ing)|charg(?:e|ed|es|eback)|bills?|billing|payments?|paid|cards?|receipts?|reimburse\w*|money|overpaid|credit)\b/i.test(text)
  const reason = sensitive || route==='billing' ? 'payment' :
    terms.length<2 ? 'sparse' : scores[route]<.78 ? 'uncertain' : null
  return {route,scores,terms,reason}
}

export function emptyState() { return {tickets:{}, outbox:[], history:[]} }
export function validate(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) throw Error('Object expected')
  if (typeof event.id!=='string' || !/^[A-Z][A-Z0-9-]{2,23}$/.test(event.id)) throw Error('Use a 3–24 character ID containing A–Z, 0–9 or a dash')
  const {id,action='submit',route} = event
  if (!['submit','approve','decline','retry'].includes(action)) throw Error('Unknown action')
  if (action==='approve' && !lanes.includes(route)) throw Error('Choose an approved queue')
  if (action==='submit') {
    if (typeof event.text!=='string' || !event.text.trim() || event.text.length>320) throw Error('Enter between 1 and 320 characters')
    const failures=event.failures??0
    if (!Number.isInteger(failures) || failures<0 || failures>3) throw Error('Expected 0 to 3 failures')
    return {action,id,text:event.text.trim().replace(/\s+/g,' '),failures}
  }
  return action==='approve'?{action,id,route}:{action,id}
}
export function scoreEvent(event) {
  const e=validate(event)
  if (e.action==='submit') return {...e,prediction:classify(e.text)}
  return e
}
// Pure reducer. Retries use a virtual clock and a local, simulated service desk.
export function applyScored(previous,e) {
  const {id,action}=e
  const s=JSON.parse(JSON.stringify(previous))
  const old=s.tickets[id]
  const log=(code,info={})=>s.history.push({index:s.history.length+1,id,code,...info})
  if (action==='submit' && old) {
    log(old.text===e.text?'duplicate':'conflict')
    return s
  }
  if(action!=='submit' && !old) throw Error('No such request')
  if (action==='submit') {
    log('accepted')
    s.tickets[id]={id,text:e.text,prediction:e.prediction,route:e.prediction.route,remaining:e.failures,attempts:0,elapsed:0,state:'pending'}
    log('classified',{route:e.prediction.route,score:Math.round(e.prediction.scores[e.prediction.route]*100)})
    if(e.prediction.reason) {
      log('review',{reason:e.prediction.reason})
      s.tickets[id].state='review'
      return s
    }
  } else if(action==='retry') {
    if(old.state!=='parked') throw Error('Only a parked request may be retried')
    log('retried')
  } else {
    if(old.state!=='review') throw Error('Only an open review can be decided')
    if(action==='decline') {
      old.state='declined'
      log('declined')
      return s
    }
    old.route=e.route
    log('approved',{route:old.route})
  }
  const item=s.tickets[id]
  for (const wait of [0,1000,2000]) {
    item.attempts++
    item.elapsed+=wait
    if (item.remaining>0) {
      item.remaining--
      log('unavailable',{attempt:item.attempts,wait,at:item.elapsed,status:503})
      continue
    }
    if (s.outbox.some(r=>r.id===id)) throw Error('Write invariant failed')
    s.outbox.push({id,route:item.route,attempts:item.attempts,elapsed:item.elapsed})
    log('delivered',{attempt:item.attempts,wait,at:item.elapsed,status:201,route:item.route})
    item.state='delivered'
    return s
  }
  item.state='parked'
  log('parked')
  return s
}
export function reduce(previous,event) {return applyScored(previous,scoreEvent(event))}
export function packet(input) {
  const list=Array.isArray(input)?input:input?.events??[input]
  if(!Array.isArray(list)||list.length<1||list.length>40) throw Error('Supply 1–40 events')
  return list.map(validate)
}
export function report(s) {
  const requests=Object.values(s.tickets).map(({id,state,route,attempts,elapsed,prediction})=>({
    id,state,route,attempts,elapsed,reason:prediction.reason
  }))
  return {requests,outbox:s.outbox,history:s.history}
}
export const sample=[
  {id:'R-204',text:'The dryer motor is broken. It stopped working. Can a technician fix it?',failures:2},
  {id:'R-204',text:'The dryer motor is broken. It stopped working. Can a technician fix it?'},
  {id:'R-205',text:'Please refund the duplicate charge on my invoice.'},
  {id:'R-205',action:'approve',route:'billing'},
  {id:'R-206',text:'Please reschedule my appointment for Friday.',failures:3},
  {id:'R-207',text:'I have a new question about that note.'}
]
