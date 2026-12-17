// Manual Ollama checks use in-memory SQLite and an ephemeral loopback port.
import { createChatServer } from '../server.mjs'
import { openHistory } from '../history.mjs'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'

async function memoryCheck(enabled){
  const elements={}
  const select=k=>elements[k]??={style:{},value:'',classList:{toggle(){}},append(){},replaceChildren(){},focus(){},setAttribute(){}}
  let request,last
  const context={
    document:{querySelector:select,querySelectorAll:()=>[],createElement:()=>({...select('row')})},
    AbortController,TextDecoderStream,setInterval,clearInterval,setTimeout(){},clearTimeout(){},
    localStorage:{getItem:key=>key==='chat.notes'?JSON.stringify({enabled,text:'ชอบสีชมพู'}):null},
    async fetch(path,options){
      if(path==='/chat')request=JSON.parse(options.body)
      const response=await fetch(base+path,options)
      if(path==='/chat')last=JSON.parse((await response.clone().text()).trim().split('\n').at(-1))
      return response
    }
  }
  const evaluate=code=>runInNewContext(code,context)
  evaluate(readFileSync(new URL('../index.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0])
  async function ready(){
    const end=Date.now()+55000
    while(evaluate('loading||!!pending')){
      if(Date.now()>end)throw Error('timeout')
      await new Promise(resolve=>setTimeout(resolve,100))
    }
  }
  async function send(message){
    select('footer textarea').value=message
    await select('form').onsubmit({preventDefault(){}})
    await ready()
    assert.ok(last?.done&&last.chat)
  }
  await ready()
  await send('กำลังจัดงานประชุมประจำปีของทีมและเตรียมสถานที่ให้เหมาะกับผู้เข้าร่วมทุกคน โดยต้องวางแผนการเดินทางและค่าใช้จ่ายล่วงหน้า งบงานประชุมห้ามเกิน 7350 บาท ตอบสั้น ๆ')
  for(let i=1;i<=13;i++)await send(i+' บาท 3 ชิ้นรวมเท่าไร')
  const ask='งบงานประชุมห้ามเกินกี่บาท ตอบตัวเลขเท่านั้น'
  await send(ask)
  console.log('15:',request.summary,evaluate('pairs.at(-1)[1]'))
  assert.match(evaluate('pairs.at(-1)[1]'),/7,?350/)
  assert.equal(request.notes,enabled?'ชอบสีชมพู':'')
  const id=last.chat
  await evaluate('openChat({chat:'+JSON.stringify(id)+'})')
  await ready()
  console.log('reopened:',evaluate('summary'))
  await send(ask)
  assert.match(evaluate('pairs.at(-1)[1]'),/7,?350/)
  evaluate("$('#reset').onclick()")
  await send('ชื่ออะไร')
  assert.equal(request.summary,'')
  assert.deepEqual(request.highlights,[])
  assert.deepEqual(request.pairs,[])
  assert.notEqual(last.chat,id)
  console.log('isolated')
}


const questions=readFileSync(new URL('cases.md',import.meta.url),'utf8')
  .split('\n').filter(line=>/^\| \d+ /.test(line)).map(line=>line.split('|')[2].trim())
const db=openHistory(':memory:')
const server=createChatServer(db).listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
try{
  if(process.argv.includes('--memory')){
    await memoryCheck(false)
    await memoryCheck(true)
  }
  else for(let round=1;round<=3;round++){
    for(const [i,message] of questions.entries()){
      const start=performance.now()
      const res=await fetch(base+'/chat',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message,pairs:[],model:'qwen3:1.7b'})
      })
      if(!res.ok)throw Error(String(res.status))
      let first,buffer='',answer='',last
      for await(const chunk of res.body.pipeThrough(new TextDecoderStream())){
        const lines=(buffer+chunk).split('\n')
        buffer=lines.pop()
        for(const line of lines.filter(Boolean)){
          last=JSON.parse(line)
          if(last.message?.content)first??=Math.round(performance.now()-start)
          answer+=last.message?.content||''
        }
      }
      if(!last?.done||!answer)throw Error('Incomplete response')
      console.log(round,i+1,first,Math.round(performance.now()-start),
        last.eval_duration?Math.round(last.eval_count*1e9/last.eval_duration):'-',JSON.stringify(answer))
    }
  }
}finally{
  server.close()
  db.close()
}
