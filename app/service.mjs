import {routes,dateAt,departure} from './trips.mjs'

export async function handle(req,db,now=Date.now()){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
 const fail=(message,status=400)=>json({error:message},status)
 if(!db)return fail('Storage unavailable',503)
 if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('Expected JSON')
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return fail('Invalid request')
 const {action,name,day,trip,seat,ref}=body
 const query=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
 const key=req.headers.get('X-Account')||''
 let user
 if(key){
  if(!/^[0-9a-f]{32}$/.test(key))return fail('Check your sign-in key.',401)
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
  const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  if(action==='register'){
   if(typeof name!=='string'||!/^[A-Za-z][a-zA-Z .'-]{1,39}$/.test(name.trim()))return fail('Use 2–40 English letters for the ticket name.')
   // First account on this owner-private installation operates the dashboard.
   await query('INSERT OR IGNORE INTO users(name,digest,admin) SELECT ?,?,NOT EXISTS(SELECT 1 FROM users)',name.trim(),digest).run()
  }
  user=await query('SELECT id,name,admin FROM users WHERE digest=?',digest).first()
  if(!user)return fail('Sign-in key not recognised.',401)
 }
 if(action!=='view'&&!user)return fail('Create an account or sign in to continue.',401)
 const route=routes.find(r=>r.id===trip)
 if(action==='hold'){
  if(!route||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||
    !Array.from({length:31},(_,i)=>dateAt(i,now)).includes(day)||departure(route,day)<=now)
    return fail('Select an upcoming departure within 30 days.')
  if(!Number.isInteger(seat)||seat<1||seat>24||typeof ref!=='string'||!/^[a-f0-9]{32}$/.test(ref))return fail('Invalid seat or reference')
  const [, ,check]=await db.batch([
   query("UPDATE tickets SET state='expired' WHERE state='held' AND expires<=?",now),
   query("INSERT OR IGNORE INTO tickets(ref,owner,day,trip,seat,state,expires,created) VALUES(?,?,?,?,?,'held',?,?)",ref,user.id,day,trip,seat,Math.min(now+90000,departure(route,day)),now),
   query("SELECT ref FROM tickets WHERE ref=? AND owner=? AND day=? AND trip=? AND seat=? AND state='held'",ref,user.id,day,trip,seat)
  ])
  if(!check.results.length)return fail('Seat taken or an existing hold is active. Choose again.',409)
 }else if(['pay','release','refund'].includes(action)){
  const [from,to]={pay:['held','paid'],release:['held','released'],refund:['paid','refunded']}[action]
  if(typeof ref!=='string')return fail('Missing ticket reference')
  const ticket=await query('SELECT * FROM tickets WHERE owner=? AND ref=?',user.id,ref).first()
  if(!ticket)return fail('Ticket not found.',404)
  if(ticket.state!==to){
   if(departure(routes.find(r=>r.id===ticket.trip),ticket.day)<=now)return fail('Trip has departed.',409)
   const result=await query("UPDATE tickets SET state=? WHERE ref=? AND owner=? AND (state=? OR state=?) AND (state!='held' OR expires>?) RETURNING ref",to,ref,user.id,from,to,now).first()
   if(!result)return fail('This reservation has expired or changed.',409)
  }
 }else if(!['register','view','login','admin'].includes(action))return fail('Unknown operation')
 if(action==='admin'){
  if(!user.admin)return fail('Operator access required.',403)
  const stats=await query("SELECT trip,day,state,count(*) AS total FROM tickets WHERE state IN ('paid','refunded') OR (state='held' AND expires>?) GROUP BY day,trip,state ORDER BY day DESC,trip",now).all()
  return json({stats:stats.results})
 }
 if(typeof day!=='string')return fail('Select a date')
 const [occupied,mine]=await db.batch([
  query("SELECT seat,trip,state FROM tickets WHERE day=? AND (state='paid' OR (state='held' AND expires>?))",day,now),
  query("SELECT ref,day,trip,seat,state,expires FROM tickets WHERE owner=? AND (state IN ('paid','refunded') OR (state='held' AND expires>?)) ORDER BY created DESC",user?.id||0,now)
 ])
 return json({now,user:user||null,occupied:occupied.results,mine:mine.results})
}
