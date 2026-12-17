// Guard the common case where a model converts or invents a currency.
export function checkedAnswer(answer,sources){
  const evidence=sources.map(s=>s.text).join('\n')
  const units=[/\bUSD\b|\$|ดอลลาร์/i,/\bTHB\b|฿|บาท/i,/\bEUR\b|€|ยูโร/i,/\bJPY\b|¥|เยน/i,/\bGBP\b|£|ปอนด์/i]
  if(units.some(unit=>unit.test(answer)&&!unit.test(evidence))){
    const index=sources.findIndex(s=>units.some(unit=>unit.test(s.text)))
    if(index<0)return 'ไม่พบหน่วยเงินที่ยืนยันได้จากแหล่งข้อมูล'
    return 'ข้อความจากต้นฉบับ ['+(index+1)+']\n'+sources[index].text
  }
  return answer
}

export async function webSearch(query,fetch,signal,key=process.env.BRAVE_SEARCH_API_KEY){
  const options={signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),
    headers:{'User-Agent':'SakuraLocal/2.3 (https://github.com/kriangkraichanachai/chatbot-line)'}}
  if(key){
    options.headers['X-Subscription-Token']=key
    options.redirect='error'
    const url=new URL('https://api.search.brave.com/res/v1/web/search')
    url.search=new URLSearchParams({q:query,count:'4',text_decorations:'false'})
    const res=await fetch(url,options)
    if(!res.ok)throw Error('search failed')
    const {web}=await res.json()
    return (web?.results||[]).filter(r=>r.description&&/^https:\/\/\S+$/.test(r.url))
      .slice(0,4).map(r=>({title:r.title.slice(0,150),url:r.url,text:r.description.slice(0,840)}))
  }
  const lang=/[ก-๙]/.test(query)?'th':'en'
  const url=new URL('https://'+lang+'.wikipedia.org/w/api.php')
  url.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'search',
    gsrsearch:query,gsrlimit:'3',prop:'extracts',exintro:'1',explaintext:'1',exchars:'800',exlimit:'3'})
  const res=await fetch(url,options)
  if(!res.ok)throw Error('search failed')
  const data=await res.json()
  if(data.error)throw Error('search failed')
  return (data.query?.pages||[]).filter(p=>p.extract?.trim()).sort((a,b)=>a.index-b.index)
    .map(p=>({title:p.title,text:p.extract.slice(0,840),url:url.origin+'/?curid='+p.pageid}))
}
