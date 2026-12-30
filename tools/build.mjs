// Rebuild the importable workflow and its reference output from one engine.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {sample,report,reduce,emptyState} from '../engine.js'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const src=(await readFile('engine.js','utf8')).replaceAll('export ','')
const codeNode=(name,x,y,code,notes)=>({name,type:'n8n-nodes-base.code',typeVersion:2,position:[x,y],
  parameters:{mode:'runOnceForAllItems',jsCode:code},notes,notesInFlow:true})
const n=[
  {name:'Test run',type:'n8n-nodes-base.manualTrigger',typeVersion:1,parameters:{},position:[-610,-105]},
  codeNode('Six events',-390,-105,'return [{json:{events:'+JSON.stringify(sample,null,2)+'}}]','Includes a replay and a billing approval.'),
  {name:'Local POST',type:'n8n-nodes-base.webhook',typeVersion:2,position:[-390,150],webhookId:'3123072b-aedc-40fc-9d2b-3b9a93851709',
    parameters:{httpMethod:'POST',path:'flowpilot-intake',responseMode:'lastNode',responseData:'firstEntryJson',options:{}},
    notesInFlow:true,notes:'Test URL only. Accept synthetic events on a private instance.'},
  codeNode('Validate batch',-130,10,src.slice(src.indexOf('const corpus'),src.indexOf('const stop'))+
    src.slice(src.indexOf('function validate'),src.indexOf('function scoreEvent'))+
    src.slice(src.indexOf('function packet'),src.indexOf('function report'))+
    '\nconst input=$input.first().json;\nreturn [{json:{events:packet(input.body ?? input)}}]','1–40 ordered events. Invalid batches fail closed.'),
  codeNode('Classify in memory',135,10,src.slice(0,src.indexOf('function emptyState'))+
    '\nreturn [{json:{events:$input.first().json.events.map(e=>e.action==="submit"?{...e,prediction:classify(e.text)}:e)}}]','24 examples. No external model or key.'),
  codeNode('Review and dispatch',400,10,src.slice(src.indexOf('function emptyState'),src.indexOf('function validate'))+
    src.slice(src.indexOf('function applyScored'),src.indexOf('function reduce'))+
    src.slice(src.indexOf('function report'),src.indexOf('const sample='))+
    '\nreturn [{json:report($input.first().json.events.reduce(applyScored,emptyState()))}]','Virtual retries and mock outbox. No external writes.')
]
n.forEach((v,i)=>v.id='8479d905-d309-4ae4-9d57-72b137c5220'+i)
const connections={}
for (const [i,j] of [[0,1],[1,3],[2,3],[3,4],[4,5]]) connections[n[i].name]={main:[[{node:n[j].name,type:'main',index:0}]]}
const flow={name:'FlowPilot - Service intake lab',id:'FP9labReplay2026',active:false,nodes:n,connections,settings:{executionOrder:'v1'}}
const save=(file,obj)=>writeFile(file,JSON.stringify(obj,null,2)+'\n')
await mkdir('workflow',{recursive:true})
await save('workflow/flowpilot.json',flow)
await save('workflow/request.json',{events:sample})
await save('workflow/receipt.json',report(sample.reduce(reduce,emptyState())))
