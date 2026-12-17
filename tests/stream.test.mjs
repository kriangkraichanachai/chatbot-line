import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createChatServer } from '../server.mjs'
import { openHistory } from '../history.mjs'

test('interrupted replies are not saved and the next chat succeeds',async t=>{
  const db=openHistory(':memory:')
  const line=done=>JSON.stringify({message:{content:'hello'},done})+'\n'
  let mode='offline'
  const server=createChatServer(db,async (url,{signal})=>{
    if(mode==='offline')throw Error('offline')
    if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen3:1.7b'}]})
    if(mode==='cancel')return new Response(new ReadableStream({
      start(controller){
        controller.enqueue(new TextEncoder().encode(line(false)))
        signal.addEventListener('abort',()=>controller.close(),{once:true})
      }
    }))
    return new Response(line(mode==='ok'))
  }).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.closeAllConnections();server.close();db.close()})
  const send=signal=>fetch('http://127.0.0.1:'+server.address().port+'/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},signal,
    body:JSON.stringify({message:'สวัสดี',pairs:[],model:'auto'})
  })
  assert.equal((await send()).status,503)
  mode='truncated'
  assert.equal((await send()).status,200)
  assert.deepEqual(db.list(),[])
  mode='cancel'
  const abort=new AbortController()
  const reader=(await send(abort.signal)).body.getReader()
  await reader.read()
  abort.abort()
  mode='ok'
  const result=await (await send()).json()
  assert.ok(result.done)
  assert.equal(result.model,'qwen3:1.7b')
  assert.equal(db.list().length,1)
  assert.equal(db.read(result.chat).length,1)
})
