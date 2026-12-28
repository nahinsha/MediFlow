import React,{useEffect,useState,useCallback} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
const API=import.meta.env.VITE_API||'http://localhost:8000/api'
async function api(path,body){
  const t=sessionStorage.getItem('t')
  const r=await fetch(API+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(t&&{Authorization:'Token '+t})},body:body&&JSON.stringify(body)})
  const d=await r.json().catch(()=>null)
  if(!r.ok){const e=new Error(d?.detail||Object.values(d||{}).flat().join(' ')||'Request failed');e.data=d;e.status=r.status;throw e}
  return d
}
const vals=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.target))}
const In=p=><input name={p.n} type={p.type||'text'} placeholder={p.ph} required={!p.opt}/>
function Login({done}){
  const [reg,setReg]=useState(false),[msg,setMsg]=useState('')
  const submit=async e=>{const v=vals(e);try{
    if(reg)await api('/register/',v)
    const d=await api('/login/',{username:v.email.toLowerCase(),password:v.password});sessionStorage.setItem('t',d.token);done()
  }catch(x){setMsg(x.message)}}
  return <main><h1>MediFlow</h1><form onSubmit={submit}>{reg&&<><In n="name" ph="Full name"/><In n="phone" ph="Phone"/></>}<In n="email" type="email" ph="Email"/><In n="password" type="password" ph="Password"/><button>{reg?'Create account':'Log in'}</button></form>
    <button onClick={()=>setReg(!reg)}>{reg?'I have an account':'New patient'}</button><p role="alert">{msg}</p></main>
}
function App(){
  const [me,setMe]=useState(null),[ready,setReady]=useState(false),[list,setList]=useState([]),[notes,setNotes]=useState([]),[docs,setDocs]=useState([])
  const [db,setDb]=useState(''),[date,setDate]=useState(new Date().toLocaleDateString('en-CA')),[slots,setSlots]=useState([]),[slot,setSlot]=useState('')
  const [found,setFound]=useState([]),[pid,setPid]=useState(''),[msg,setMsg]=useState('')
  const out=()=>{sessionStorage.clear();setMe(null)}
  const start=()=>api('/me/').then(setMe).catch(out).finally(()=>setReady(true))
  useEffect(()=>{start()},[])
  const load=useCallback(async()=>{if(!me)return;try{
    setList(await api('/appointments/'))
    if(me.role==='PATIENT')setNotes(await api('/notifications/'))
    if(db)setSlots(await api(`/doctors/${db}/slots/?date=${date}`))
  }catch(x){setMsg(x.message)}},[me,db,date])
  useEffect(()=>{load();const i=setInterval(load,7000);return()=>clearInterval(i)},[load])
  useEffect(()=>{if(me)api('/doctors/').then(setDocs)},[me])
  if(!ready)return <main>Loading…</main>
  if(!me)return <Login done={start}/>
  const role=me.role,staff=role==='RECEPTIONIST'||role==='ADMIN'
  const run=async(path,body={},ok='Saved')=>{setMsg('');try{await api(path,body);setMsg(ok)}catch(x){setMsg(x.message)}load()}
  const book=()=>{run('/appointments/',{doctor_branch:db,date,start:slot,patient:pid},'Appointment booked');setSlot('')}
  const search=async e=>{const {q}=vals(e);setFound(await api('/patients/?q='+encodeURIComponent(q)))}
  const addPatient=async e=>{const v=vals(e);if(!v.date_of_birth)delete v.date_of_birth
    try{let p
      try{p=await api('/patients/',v)}catch(x){if(x.status!==409||!confirm('Possible duplicate: '+x.data.matches.map(m=>m.full_name+' '+m.phone).join(', ')+'. Create anyway?'))throw x;p=await api('/patients/',{...v,confirm:true})}
      setFound([p]);setPid(String(p.id));setMsg('Patient registered')
    }catch(x){setMsg(x.message)}}
  const btn=(label,path,body)=><button key={label} onClick={()=>run(path,body)}>{label}</button>
  const actions=a=>{const q=a.queue,s=q?.status,o=[]
    const move=(l,x)=>o.push(btn(l,`/queue/${q.id}/${x}/`))
    if(staff&&a.status==='BOOKED')o.push(btn('Check in',`/appointments/${a.id}/check_in/`))
    if(staff&&['WAITING','RECALLED'].includes(s))move('Call','call')
    if(staff&&['WAITING','CALLED','RECALLED'].includes(s))move('Skip','skip')
    if(staff&&s==='SKIPPED')move('Recall','recall')
    if(staff&&['WAITING','CALLED','SKIPPED','RECALLED'].includes(s))move('No-show','no_show')
    if(role==='DOCTOR'&&s==='CALLED')move('Start','start')
    if(role==='DOCTOR'&&s==='IN_CONSULTATION')move('Complete','complete')
    if(role!=='DOCTOR'&&['BOOKED','CHECKED_IN','NEEDS_RESCHEDULE'].includes(a.status))o.push(btn('Cancel',`/appointments/${a.id}/cancel/`))
    if(role!=='DOCTOR'&&slot&&['BOOKED','NEEDS_RESCHEDULE'].includes(a.status))o.push(btn(`Move to ${date} ${slot}`,`/appointments/${a.id}/reschedule/`,{date,start:slot}))
    return o}
  return <main><header><h2>MediFlow</h2><span>{me.name} ({role.toLowerCase()}) <button onClick={out}>Log out</button></span></header><p role="status">{msg}</p>
    {notes.filter(n=>!n.is_read).map(n=><div className="row" key={n.id}>{n.message} {btn('Mark read',`/notifications/${n.id}/read/`)}</div>)}
    {staff&&<section><h3>Patient</h3><form onSubmit={search}><In n="q" ph="Search by phone"/><button>Search</button></form>
      <select value={pid} onChange={e=>setPid(e.target.value)}><option value="">Select patient</option>{found.map(p=><option key={p.id} value={p.id}>{p.full_name} {p.phone}</option>)}</select>
      <form onSubmit={addPatient}><In n="full_name" ph="Full name"/><In n="phone" ph="Phone"/><In n="date_of_birth" type="date" opt/><button>Register patient</button></form></section>}
    {role!=='DOCTOR'&&<section><h3>Book an appointment</h3><select value={db} onChange={e=>{setDb(e.target.value);setSlot('')}}><option value="">Select doctor and branch</option>{docs.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select>
      <input type="date" value={date} onChange={e=>{setDate(e.target.value);setSlot('')}}/>
      <div>{db&&!slots.length&&'No free slots on this date.'}{slots.map(s=><button key={s} className={s===slot?'on':''} onClick={()=>setSlot(s)}>{s}</button>)}</div>
      {slot&&<button onClick={book}>Book {slot}</button>}</section>}
    {role==='ADMIN'&&<section><h3>Doctor unavailable</h3><form onSubmit={e=>{const v=vals(e);run('/schedules/exception/',{...v,exception_type:'UNAVAILABLE'},'Schedule updated')}}>
      <select name="doctor_branch" required>{docs.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select><In n="exception_date" type="date"/><In n="reason" ph="Reason" opt/><button>Mark unavailable</button></form></section>}
    <h3>Appointments</h3>{!list.length&&<p>No appointments yet.</p>}
    {list.map(a=><div className="row" key={a.id}>{a.queue&&<span className="serial">#{a.queue.serial}</span>}<b>{a.date} {a.start}</b> {a.patient}, {a.doctor}, {a.branch}
      <div>{a.status}{a.queue&&`, queue: ${a.queue.status}`}{['WAITING','RECALLED'].includes(a.queue?.status)&&`, ${a.queue.ahead} ahead, about ${a.queue.eta} min`}</div>{actions(a)}</div>)}
  </main>
}
createRoot(document.getElementById('root')).render(<App/>)
