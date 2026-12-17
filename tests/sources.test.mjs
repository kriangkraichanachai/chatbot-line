import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readDocument,passages,retrieve} from '../documents.mjs'
import {createChatServer} from '../server.mjs'
import {openHistory} from '../history.mjs'
import {webSearch,checkedAnswer} from '../search.mjs'

test('unsupported currency falls back to source wording',()=>{
  const sources=[{text:'Budget 7350 THB'}]
  assert.doesNotMatch(checkedAnswer('7350 USD',sources),/USD/)
  assert.match(checkedAnswer('7350 USD',sources),/7350 THB/)
  assert.equal(checkedAnswer('7350 บาท',sources),'7350 บาท')
})

test('retrieval keeps page labels, handles Thai and ignores missing topics',async()=>{
  const chunks=passages('รายงาน.pdf',[['หน้า 1','การเดินทาง'],['หน้า 2','งบประมาณ 7350 บาท']])
  assert.match(retrieve(chunks,'งบประมาณเท่าไร')[0].title,/หน้า 2/)
  assert.deepEqual(retrieve(chunks,'กล้วยไม้'),[])
  const text=await readDocument(new File(['blue '.repeat(2000)],'facts.txt'))
  assert.equal(retrieve(text,'blue').length,4)
  await assert.rejects(readDocument(new File([],'empty.txt')))
  await assert.rejects(readDocument({size:11*1024*1024}))
})

test('optional Brave adapter sends only explicit search and returns HTTPS links',async()=>{
  const data=await webSearch('flowers',async(url,options)=>{
    assert.equal(url.searchParams.get('q'),'flowers')
    assert.equal(options.redirect,'error')
    return Response.json({web:{results:[{url:'https://example.org/',title:'A',description:'flowers'}]}})
  },new AbortController().signal,'test')
  assert.equal(data[0].url,'https://example.org/')
})

test('source mode isolates prompts, stores citations and handles no matches',async t=>{
  const previous=process.env.BRAVE_SEARCH_API_KEY
  delete process.env.BRAVE_SEARCH_API_KEY
  t.after(()=>{if(previous!==undefined)process.env.BRAVE_SEARCH_API_KEY=previous})
  const db=openHistory(':memory:')
  const outbound=[]
  let prompt
  const server=createChatServer(db,async (url,options)=>{
    if(String(url).startsWith('https:')){
      outbound.push(String(url))
      return Response.json({query:{pages:[{pageid:123,title:'Topic',extract:'Budget 7350'}]}})
    }
    if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen3:1.7b'}]})
    prompt=options.body
    return new Response(JSON.stringify({message:{content:'7350 [1]'},done:true})+'\n')
  }).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();db.close()})
  const send=extra=>fetch('http://127.0.0.1:'+server.address().port+'/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({message:'private question',notes:'secret',pairs:[['old secret','old answer']],...extra})
  })
  const result=await (await send({documents:[{title:'รายงาน · หน้า 2',text:'Budget 7350'}]})).json()
  assert.match(db.read(result.chat)[0].answer,/หน้า 2/)
  assert.doesNotMatch(prompt,/secret/)
  assert.equal(outbound.length,0)
  assert.match((await (await send({documents:[]})).json()).message.content,/ไม่พบข้อมูล/)
  assert.equal((await send({query:'x',documents:[]})).status,400)
  const web=await (await send({query:'topic'})).json()
  assert.equal(outbound.length,1)
  assert.doesNotMatch(outbound[0],/secret|private|7350/)
  assert.match(web.message.content,/curid=123/)
})
