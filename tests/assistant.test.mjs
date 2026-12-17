import test from 'node:test'
import assert from 'node:assert/strict'
import {directAnswer,promptFor,foodConstraint} from '../assistant.mjs'
test('food constraints apply only to food requests',()=>{
  assert.match(foodConstraint('แนะนำเมนูไม่ใส่นม 3 อย่าง'),/ไม่มี นม/)
  assert.equal(foodConstraint('ไม่ใช้คำย่อ'),'')
})
test('profiles and instruction limits',()=>{
  assert.match(promptFor('formal','เรียกฉันว่าต้น'),/เรียกฉันว่าต้น/)
  assert.equal(promptFor('unknown'),null)
  assert.equal(promptFor('friendly','a'.repeat(501)),null)
})
test('unit totals, decimals and numeric ordering',()=>{
  assert.equal(directAnswer('125 บาท 3 ชิ้นรวมเท่าไร',[]),'375 บาท')
  assert.equal(directAnswer('ชิ้นละ 0.15 บาท ซื้อ 3 ชิ้น รวมกี่บาท',[],'tutor'),'0.15 × 3 = 0.45 บาท')
  assert.equal(directAnswer('เรียง 10 -2 1 จากมากไปน้อย',[]),'10 1 -2')
  assert.equal(directAnswer('125 บาท 3 ชิ้นรวมเท่าไร ลด 10%',[]),null)
})
test('no invented shop hours or tracking IDs',()=>{
  assert.match(directAnswer('ร้านเปิดกี่โมง',[]),/ยังไม่ทราบ/)
  assert.match(directAnswer('เลขพัสดุของฉันคืออะไร',[]),/ยังไม่มี/)
  assert.equal(directAnswer('ร้านเปิดกี่โมง',[['ร้านเปิด 9 โมง','ตกลง']]),null)
})
test('assistant name is stable across profiles',()=>{
  for(const style of ['friendly','formal','tutor']){
    assert.match(promptFor(style),/แป้งเอ๋อ/)
    assert.match(directAnswer('คุณชื่ออะไร',[],style),/แป้งเอ๋อ/)
  }
})
