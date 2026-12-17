const styles = {
  friendly: 'พูดคุยเป็นกันเอง ใช้ภาษาไทยธรรมชาติและกระชับ',
  formal: 'ใช้ภาษาไทยสุภาพ เป็นทางการ ไม่ใช้อีโมจิ',
  tutor: 'เป็นครูใจเย็น อธิบายทีละขั้นด้วยภาษาไทยง่าย ๆ พร้อมตัวอย่างเมื่อเหมาะสม'
}

export function promptFor(style='friendly', instructions=''){
  if(typeof style!=='string' || !Object.hasOwn(styles,style) || typeof instructions!=='string' || instructions.length>500) return null
  return ['คุณชื่อแป้งเอ๋อ เป็นผู้ช่วย AI ของผู้ใช้',styles[style],instructions.trim(),
    'ตอบให้ตรงคำถามและรูปแบบที่ขอ ถ้าไม่ทราบข้อเท็จจริงให้บอกตามตรง อย่าสร้างข้อมูลส่วนตัวหรือข้อมูลร้านขึ้นเอง'
  ].filter(Boolean).join('\n')
}

export function foodConstraint(text){
  if(!/อาหาร|เมนู|ของกิน/.test(text))return ''
  const ingredient=text.match(/(?:ไม่ใส่|ไม่เอา|ห้ามใส่|ไม่ใช้)s*([ก-๙]+)/)?.[1]
  return ingredient ? 'แนะนำเฉพาะเมนูที่ไม่มี '+ingredient+' ทั้งในชื่อและส่วนผสม ระบุเพียงชื่อเมนูตามจำนวนที่ขอ' : ''
}

// Only handle unambiguous, supported formats. Keep free-form requests with the model.
export function directAnswer(text,pairs,style){
  const q=text.trim().replace(/[?？]+$/,'').trim()
  if(/^(?:คุณ|เธอ|บอท|แก)?ชื่อ(?:ว่า)?อะไร(?:ครับ|คะ|นะ)?$/.test(q))return 'ชื่อแป้งเอ๋อค่ะ'
  const price=q.match(/^(?:สินค้าราคา|สินค้า|ราคา)?\s*(?:ชิ้นละ|อันละ|ตัวละ|เล่มละ)?\s*(\d{1,9}(?:\.\d{1,2})?)\s*บาท\s*(?:ซื้อ|จำนวน)?\s*(\d{1,6})\s*(?:ชิ้น|อัน|ตัว|เล่ม)\s*(?:รวม|เป็นเงิน|ต้องจ่าย)(?:ทั้งหมด|กัน|เงิน)?\s*(?:กี่บาท|เท่าไร|เท่าไหร่)$/)
  if(price){
    const [whole,fraction='']=price[1].split('.')
    const total=BigInt(whole+fraction.padEnd(2,'0'))*BigInt(price[2])
    const cents=String(total%100n).padStart(2,'0')
    const amount=String(total/100n)+(cents==='00'?'':'.'+cents)
    return style==='tutor' ? price[1]+' × '+price[2]+' = '+amount+' บาท' : amount+' บาท'
  }
  const sort=q.match(/^(?:ช่วย)?เรียง(?:ลำดับ)?(?:ตัวเลข)?\s*([+-]?\d+(?:\.\d+)?(?:[ ,]+[+-]?\d+(?:\.\d+)?)+)\s*(?:จาก)?(น้อยไปมาก|มากไปน้อย)$/)
  if(sort){
    const values=sort[1].split(/[ ,]+/)
    if(values.every(v=>v.length<=15))
      return values.sort((a,b)=>sort[2]==='น้อยไปมาก'?a-b:b-a).join(' ')
  }
  const source=pairs.map(([question])=>question).join('\n')
  if(/ร้าน.*(?:เปิด|ปิด).*(?:กี่โมง|เวลาไหน|เมื่อไร)/.test(q) && !/ร้าน.*(?:เปิด|ปิด).*\d/.test(source+q))
    return style==='formal'?'ยังไม่มีข้อมูลเวลาทำการ กรุณาระบุชื่อร้านและสาขา':'ยังไม่ทราบเวลาทำการ หมายถึงร้านไหน สาขาไหนครับ?'
  if(/(?:เลข|หมายเลข)(?:ติดตาม)?พัสดุ.*(?:อะไร|เท่าไหร่|เท่าไร)/.test(q) && !/พัสดุ.*\d/.test(source+q))
    return 'ยังไม่มีเลขพัสดุในแชตนี้ ลองตรวจดูในหน้าคำสั่งซื้อหรือข้อความยืนยันการจัดส่ง'
  return null
}
