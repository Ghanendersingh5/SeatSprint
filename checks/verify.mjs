import {connect} from './sqlite.mjs'
import {handle} from '../app/service.mjs'
import {ticketPDF} from '../app/pdf.mjs'
import {routes,dateAt} from '../app/trips.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=connect(),now=Date.now(),day=dateAt(1,now)
const id=()=>crypto.randomUUID().replaceAll('-','')
const accounts=Array.from({length:100},id)
const [a,b]=accounts
async function api(key,action,fields={},status=200,offset=0){
 const result=await handle(new Request('http://localhost/api',{method:'POST',headers:{'X-Account':key,'Content-Type':'application/json'},body:JSON.stringify({day,action,...fields})}),db,now+offset)
 const data=await result.json()
 if(status)assert.equal(result.status,status,JSON.stringify(data))
 return {status:result.status,...data}
}
await api('','hold',{},401)
await api(id(),'login',{},401)
await api(a,'register',{name:'Ghanender Singh'})
for(const k of accounts.slice(1))await api(k,'register',{name:'Test Rider'})
assert.equal((await api(a,'login')).user.admin,1)
assert.equal((await api(b,'login')).user.admin,0)
await api(b,'admin',{},403)
const claim={trip:'SS101',seat:1,ref:id()}
await api(a,'hold',{...claim,seat:25},400)
await api(a,'hold',{...claim,day:dateAt(-1,now)},400)
const results=await Promise.all(accounts.map(k=>api(k,'hold',{...claim,ref:id()},0)))
assert.equal(results.filter(x=>x.status===409).length,99)
assert.equal(results.filter(x=>x.status===200).length,1)
const i=results.findIndex(x=>x.status===200),winner=accounts[i],other=accounts[(i+1)%100]
const ticket=results[i].mine[0],ref=ticket.ref
assert.equal((await api(winner,'hold',{...claim,ref},200,5000)).mine[0].expires,ticket.expires)
await api(winner,'hold',{...claim,seat:2},409)
await api(other,'pay',{ref},404)
await api(winner,'pay',{ref})
const paid=await api(winner,'pay',{ref})
assert.equal(paid.mine.length,1)
assert.equal(paid.mine[0].state,'paid')
assert.equal((await api(other,'view')).mine.length,0)
await api(other,'hold',{...claim,trip:'SS102'})
await api(other,'release',{ref:claim.ref})
await api(other,'hold',{...claim,ref:id(),day:dateAt(2,now)})
await api(winner,'refund',{ref})
await api(winner,'refund',{ref})
await api(winner,'pay',{ref},409)
const r=id()
await api(winner,'hold',{...claim,ref:r})
await api(winner,'pay',{ref:r},409,90000)
await api(other,'hold',{...claim,ref:id()},200,90001)
const stats=(await api(a,'admin',{},200,90002)).stats
assert.equal(stats.find(x=>x.state==='refunded').total,1)
assert.equal(stats.find(x=>x.state==='held').total,1)
const pdf=ticketPDF(routes[0],paid.mine[0],paid.user)
assert(pdf.startsWith('%PDF')&&pdf.includes(ref))
if(process.argv[2])writeFileSync(process.argv[2],pdf)
db.close()
console.log('PASS: registration, role checks, 100 competing requests (1 hold, 99 conflicts), retries, expiry, cross-account access, seat isolation, refunds, dashboard and PDF.')
