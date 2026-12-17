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
  let expire, sent, stored
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  runInNewContext(html.split('<script>')[1].split('</script>')[0], {
    document:{querySelector:select,querySelectorAll:()=>[],createElement:()=>({...select('row')})},
    AbortController, TextDecoderStream,
    localStorage:{getItem:()=>stored,setItem:(key,value)=>{stored=value}},
    setTimeout(fn,ms){assert.equal(ms,1800000);expire=fn},clearTimeout(){},
    async fetch(path,options){
      if(path==='/ready')return Response.json(true)
      sent=JSON.parse(options.body)
      return Response.json({message:{content:'ok'},done:true})
    }
  })
  async function send(value){
    select('footer textarea').value=value
    await select('form').onsubmit({preventDefault(){}})
  }
  select('#personality').onclick()
  select('#tone').value='tutor'
  select('#instructions').value='ตอบสั้น'
  select('#saveStyle').onclick()
  for(let i=0;i<7;i++) await send(String(i))
  assert.equal(sent.style,'tutor')
  assert.equal(sent.instructions,'ตอบสั้น')
  assert.deepEqual(sent.pairs.map(pair=>pair[0]),['1','2','3','4','5'])
  expire()
  await send('after expiry')
  assert.deepEqual(sent.pairs,[])
  await send('/reset')
  await send('after reset')
  assert.deepEqual(sent.pairs,[])
})
