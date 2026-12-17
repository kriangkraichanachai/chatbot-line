// Browser-only readers. Only the matching passages leave this tab, for local inference.
const segmenter=new Intl.Segmenter('th',{granularity:'word'})
const ignored=new Set('อะไร เท่าไร เท่าไหร่ ที่ คือ ใน จาก ของ และ ให้ ช่วย มี อยาก ทราบ กรุณา บอก ไหม ครับ ค่ะ คะ หรือ นี้ ไฟล์ เอกสาร กี่ บาท เมื่อไร ไหน เกี่ยว กับ what is the a of in how much'.split(' '))
function words(text){
  return [...segmenter.segment(text.toLowerCase())].filter(s=>s.isWordLike&&!ignored.has(s.segment)).map(s=>s.segment)
}
export function passages(name,sections){
  const chunks=[]
  let total=0
  for(const [label,raw] of sections){
    const text=raw.trim()
    total+=text.length
    if(total>1_000_000)throw Error('เอกสารยาวเกินหนึ่งล้านตัวอักษร')
    for(let start=0;start<text.length;start+=720){
      const body=text.slice(start,start+840)
      chunks.push({title:name.slice(0,140)+' · '+label+' · ส่วน '+(1+start/720),text:body})
      if(start+840>=text.length)break
    }
  }
  if(!chunks.length)throw Error('ไม่พบข้อความในไฟล์ ยังไม่รองรับเอกสารสแกน')
  return chunks
}
export function retrieve(chunks,query){
  const keys=[...new Set(words(query.slice(0,500)))].slice(0,32)
  if(/สรุป|ภาพรวม|summari[sz]e/i.test(query)&&keys.length<=2){
    return chunks.length<=4?chunks:[0,1,2,3].map(i=>chunks[Math.round(i*(chunks.length-1)/3)])
  }
  return chunks.map(chunk=>{
    const text=chunk.text.toLowerCase()
    const score=keys.reduce((n,key)=>n+(text.includes(key)?1:0),0)
    return {chunk,score}
  }).filter(hit=>hit.score>0).sort((a,b)=>b.score-a.score).slice(0,4).map(hit=>hit.chunk)
}
async function pdfSections(data){
  const pdf=await import('/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs'
  const task=pdf.getDocument({data,isEvalSupported:false,disableFontFace:true,isOffscreenCanvasSupported:false})
  task.onPassword=()=>task.destroy()
  try{
    const doc=await task.promise
    if(doc.numPages>150)throw Error('รองรับ PDF สูงสุด 150 หน้า')
    const sections=[]
    for(let i=1;i<=doc.numPages;i++){
      const page=await doc.getPage(i)
      const content=await page.getTextContent()
      sections.push(['หน้า '+i,content.items.map(item=>item.str+(item.hasEOL?'\n':' ')).join('')])
      page.cleanup()
    }
    return sections
  }finally{await task.destroy()}
}
async function officeSections(data,ext){
  const {unzipSync,strFromU8}=await import('/zip.mjs')
  let size=0
  const files=unzipSync(data,{filter(entry){
    if(!/^(word\/document|xl\/(workbook|sharedStrings|worksheets\/sheet\d+))\.xml$/.test(entry.name)&&entry.name!=='xl/_rels/workbook.xml.rels')return false
    size+=entry.originalSize
    if(size>16_000_000)throw Error('ไฟล์ Office มีข้อมูลมากเกินไป')
    return true
  }})
  function xml(path){
    const raw=strFromU8(files[path])
    if(/<!DOCTYPE/i.test(raw))throw Error('รูปแบบ XML ไม่รองรับ')
    const doc=new DOMParser().parseFromString(raw,'application/xml')
    if(doc.querySelector('parsererror'))throw Error('ไฟล์ Office เสียหาย')
    return doc
  }
  const tags=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name))
  const texts=node=>tags(node,'t').map(t=>t.textContent).join('')
  if(ext==='docx'){
    return [['เนื้อหา',tags(xml('word/document.xml'),'p').map(texts).join('\n')]]
  }
  const shared=files['xl/sharedStrings.xml']?tags(xml('xl/sharedStrings.xml'),'si').map(texts):[]
  const relations=new Map(tags(xml('xl/_rels/workbook.xml.rels'),'Relationship')
    .map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]))
  const sections=[]
  for(const sheet of tags(xml('xl/workbook.xml'),'sheet')){
    if(['hidden','veryHidden'].includes(sheet.getAttribute('state')))continue
    const target=relations.get(Array.from(sheet.attributes).find(a=>a.localName==='id')?.value)
    if(!target)continue
    const path=target.startsWith('/')?target.slice(1):'xl/'+target
    if(!files[path])continue
    const rows=tags(xml(path),'row').map(row=>tags(row,'c').map(c=>{
      const value=tags(c,'v')[0]?.textContent??''
      const type=c.getAttribute('t')
      return c.getAttribute('r')+'='+(type==='s'?shared[value]:type==='inlineStr'?texts(c):value)
    }).join(' | '))
    sections.push(['ชีต '+sheet.getAttribute('name'),rows.join('\n')])
  }
  return sections
}
export async function readDocument(file){
  if(file.size>10*1024*1024)throw Error('รองรับไฟล์ไม่เกิน 10 MB')
  const ext=file.name.split('.').pop().toLowerCase()
  const data=new Uint8Array(await file.arrayBuffer())
  let sections
  if(['txt','md','csv'].includes(ext))sections=[['ข้อความ',new TextDecoder('utf-8',{fatal:true}).decode(data)]]
  else if(ext==='pdf')sections=await pdfSections(data)
  else if(['docx','xlsx'].includes(ext))sections=await officeSections(data,ext)
  else throw Error('ไม่รองรับนามสกุลนี้')
  return passages(file.name.replace(/[\r\n]/g,' '),sections)
}
