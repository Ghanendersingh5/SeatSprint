"use client"
import {useState,useRef,useEffect} from 'react'
import {BusFront,ArrowRight,ArrowLeftRight,CalendarDays,MapPin,Ticket,UserRound,Download,Clock,ChartNoAxesColumn,ChevronRight,Copy,X,Armchair,Route,ArrowUpRight} from 'lucide-react'
import {routes,dateAt,departure} from './trips.mjs'
import {ticketPDF} from './pdf.mjs'
type RouteInfo={from:string,to:string,name:string,start:string,end:string,id:string,fare:number}
const trips=routes as RouteInfo[]
const route=(id:string)=>trips.find(t=>t.id===id)!
const seat=(n:number)=>'S'+String(n).padStart(2,'0')
const pretty=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',weekday:'short',timeZone:'UTC'})
const random=()=>crypto.randomUUID().replaceAll('-','')
const cities=['Delhi','Jaipur','Chandigarh','Rishikesh']
export default function Page(){
 const [from,F]=useState('Delhi'),[to,T]=useState('Jaipur'),[day,D]=useState('')
 const [view,V]=useState('trips'),[current,C]=useState('SS101'),[chosen,S]=useState(0)
 const [data,A]=useState<any>({mine:[],occupied:[]}),[stats,B]=useState<any[]>([])
 const [key,K]=useState(''),[auth,H]=useState(''),[msg,M]=useState(''),[busy,P]=useState(false)
 const [now,N]=useState(0),[offline,O]=useState(false),[ready,R]=useState(false)
 const lock=useRef(false), version=useRef(0), skew=useRef(0)
 const user=data.user, hold=data.mine.find((x:any)=>x.state==='held'&&x.expires>now)
 const list=trips.filter(t=>t.from===from&&t.to===to)
 const selected=route(current),taken=(id:string)=>data.occupied.filter((x:any)=>x.trip===id)
 const mine=data.mine.filter((x:any)=>x.state!=='held')
 const another=(id:string)=>{C(id);S(0);M('')}
 async function call(action='view',params:any={},token=key){
  const mutating=!['view','admin'].includes(action)
  if(lock.current||!day)return
  if(mutating){lock.current=true;P(true);M('')}
  const seq=++version.current
  try{
   const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Account':token},body:JSON.stringify({action,day,...params}),signal:AbortSignal.timeout(15000)})
   const result:any=await res.json()
   if(seq!==version.current)return
   if(!res.ok){
    if(res.status===401&&action==='view')logout()
    M(result.error);return
   }
   O(false)
   if(action==='admin'){B(result.stats);return}
   A(result);skew.current=result.now-Date.now();N(result.now)
   if(action==='register'||action==='login'){
    sessionStorage.setItem('ss3',token);K(token);H(action==='register'?'key':'')
   }
   if(action==='pay'){V('tickets');M('Booking confirmed. Your demo ticket is ready.')}
   if(action==='refund')M('Simulated refund completed. The seat is available again.')
   if(action==='release')M('Seat released.')
   if(['hold','release','pay','refund'].includes(action))S(0)
  }catch{if(seq===version.current)O(true)}
  finally{if(mutating){lock.current=false;P(false)}}
 }
 function logout(){
  version.current++;sessionStorage.removeItem('ss3');K('');A({mine:[],occupied:[]});B([]);V('trips');H('');S(0);M('')
 }
 useEffect(()=>{K(sessionStorage.getItem('ss3')||'');D(dateAt(1));N(Date.now());R(true)
  const timer=setInterval(()=>N(Date.now()+skew.current),500);return()=>clearInterval(timer)},[])
 useEffect(()=>{
  if(!day)return
  const refresh=()=>{if(document.visibilityState!=='hidden')call(view==='admin'?'admin':'view')}
  refresh();const timer=setInterval(refresh,4000);return()=>clearInterval(timer)
 },[day,key,view])
 function change(a:string,b:string){F(a);T(b);another(trips.find(x=>x.from===a&&x.to===b)!.id)}
 function ticket(t:any){
  const url=URL.createObjectURL(new Blob([ticketPDF(route(t.trip),t,user)],{type:'application/pdf'}))
  const link=document.createElement('a');link.href=url;link.download='SeatSprint-'+t.ref.slice(0,8)+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
 }
 const total=(state:string,rupees=false)=>stats.filter(x=>x.state===state).reduce((n,x)=>n+x.total*(rupees?route(x.trip).fare:1),0)
 const nav=(id:string)=>{if(lock.current)return;if(!user&&id!=='trips'){H('login');return}V(id);M('')}
 const time=hold?Math.ceil((hold.expires-now)/1000):0
 const open=chosen&&!taken(current).some((x:any)=>x.seat===chosen)
 return <>
 <header><nav><button className="logo" onClick={()=>nav('trips')}><i><BusFront size={23}/></i>SeatSprint</button>
 <div className="tabs"><button className={view==='trips'?'on':''} onClick={()=>nav('trips')}>Book a trip</button>
 <button className={view==='tickets'?'on':''} onClick={()=>nav('tickets')}><Ticket size={17}/>My tickets</button>
 {user?.admin===1&&<button className={view==='admin'?'on':''} onClick={()=>nav('admin')}><ChartNoAxesColumn size={17}/>Admin</button>}
 <a href="/lab.html" target="_blank" rel="noreferrer">Race lab <ArrowUpRight size={15}/></a></div>
 <button className="account" disabled={busy} onClick={()=>H(user?'key':'login')}><UserRound size={17}/>{user?user.name.split(' ')[0]:'Sign in'}</button></nav></header>
 <main>
 {offline&&<p className="notice">Unable to reach SeatSprint. Retrying automatically…</p>}
 {msg&&!auth&&<p className="notice" role="status">{msg}<button onClick={()=>M('')}><X size={16}/></button></p>}
 {hold&&<div className="hold"><Clock/>{route(hold.trip).from} → {route(hold.trip).to} · {pretty(hold.day)} · {seat(hold.seat)} <strong>{Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</strong>
 <button disabled={busy} onClick={()=>call('release',{ref:hold.ref})}>Release</button>
 <button className="lime" disabled={busy} onClick={()=>call('pay',{ref:hold.ref})}>Simulate payment · ₹{route(hold.trip).fare}</button></div>}
 {view==='trips'&&<>
 <div className="hero"><div className="eyebrow"><span/> NORTH INDIA &nbsp; / &nbsp; DEMO ROUTES</div><h1>Where to next?</h1><p>Pick your bus, choose a seat and get a demo ticket.</p></div>
 <section className="search">
 <label><MapPin/> <span>From<select disabled={busy} value={from} onChange={e=>change(e.target.value,e.target.value==='Delhi'?(from==='Delhi'?to:from):'Delhi')}>{cities.map(x=><option key={x}>{x}</option>)}</select></span></label>
 <button disabled={busy} className="swap" aria-label="Reverse direction" onClick={()=>change(to,from)}><ArrowLeftRight size={16}/></button>
 <label><MapPin/><span>To<select disabled={busy} value={to} onChange={e=>change(from,e.target.value)}>{cities.filter(x=>trips.some(t=>t.from===from&&t.to===x)).map(x=><option key={x}>{x}</option>)}</select></span></label>
 <label><CalendarDays/><span>Travel date<select disabled={busy} value={day} onChange={e=>{D(e.target.value);S(0);A({...data,occupied:[]})}}>{ready&&Array.from({length:31},(_,i)=><option key={i} value={dateAt(i,now)}>{i===0?'Today · ':i===1?'Tomorrow · ':''}{pretty(dateAt(i,now))}</option>)}</select></span></label>
 <button className="primary" onClick={()=>document.getElementById('buses')?.scrollIntoView({behavior:'smooth'})}>View buses <ArrowRight size={18}/></button>
 </section>
 <div className="columns" id="buses">
 <div><div className="between"><h2>{from} → {to}</h2><small>{list.length} {list.length===1?'service':'services'}</small></div>
 {list.map(r=>{
 const past=ready&&departure(r,day)<=now
 return <button key={r.id} disabled={past||busy} className={'card bus '+(current===r.id?'active':'')} onClick={()=>another(r.id)}>
 <div className="between"><b><BusFront size={19}/>{r.name}</b><strong>₹{r.fare}</strong></div>
 <div className="schedule"><div>{r.start}<small>{r.from}</small></div><span><Clock size={13}/> {Math.floor((Date.parse('2000-01-01T'+r.end+'Z')-Date.parse('2000-01-01T'+r.start+'Z'))/3600000)}h {(Number(r.end.slice(3))-Number(r.start.slice(3))+60)%60}m</span><div>{r.end}<small>{r.to}</small></div></div>
 <div className="between base"><small>{r.id} &nbsp; · &nbsp; AC seater</small><b>{past?'Departed':(24-taken(r.id).length)+' seats left'} <ChevronRight size={15}/></b></div></button>})}
 <a className="lab" href="/lab.html" target="_blank" rel="noreferrer"><Route/><div><b>What if two riders pick the same seat?</b><small>Replay a 60-rider concurrency experiment</small></div><ArrowUpRight/></a>
 </div>
 <section className="card map"><div className="between"><h2>Choose a seat</h2><small>{selected.id}</small></div>
 <div className="legend"><span>Free</span><span>Selected</span><span>Held</span><span>Booked</span></div>
 <div className="coach"><small>Front of bus</small>
 <div className="seats">{Array.from({length:24},(_,i)=>{
 const n=i+1, status=taken(current).find((x:any)=>x.seat===n)?.state
 return <button key={n} disabled={!!status||!!hold||busy||departure(selected,day)<=now} aria-label={seat(n)+' '+(status||'available')} aria-pressed={chosen===n&&!status} className={status||(chosen===n?'picked':'')} onClick={()=>{S(n);M('')}}>{seat(n)}</button>
 })}</div></div>
 <button className="primary full" disabled={!open||!!hold||busy||offline||departure(selected,day)<=now} onClick={()=>user?call('hold',{ref:random(),seat:chosen,trip:current}):H('register')}><Armchair size={18}/>{hold?'Hold in progress':open?(user?'Hold ':'Sign in to hold ')+seat(chosen)+' · ₹'+selected.fare:'Select an available seat'}</button>
 <small>Held for up to 90 seconds. No real payments.</small></section></div></>}
 {view==='tickets'&&<><h1>My tickets</h1>{!mine.length&&<section className="card"><h2>No bookings yet</h2><p>Confirmed and refunded tickets will appear here.</p><button className="primary" onClick={()=>nav('trips')}>Find a bus</button></section>}
 {mine.map((t:any)=>{const r=route(t.trip);return <section key={t.ref} className="card ticket"><div className="between"><h2>{r.from} → {r.to} · {seat(t.seat)}</h2><b>{t.state==='paid'?'Confirmed':'Refunded'}</b></div>
 <p>{pretty(t.day)} · {r.start} IST · {r.name} · ₹{r.fare}</p><small>{user.name} · {t.ref.slice(0,8)}</small>
 {t.state==='paid'&&<div className="actions"><button className="primary" onClick={()=>ticket(t)}><Download size={16}/>PDF ticket</button>
 {departure(r,t.day)>now&&<button disabled={busy} onClick={()=>{if(confirm('Cancel this ticket and simulate a refund?'))call('refund',{ref:t.ref})}}>Cancel & refund</button>}</div>}</section>})}</>}
 {view==='admin'&&user?.admin===1&&<><h1>Operations</h1><p>All departures · Simulated transactions · Refreshes every 4 seconds</p>
 <div className="metrics">{[['Active holds',total('held')],['Confirmed',total('paid')],['Refunds',total('refunded')],['Net fares','₹'+total('paid',true)]].map(([l,v])=><section className="card" key={l}><small>{l}</small><h2>{v}</h2></section>)}</div>
 <section className="card table"><h2>Bookings by departure</h2>{!stats.length?<p>No active holds or bookings.</p>:<table><thead><tr>{['Date','Service','Route','Status','Seats'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{stats.map((x,i)=><tr key={i}><td>{x.day}</td><td>{x.trip}</td><td>{route(x.trip).from} → {route(x.trip).to}</td><td>{x.state}</td><td>{x.total}</td></tr>)}</tbody></table>}</section></>}
 <footer>SeatSprint 3.0 &nbsp; · &nbsp; Ghanender Singh &nbsp; · &nbsp; Simulated journeys, times in IST</footer>
 </main>
 {auth&&<div className="back"><section role="dialog" aria-modal="true" className="card modal"><div className="between"><h2>{auth==='key'?'Your account':auth==='login'?'Welcome back':'Create an account'}</h2><button aria-label="Close" disabled={busy} onClick={()=>{H('');M('')}}><X/></button></div>
 {auth==='key'?<><p>{user?.name} · {user?.admin?'Administrator':'Passenger'}</p><p>Save your private sign-in key before closing this tab. Anyone with the key can open your account. There is no email recovery.</p>
 <details><summary>Reveal sign-in key</summary><code>{key}</code></details>
 <button className="primary full" onClick={async()=>{try{await navigator.clipboard.writeText(key);M('Key copied. Keep it private.')}catch{M('Reveal and copy the key manually.')}}}><Copy size={16}/>Copy sign-in key</button>
 <button onClick={logout}>Sign out</button></>:<form onSubmit={e=>{e.preventDefault();const val=String(new FormData(e.currentTarget).get('value')).trim();if(auth==='register')call('register',{name:val},random());else call('login',{},val)}}>
 <p>{auth==='login'?'Use the private key you saved when you registered.':'Enter a ticket name. We’ll generate a private key for future sign-ins.'}</p>
 <input key={auth} required name="value" type={auth==='login'?'password':'text'} placeholder={auth==='login'?'Private sign-in key':'Name on ticket'} maxLength={40} autoComplete="off"/>
 <button className="primary full" disabled={busy}>{auth==='login'?'Sign in':'Create account'}</button>
 <button type="button" disabled={busy} onClick={()=>{M('');H(auth==='login'?'register':'login')}}>{auth==='login'?'New here? Create account':'Already registered? Sign in'}</button></form>}
 {msg&&<p role="status">{msg}</p>}</section></div>}
 </>
}
