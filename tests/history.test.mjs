import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openHistory} from '../history.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('history survives reopening, isolates chats and respects deletion',()=>{
  const dir=mkdtempSync(join(tmpdir(),'chat-test-'))
  const path=join(dir,'test.sqlite')
  let db=openHistory(path)
  try {
    const id=db.save(null,'มะลิ','ตกลง')
    const other=db.save(null,'hello','hi')
    db.close()
    db=openHistory(path)
    assert.equal(db.read(id)[0].question,'มะลิ')
    db.save(id,'ชื่ออะไร','มะลิ','second')
    assert.equal(db.read(id)[1].model,'second')
    assert.deepEqual(db.list().map(c=>c.chat),[id,other])
    assert.equal(db.read(id).length,2)
    assert.equal(db.remove(id),2)
    assert.throws(()=>db.save(id,'late','reply'))
    assert.equal(db.read(other).length,1)
  } finally {
    db.close()
    rmSync(dir,{recursive:true})
  }
})
