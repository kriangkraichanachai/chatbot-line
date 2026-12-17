import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

export function openHistory(path) {
  const db = new DatabaseSync(path)
  db.exec(`CREATE TABLE IF NOT EXISTS turns(
    id INTEGER PRIMARY KEY, chat TEXT NOT NULL, question TEXT NOT NULL,
    answer TEXT NOT NULL, saved INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chat_order ON turns(chat,id)`)
  if(!db.prepare('PRAGMA table_info(turns)').all().some(c=>c.name==='model')){
    db.exec('ALTER TABLE turns ADD COLUMN model TEXT')
  }
  const insert = db.prepare('INSERT INTO turns(chat,question,answer,saved,model) VALUES(?,?,?,?,?)')
  const list = db.prepare(`SELECT chat, max(saved) AS updated,
    (SELECT substr(question,1,64) FROM turns WHERE chat=t.chat ORDER BY id LIMIT 1) AS title
    FROM turns t GROUP BY chat ORDER BY max(id) DESC`)
  const read = db.prepare('SELECT question,answer,model FROM turns WHERE chat=? ORDER BY id')
  const exists = db.prepare('SELECT 1 FROM turns WHERE chat=? LIMIT 1')
  const remove = db.prepare('DELETE FROM turns WHERE chat=?')
  return {
    list:()=>list.all(),
    read:id=>read.all(id),
    remove:id=>remove.run(id).changes,
    save(id,question,answer,model=null){
      if (id && !exists.get(id)) throw Error('Chat removed')
      const chat=id || randomUUID()
      insert.run(chat,question,answer,Date.now(),model)
      return chat
    },
    close:()=>db.close()
  }
}
