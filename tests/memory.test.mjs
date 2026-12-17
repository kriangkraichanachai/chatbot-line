import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'

test('only five completed pairs survive, reset and expiry clear context', async () => {
  const elements = {}
  const select = key => elements[key] ??= {
    style:{}, value:'', classList:{toggle(){}}, append(){}, replaceChildren(){},
    focus(){}, setAttribute(){},close(){},showModal(){}
  }
  let expire, sent
  const stored=new Map([['chat.model','second']])
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  runInNewContext(html.split('<script>')[1].split('</script>')[0], {
    document:{querySelector:select,querySelectorAll:()=>[],createElement:()=>({...select('row')})},
    AbortController, TextDecoderStream,setInterval,clearInterval,
    confirm:()=>true,
    localStorage:{getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value),removeItem:key=>stored.delete(key)},
    setTimeout(fn,ms){assert.equal(ms,1800000);expire=fn},clearTimeout(){},
    async fetch(path,options){
      if(path==='/history')return Response.json([])
      if(path==='/summary')return Response.json({summary:'หัวข้อเดิม'})
      if(path==='/models')return Response.json(['first','second'])
      sent=JSON.parse(options.body)
      return Response.json({message:{content:'ok'},done:true})
    }
  })
  async function send(value){
    select('footer textarea').value=value
    await select('form').onsubmit({preventDefault(){}})
  }
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(select('#model').value,'second')
  select('#model').value='first'
  select('#model').onchange()
  assert.equal(stored.get('chat.model'),'first')
  select('#personality').onclick()
  select('#tone').value='tutor'
  select('#instructions').value='ตอบสั้น'
  select('#saveStyle').onclick()
  for(let i=0;i<7;i++) await send(String(i))
  assert.equal(sent.style,'tutor')
  assert.equal(sent.model,'first')
  assert.equal(sent.instructions,'ตอบสั้น')
  assert.deepEqual(sent.pairs.map(pair=>pair[0]),['1','2','3','4','5'])
  assert.deepEqual(sent.highlights,[['0','ok']])
  await new Promise(resolve=>setImmediate(resolve))
  await send('check summary')
  assert.equal(sent.summary,'หัวข้อเดิม')
  assert.equal(sent.notes,'')
  select('#notes').value='ชื่อมะลิ'
  select('#useNotes').checked=true
  select('#saveMemory').onclick()
  expire()
  await send('after expiry')
  assert.deepEqual(sent.pairs,[])
  assert.deepEqual(sent.highlights,[])
  assert.equal(sent.notes,'ชื่อมะลิ')
  await send('/reset')
  await send('after reset')
  assert.deepEqual(sent.pairs,[])
  assert.equal(sent.notes,'ชื่อมะลิ')
  select('#remember').onclick()
  select('#useNotes').checked=false
  select('#saveMemory').onclick()
  await send('disabled')
  assert.equal(sent.notes,'')
  select('#deleteMemory').onclick()
  assert.equal(stored.has('chat.notes'),false)
  for(let i=0;i<16;i++)await send('x'.repeat(120))
  assert.equal(sent.highlights.length,8)
  assert.equal(sent.highlights[0][0],'after reset')
  assert.equal(sent.highlights[7][0].length,100)
  select('#clearContext').onclick()
  await send('after clear')
  assert.deepEqual(sent.pairs,[])
  assert.deepEqual(sent.highlights,[])
  assert.equal(sent.summary,'')
  await send('/reset')
  await send('new room')
  assert.deepEqual(sent.highlights,[])
})
