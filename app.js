import {emptyState,reduce,report,lanes,sample} from './engine.js'
const $=s=>document.querySelector(s)
const icons={
  shield:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6z M8 12l3 3 5-6',
  flow:'M6 8v8h11M6 11h11 M4 3h5v5H4z M16 8h5v5h-5z M16 15h5v5h-5z',
  clock:'M3 12a9 9 0 1 0 2.6-6.4L3 8M3 3v5h5M12 7v5l3 2',
  out:'M7 17 17 7M7 7h10v10',
  play:'M6 4v16l13-8z',
  refund:'M3 5h18v14H3z M3 10h18M6 15h4',
  retry:'M4 10a8 8 0 0 1 13-4l3 3M20 4v5h-5M20 14a8 8 0 0 1-13 4l-3-3M4 20v-5h5',
  check:'M5 12.4 9 17l10-11',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  intake:'M3 13 6 4h12l3 9v6H3zM3 13h5l2 3h4l2-3h5',
  classify:'M3 6h6v12H3zM9 12h4q2 0 2-2V6h5M15 10v7h5 M18 4l2 2-2 2m0 7 2 2-2 2',
  review:'M4 20v-1c0-4 2-6 6-6 2 0 3 .4 4 1M6 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M15 18l2 2 5-6',
  deliver:'M21 3 3 10l8 3 3 8z M21 3 11 13',
  desk:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h4',
  error:'M12 3 2 20h20z M12 9v5M12 17h.01',
  clear:'M5 7h14v13H5zM3 7h18M9 7V4h6v3M9 11v5M15 11v5',
  quote:'M4 3h12l4 4v14H4zM9 9h5M9 13h7M9 17h3'
}
const symbol=k=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const icon=k=>`<i>${symbol(k)}</i>`
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
document.querySelectorAll('[data-i]').forEach(n=>n.innerHTML=symbol(n.dataset.i))
const cases=[
  {label:'Recover after two retries',icon:'retry',text:sample[0].text,failures:2},
  {label:'Review a refund',icon:'refund',text:sample[2].text,failures:0},
  {label:'Exhaust the retry limit',icon:'error',text:sample[4].text,failures:3},
  {label:'Route a clean quote',icon:'quote',text:'Can you send a price estimate for a new kitchen installation?',failures:0}
]
const names={repair:'Repairs',estimate:'Estimates',booking:'Scheduling',billing:'Billing'}
const outcomes={review:'Awaiting approval',delivered:'Delivered',parked:'Retry limit hit',declined:'Declined'}
const reasons={payment:'Payment language always needs a person to confirm the queue.',sparse:'Fewer than two familiar words. Choose a queue or decline.',uncertain:'The top model score was below 78%. Choose a queue or decline.'}
const actions={accepted:'Webhook accepted',classified:'Classified',declined:'Review declined',approved:'Approved',review:'Review requested',retried:'Manual retry',delivered:'Mock desk write',unavailable:'Desk unavailable',duplicate:'Replay ignored',conflict:'Changed payload blocked',parked:'Retry limit hit'}
const boxes=[
 ['intake',10.75,50,'Webhook',''],['classify',36.25,50,'Classifier',''],['review',50.5,16.9,'Approval','orange'],
 ['deliver',64.75,50,'Dispatch',''],['retry',64.75,83.4,'Retry','orange'],['desk',88.875,50,'Outbox','green']
]
let state=emptyState(),id,focus='deliver',serial=203,canAnimate=false
const timeline=()=>state.history.filter(e=>e.id===id)
const ticket=()=>state.tickets[id]
const codes=()=>timeline().map(e=>e.code)
function post(e) {
  state=reduce(state,e)
  id=e.id
  const t=ticket()
  focus=t.state==='review'||t.state==='declined'?'review':'deliver'
  canAnimate=true
  render()
}
function goNew(){
  if(!$('#text').value.trim()){$('#formnote').textContent='Add a short message before running.';$('#text').focus();return}
  if(serial>=403){$('#formnote').textContent='200 requests reached. Reload the tab to reset.';return}
  post({id:'R-'+(++serial),text:$('#text').value,failures:Number($('#fail').value)})
  $('#formnote').textContent='English examples only. Text stays in this tab.'
}
function size(){ $('#size').textContent=$('#text').value.length+' / 320' }
function select(index) {
  const c=cases[index]
  document.querySelectorAll('.case').forEach((el,i)=>el.setAttribute('aria-pressed',i===index))
  $('#text').value=c.text
  $('#fail').value=c.failures
  size()
  goNew()
}
$('#cases').innerHTML=cases.map(c=>`<button type="button" class="case">${icon(c.icon)}${c.label}${icon('check')}</button>`).join('')
document.querySelectorAll('.case').forEach((el,i)=>el.onclick=()=>{select(i);showResult()})
function showResult(){
  if(matchMedia('(max-width:800px)').matches) $('#inspect').scrollIntoView({block:'start',behavior:'instant'})
}
for(const s of ['#text','#fail']) $(s).oninput=()=>{
  document.querySelectorAll('.case').forEach(el=>el.setAttribute('aria-pressed',false))
  size()
}
$('#request').onsubmit=e=>{e.preventDefault();goNew();showResult()}
function render() {
  const t=ticket(), done=t.state==='delivered', review=!!t.prediction.reason, tried=t.attempts>0
  const active={intake:true,classify:true,review,deliver:tried,retry:codes().includes('unavailable'),desk:done}
  $('#runid').textContent=id+'  /  '+names[t.route]
  $('#result').className=done?'':t.state==='declined'?'closed':'warn'
  $('#result').innerHTML=icon(done?'check':t.state==='review'?'review':'error')+outcomes[t.state]
  $('#nodes').innerHTML=boxes.map(([kind,x,y,label,style])=>`<button class="node ${style} ${active[kind]?'live':''} ${focus===kind?'active':''}" style="--x:${x}%;--y:${y}%" data-kind="${kind}" title="Inspect ${label}" aria-pressed="${focus===kind}">${icon(kind)}<span>${label}</span></button>`).join('')
  const map={bypass:!review,reviewPath:review,retries:active.retry,toOut:done}
  for(const [n,on] of Object.entries(map)) {
    const p=$('#'+n)
    p.setAttribute('class','wire '+(on?'on ':'')+(n==='retries'?'retry':n==='toOut'?'delivery':''))
    if(on&&canAnimate) requestAnimationFrame(()=>p.classList.add('rerun'))
  }
  canAnimate=false
  $('#mapnote').textContent='Select a step to inspect it'
  $('#count').textContent=state.history.length
  drawStep()
  ledger()
}
$('#nodes').onclick=e=>{
  const b=e.target.closest('.node')
  if (!b)return
  focus=b.dataset.kind
  document.querySelectorAll('.node').forEach(el=>{el.classList.toggle('active',el===b);el.setAttribute('aria-pressed',el===b)})
  drawStep()
}
const button=(id,copy,cl='pill')=>`<button id="${id}" class="${cl}">${copy}</button>`
function drawStep(){
  const t=ticket(),p=t.prediction,h=timeline()
  const replay=button('replay',icon('retry')+'Replay same ID','textbtn')
  const log=button('view',icon('clock')+'Event log','textbtn')
  const title=(name,copy,op=log)=>`<div class="stephead"><h2>${name}</h2>${op}</div><p class="strap">${copy}</p>`
  const repeated=h.filter(e=>e.code==='duplicate').length
  const notice=repeated>0?`<p class="strap">${repeated} duplicate replay${repeated===1?'':'s'} ignored. No extra writes.</p>`:''
  const attempts=`<div class="records">${h.filter(x=>x.status).map(x=>`<div class="line"><b>Attempt ${x.attempt}</b><span class="bubble ${x.status===503?'fail':''}">${x.status} ${x.status===503?'Unavailable':'Created'}</span><span class="what">${x.wait?'After '+x.wait/1000+'s backoff':x.attempt>1?'Operator retry':'Initial call'}</span><time>+${x.at/1000}.0 s</time></div>`).join('')}</div>`
  let html=''
  if(focus==='intake')html=title('Webhook payload','Input normalized before routing.',replay)+`<pre>${safe(JSON.stringify({id,text:t.text,failures:h.filter(x=>x.status===503).length},null,2))}</pre>`
  if(focus==='classify')html=title('Local classification','Multinomial Naive Bayes trained on 24 fictional messages. Scores are uncalibrated.')+`<div class="stats">${Object.entries(p.scores).map(([k,v])=>`<div class="score ${k===p.route?'best':''}">${names[k]}<strong>${(100*v).toFixed(1)}%</strong></div>`).join('')}</div><p class="strap">${p.reason?reasons[p.reason]:'Auto-route. Threshold met without a billing flag.'} Matched terms · ${p.terms.join(', ')||'none'}.</p>`
  if(focus==='review'){
    html=title(t.state==='review'?'Review required':codes().includes('approved')?'Reviewed by operator':t.state==='declined'?'Request declined':'Approval skipped',reasons[p.reason]||'This message met the automatic routing conditions.')
    html+=`<pre>${safe(t.text)}</pre>`
    if(t.state==='review') html+=`<div class="actions"><select id="lane" aria-label="Queue">${lanes.map(k=>`<option ${k===p.route?'selected':''} value="${k}">${names[k]}</option>`).join('')}</select>${button('approve','Approve routing')}${button('decline','Decline','pill minor')}</div>`
    else if(codes().includes('approved'))html+='Approved for '+names[t.route]+'.'
  }
  if(['deliver','retry'].includes(focus)) {
    const parked=t.state==='parked'
    const status=t.state==='review'?'On hold for review':t.state==='declined'?'No write requested':parked?'Request parked':(t.attempts===1?'Delivered on first attempt':'Recovered after '+(t.attempts-1)+' failed attempts')
    const desc=t.attempts? (parked?'Three attempts failed. Retry manually after recovery.':'One write to '+names[t.route]+' in '+t.elapsed/1000+' simulated seconds.'):'No attempt made.'
    html=title(focus==='retry'?'Retry policy':status,focus==='retry'?'On HTTP 503, wait 1s and then 2s. Stop after three attempts. Delays are simulated.':desc,replay)+attempts
    if(parked)html+='<div class="actions">'+button('retry','Retry now')+'</div>'
    if(t.state==='review')html+='<div class="actions">'+button('return','Open review')+'</div>'
  }
  if(focus==='desk'){
    const row=state.outbox.find(r=>r.id===id)
    html=title('Simulated outbox',row?'One local record. No external messages sent.':'This request has no outbox entry.',replay)+`<pre>${safe(JSON.stringify(row||[],null,2))}</pre>`
  }
  $('#detail').innerHTML=html+notice
}
$('#detail').onclick=e=>{
  const key=e.target.closest('button')?.id
  if(key==='view') return openLog(true)
  if(key==='return') return $('#nodes [data-kind=review]').click()
  if(key==='replay')post({id,text:ticket().text})
  if(key==='approve')post({id,action:key,route:$('#lane').value})
  if(key==='decline'||key==='retry')post({id,action:key})
}
function ledger(){
  const all=Object.values(state.tickets)
  $('#summary').textContent=all.length+' requests · '+state.outbox.length+' mock writes · '+all.filter(t=>t.state==='review').length+' awaiting approval. Select an ID to inspect it.'
  $('#events').innerHTML=state.history.slice().reverse().map(e=>`<tr><td>${String(e.index).padStart(3,'0')}</td><td><button class="textbtn" data-id="${e.id}">${e.id}</button></td><td>${actions[e.code]}</td><td>${e.status?e.status+' · Attempt '+e.attempt+' at +'+e.at/1000+'s':e.reason?reasons[e.reason]:e.route?names[e.route]+(e.score?' · '+e.score+'%':''):'—'}</td></tr>`).join('')
}
$('#events').onclick=e=>{const row=e.target.closest('button');if(!row)return
  id=row.dataset.id;focus=ticket().state==='review'?'review':'deliver';render();openLog(false);$('#inspect').scrollIntoView({block:'nearest'})}
function openLog(open){
  $('#work').hidden=open;$('#ledger').hidden=!open;$('#showLog').classList.toggle('active',open);$('#home').classList.toggle('active',!open)
  window.scrollTo(0,0)
}
$('#showLog').onclick=()=>openLog(true)
$('#home').onclick=()=>openLog(false)
$('#download').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report(state),null,2)],{type:'application/json'}))
  a.download='flowpilot-receipt.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
select(0)
