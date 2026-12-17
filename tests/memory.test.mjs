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
    localStorage:{getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)},
    setTimeout(fn,ms){assert.equal(ms,1800000);expire=fn},clearTimeout(){},
    async fetch(path,options){
      if(path==='/history')return Response.json([])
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
  expire()
  await send('after expiry')
  assert.deepEqual(sent.pairs,[])
  await send('/reset')
  await send('after reset')
  assert.deepEqual(sent.pairs,[])
})
