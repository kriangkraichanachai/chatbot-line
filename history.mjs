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
  db.exec(`CREATE TABLE IF NOT EXISTS labels(chat TEXT PRIMARY KEY,title TEXT,pinned INTEGER DEFAULT 0);
    CREATE TRIGGER IF NOT EXISTS clean_labels AFTER DELETE ON turns
    WHEN NOT EXISTS(SELECT 1 FROM turns WHERE chat=old.chat)
    BEGIN DELETE FROM labels WHERE chat=old.chat; END`)
  const list = db.prepare(`SELECT t.chat, max(saved) AS updated, coalesce(pinned,0) AS pinned,
    coalesce(labels.title,(SELECT substr(question,1,64) FROM turns WHERE chat=t.chat ORDER BY id LIMIT 1)) AS title
    FROM turns t LEFT JOIN labels USING(chat) GROUP BY t.chat ORDER BY pinned DESC,max(id) DESC`)
  const label=db.prepare(`INSERT INTO labels(chat,title,pinned)
    SELECT ?,?,coalesce(?,0) WHERE EXISTS(SELECT 1 FROM turns WHERE chat=?)
    ON CONFLICT(chat) DO UPDATE SET title=coalesce(excluded.title,title), pinned=coalesce(?,pinned)`)
  const read = db.prepare('SELECT question,answer,model FROM turns WHERE chat=? ORDER BY id')
  const exists = db.prepare('SELECT 1 FROM turns WHERE chat=? LIMIT 1')
  const remove = db.prepare('DELETE FROM turns WHERE chat=?')
  return {
    list:()=>list.all(),
    update(id,{title,pinned}){
      const pin=typeof pinned==='boolean'?Number(pinned):null
      const name=typeof title==='string'?title.trim():null
      if(name?.length>100 || (!name && pin===null))return false
      return !!label.run(id,name||null,pin,id,pin).changes
    },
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
