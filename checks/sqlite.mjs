import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
export function connect(path=':memory:'){
 const sql=new DatabaseSync(path)
 sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;')
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='tickets'").get())
  sql.exec(readFileSync(new URL('../drizzle/0000_silly_gabe_jones.sql',import.meta.url),'utf8'))
 return {
  prepare(q){
   const stmt=sql.prepare(q)
   let values=[]
   return {
    bind(...args){values=args;return this},
    first:()=>stmt.get(...values),
    all:()=>({results:stmt.all(...values)}),
    run:()=>stmt.run(...values)
   }
  },
  batch(statements){
   sql.exec('BEGIN IMMEDIATE')
   try{const results=statements.map(s=>s.all());sql.exec('COMMIT');return results}
   catch(e){sql.exec('ROLLBACK');throw e}
  },
  close:()=>sql.close()
 }
}
