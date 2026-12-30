// A local webhook receiver for synthetic data. State expires on restart.
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {emptyState,packet,report,reduce} from './engine.js'

export function createDesk() {
  let state=emptyState()
  return createServer(async (req,res)=>{
    function finish(status,data){
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(data)+'\n')
    }
    if(req.method!=='POST'||req.url!=='/events') return finish(404,{error:'Use POST /events'})
    if(req.headers.origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return finish(415,{error:'Local JSON clients only'})
    const chunks=[]
    let size=0
    try {
      for await(const buf of req) {
        size+=buf.length
        if(size>32768) return finish(413,{error:'32 KiB limit'})
        chunks.push(buf)
      }
      const list=packet(JSON.parse(Buffer.concat(chunks).toString()))
      if(state.history.length>2500) return finish(429,{error:'Restart this demo to reset'})
      const next=list.reduce(reduce,state)
      state=next
      finish(200,report(next))
    } catch {
      finish(400,{error:'Invalid input or transition. No part of this batch was applied.'})
    }
  })
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  createDesk().listen(9893,'127.0.0.1',()=>console.log('Synthetic data only. POST http://127.0.0.1:9893/events'))
}
