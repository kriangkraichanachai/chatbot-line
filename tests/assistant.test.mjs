import test from 'node:test'
import assert from 'node:assert/strict'
import {directAnswer,promptFor,foodConstraint,selectModel} from '../assistant.mjs'
test('automatic model selection respects manual choices and available models',()=>{
  const models=[{name:'qwen3:1.7b'},{name:'qwen-coder:3b'}]
  assert.equal(selectModel(models,'auto','เขียนโค้ด'),models[1])
  assert.equal(selectModel(models,'auto','สรุป'),models[0])
  assert.equal(selectModel(models,models[0].name,'python'),models[0])
  assert.equal(selectModel(models.slice(0,1),'auto','debug'),models[0])
  assert.equal(selectModel([],'auto','debug'),undefined)
})
test('food constraints apply only to food requests',()=>{
  assert.match(foodConstraint('แนะนำเมนูไม่ใส่นม 3 อย่าง'),/ไม่มี นม/)
  assert.match(foodConstraint('แนะนำอาหารไม่ใส่ ไข่ 2 อย่าง'),/ไม่มี ไข่/)
  assert.equal(foodConstraint('ไม่ใช้คำย่อ'),'')
})
test('clarifies vague requests without overriding specific tasks',()=>{
  assert.match(directAnswer('ช่วยหน่อยครับ',[]),/เรื่องอะไร/)
  assert.equal(directAnswer('ช่วยหน่อย แปลข้อความนี้',[]),null)
})
test('simple menu requests respect count and exclusions',()=>{
  for(const avoid of ['ไข่','นม','หมู','ไก่','ปลา','กุ้ง']){
    const answer=directAnswer('แนะนำอาหารเช้าไม่ใส่ '+avoid+' 5 เมนู',[])
    assert.equal(answer.split('\n').length,5)
    assert.ok(!answer.includes(avoid))
  }
  assert.equal(directAnswer('แนะนำอาหารเช้าไม่ใส่ไข่ 2 เมนู',[['กินเจ','']]),null)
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
