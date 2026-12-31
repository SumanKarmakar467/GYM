import {useState} from "react";
import {Link} from "react-router-dom";
import {Dumbbell, ChevronRight, ChevronLeft, CalendarDays, ChartColumn, Users, UserPlus, Wallet, ClipboardList, ArrowUpRight, UserRound, Clock, Footprints} from "lucide-react";
import {Chart, money, day} from "../WorkspaceUI";
import {useForge} from "../crimson/Forge";
import {exercises} from "../crimson/catalog";

const shift=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const fmt=date=>new Date(date).toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"});
const clean=s=>s?.replaceAll("_"," ");
export function trainingDays(d){
  if(d.schedule) return d.schedule.map(s=>({...s,title:d.customers.find(c=>c._id===s.userId)?.name,detail:d.plans.find(p=>p._id===s.plan)?.planName,to:"/trainer/customers/"+s.userId}));
  const plan=d.plans[0];
  if(!plan) return [];
  const start=plan.effectiveFrom||plan.generatedAt?.slice(0,10);
  if(!start) return [];
  const latest=new Map();
  for(const l of d.logs) if(l.workoutPlanId===plan._id&&!latest.has(l.exerciseId))latest.set(l.exerciseId,l.completed);
  return plan.weeks.flatMap((w,i)=>w.days.map((x,j)=>{
    const date=shift(start,i*7+j);
    return {date,title:x.focus,total:x.exercises.length,detail:plan.planName,
      done:x.exercises.filter((_,k)=>latest.get("w"+(i+1)+"-d"+(j+1)+"-e"+(k+1))).length,
      moves:x.exercises,to:"/customer/workouts?date="+date};
  })).filter(s=>s.total);
}
function Group({title,to,children}){
  return <section className="m-group"><div className="m-section"><h2>{title}</h2>{to&&<Link to={to}>View all <ChevronRight size={16}/></Link>}</div>{children}</section>;
}
function Stats({items}){
  return <div className="m-stats">{items.map(([label,value,Icon])=><div key={label}><Icon size={19}/><strong>{value??"—"}</strong><small>{label}</small></div>)}</div>;
}
function Actions({items}){
  return <div className="m-actions">{items.map(([name,to,Icon])=><Link key={name} to={to}><span><Icon size={21}/></span>{name}</Link>)}</div>;
}
function Sessions({rows}){
  return <div className="m-list">{rows.length?rows.map((s,i)=><Link key={i} to={s.to}><b>{fmt(s.date)}</b><div><strong>{s.title||"Training"}</strong><small>{s.detail} · {s.done}/{s.total} exercises</small></div><ChevronRight size={17}/></Link>):<p>No sessions scheduled.</p>}</div>;
}
export function Calendar({data:d}){
  const [date,pick]=useState(d.today);
  const start=shift(date,-((new Date(date).getUTCDay()+6)%7));
  const rows=trainingDays(d);
  return <div className="m-stack"><div className="m-panel">
    <div className="m-section"><button aria-label="Previous week" onClick={()=>pick(shift(date,-7))}><ChevronLeft/></button>
      <input type="month" aria-label="Month" value={date.slice(0,7)} onChange={e=>{if(e.target.value)pick(e.target.value+"-01")}}/>
      <button aria-label="Next week" onClick={()=>pick(shift(date,7))}><ChevronRight/></button></div>
    <div className="m-dates">{Array.from({length:7},(_,i)=>{
      const v=shift(start,i);return <button key={v} aria-label={v} aria-pressed={date===v} onClick={()=>pick(v)}><small>{"MTWTFSS"[i]}</small>{Number(v.slice(-2))}<i className={rows.some(s=>s.date===v)?"has-session":""}/></button>
    })}</div><button onClick={()=>pick(d.today)}>Today</button></div>
    <Group title={fmt(date)}><Sessions rows={rows.filter(s=>s.date===date)}/></Group>
    <Group title="Coming up"><Sessions rows={rows.filter(s=>s.date>date&&s.date>=d.today).slice(0,8)}/></Group>
  </div>;
}
function Member({d}){
  const rows=trainingDays(d), today=rows.find(s=>s.date===d.today), next=today||rows.find(s=>s.date>d.today);
  const first=shift(d.today,-((new Date(d.today).getUTCDay()+6)%7));
  const week=rows.filter(s=>s.date>=first&&s.date<shift(first,7));
  const count=week.filter(s=>s.done===s.total).length;
  const term=d.memberships.find(x=>x.status==="active")||d.memberships[0];
  const target=next?.to||"/customer/workouts";
  const muscles=[...new Set(today?.moves.flatMap(e=>exercises[e.guideId]?.muscles||[])||[])];
  return <>
    <div className="m-hero"><small>{today?"TODAY’S TRAINING":next?"UP NEXT · "+fmt(next.date):"YOUR TRAINING"}</small>
      <h2>{next?.title||"Find your next move"}</h2>
      <p>{next?next.total+(next.total===1?" exercise":" exercises")+" · "+next.done+" done":"Browse exercises and build your plan."}</p>
      <Link to={target}>{!next?"Explore workouts":next.done===next.total?"View workout":next.done?"Continue workout":"Start workout"} <ArrowUpRight size={17}/></Link>
    </div>
    <Actions items={[["Workouts","/customer/workouts",Dumbbell],["Schedule","/customer/schedule",CalendarDays],["Progress","/customer/progress",ChartColumn],["Trainer","/customer/trainer",UserRound]]}/>
    <Group title="Today’s workout" to="/customer/workouts"><div className="m-list">{today?<><p>{today.title} {muscles.length>0&&" · "+muscles.slice(0,3).join(", ")}</p>{today.moves.slice(0,3).map((x,i)=><Link key={i} to={target+"&move="+i}><Dumbbell size={18}/><div><strong>{x.name}</strong><small>{x.sets} sets × {x.reps}</small></div><ChevronRight size={16}/></Link>)}</>:<p>No workout scheduled today.</p>}</div></Group>
    <div className="m-panel"><div className="m-section"><h2>This week</h2><strong>{count} / {week.length} workouts</strong></div>
      <progress aria-label="Scheduled workouts completed" value={count} max={week.length||1}/><p>{week.length?"Completed training days":"No scheduled workouts this week"}</p></div>
    <Group title="Membership" to="/customer/membership"><div className="m-panel"><strong>{term?.planName||"No membership"}</strong>{term&&<p>{term.status} · Ends {term.endDate}{term.status==="active"&&" · "+Math.max(0,Math.round((Date.parse(term.endDate)-Date.parse(d.today))/86400000))+" days left"}</p>}</div></Group>
    <Group title="Upcoming sessions" to="/customer/schedule"><Sessions rows={rows.filter(s=>s.date>d.today).slice(0,3)}/></Group>
    <Menu items={[["Daily steps","steps"],["Fitness goals","goals"],["Workout history","workout-history"],["Attendance","attendance"],["Training preferences","/onboarding"]]} role="customer"/>
  </>;
}
export function Progress({data:d}){
  const [period,change]=useState(7);
  const first=shift(d.today,1-period);
  const latest=new Map();
  for(const entry of d.logs){
    const key=[entry.workoutPlanId,entry.exerciseId].join("/");
    if(!latest.has(key))latest.set(key,entry);
  }
  const logs=[...latest.values()].filter(l=>l.completed && day(l.completedAt,d.gym?.timezone)>=first && day(l.completedAt,d.gym?.timezone)<=d.today);
  const days=new Set(logs.map(l=>day(l.completedAt,d.gym?.timezone)));
  const series=d.steps.filter(s=>s.date>=first&&s.date<=d.today).map(s=>({date:s.date,value:s.steps})).reverse();
  return <div className="m-stack">
    <div className="m-section"><h2>Training activity</h2><select aria-label="Activity range" value={period} onChange={e=>change(+e.target.value)}>{[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select></div>
    <Stats items={[["Training days",days.size,CalendarDays],["Exercises done",logs.length,Dumbbell],["Sets completed",logs.reduce((n,l)=>n+(l.setsCompleted||0),0),ClipboardList],["Steps",series.length?series.reduce((n,x)=>n+x.value,0):null,Footprints]]}/>
    <Group title="Daily steps" to="/customer/steps"><div className="m-panel">{series.length?<Chart rows={series}/>:<p>Log your first walk to see your trend.</p>}</div></Group>
    <Group title="Recent training" to="/customer/workout-history"><div className="m-list">{logs.length?logs.slice(0,4).map(l=><p key={l._id}>{l.exercise?.name} / {l.setsCompleted} sets x {l.repsCompleted}{l.weightUsed!=null?" / "+l.weightUsed+" kg":""}</p>):<p>Complete an exercise to see it here.</p>}</div></Group>
  </div>
}
export function Revenue({data:d,setMonth}){
  const bill=n=>money(n,d.gym.currency);
  return <div className="m-panel"><div className="m-section"><h2>Net collections</h2><input aria-label="Collections month" type="month" value={d.month} onChange={e=>setMonth(e.target.value)}/></div>
    <strong className="m-amount">{bill(d.metrics.collections)}</strong>
    {d.monthly.length?<Chart rows={[...d.monthly].sort((a,b)=>a._id.localeCompare(b._id)).map(m=>({date:m._id,value:m.amount/100}))}/>:<p>No revenue data available.</p>}
    <p>Outstanding across all invoices · {bill(d.metrics.outstanding)}</p>
    <Link to="/owner/reports">Reports and exports <ChevronRight size={16}/></Link></div>;
}
function Business({d,setMonth}){
  const m=d.metrics;
  return <><Stats items={[["Members",d.customers.length,Users],["Active memberships",m.memberships,ClipboardList],["Active trainers",m.trainers,UserRound],["Visits today",m.visits,Footprints]]}/>
    <Revenue data={d} setMonth={setMonth}/>
    <Actions items={[["Members","/owner/customers",UserPlus],["Trainers","/owner/trainers",Users],["Plans","/owner/membership-plans",ClipboardList],["Attendance","/owner/attendance",CalendarDays]]}/>
    <Group title="Memberships" to="/owner/memberships"><div className="m-list"><p>{m.expiring} expiring in 7 days · {d.memberships.filter(x=>x.status==="expired").length} expired</p><p>{m.joinings} joined in {d.month} · {m.unassigned} unassigned</p></div></Group>
    <Group title="Recent payments" to="/owner/payments"><div className="m-list">{d.payments.length?d.payments.slice(0,5).map(p=><div key={p._id}><Wallet size={18}/><div><strong>{d.customers.find(c=>c._id===p.customerId)?.name||"Member"}</strong><small>{day(p.paidAt,d.gym.timezone)} · {p.status}</small></div><b>{money(p.amountPaise,d.gym.currency)}</b></div>):<p>No payments recorded.</p>}</div></Group></>;
}
function Coach({d}){
  const today=trainingDays(d).filter(s=>s.date===d.today);
  return <><Stats items={[["Assigned clients",d.customers.length,Users],["Sessions today",today.length,CalendarDays],["Active plans",d.plans.filter(p=>p.status==="active").length,ClipboardList],["Completed today",today.filter(s=>s.done===s.total).length,Clock]]}/>
    <Group title="Today’s sessions" to="/trainer/schedule"><Sessions rows={today}/></Group>
    <Group title="My clients" to="/trainer/customers"><div className="m-list">{d.customers.length?d.customers.slice(0,4).map(c=><Link key={c._id} to={"/trainer/customers/"+c._id}><b>{c.name[0]}</b><div><strong>{c.name}</strong><small>{c.shareFitness?(clean(c.objective)||"Goal unset")+" · "+(d.recent.includes(c._id)?"Recent activity":"Review"):"Private progress"}</small></div><ChevronRight size={18}/></Link>):<p>No clients assigned.</p>}</div></Group>
    <Link className="btn primary" to="/trainer/workouts/create">Create workout plan <ArrowUpRight size={17}/></Link>
    <Menu role="trainer" items={[["Client progress","progress"],["Workout plans","workouts"]]}/></>;
}
export function Menu({role,items}){
  return <div className="m-list">{items.map(([name,path])=><Link key={path} to={path.startsWith("/")?path:"/"+role+"/"+path}><strong>{name}</strong><ChevronRight size={18}/></Link>)}</div>;
}
export function Settings({role,logout}){
  return <div className="m-stack">{role==="owner"&&<>
    <Group title="Gym management"><Menu role={role} items={[["Membership plans","membership-plans"],["Memberships","memberships"],["Assign trainers","trainer-assignments"],["Attendance","attendance"],["Gym settings","settings"]]}/></Group>
    <Group title="Finance"><Menu role={role} items={[["Transactions","payments"],["Pending fees","due-fees"],["Reports","reports"]]}/></Group></>}
    <Group title="Account"><Menu role={role} items={[...(role==="customer"?[["Membership","membership"],["My trainer","trainer"],["Goals","goals"],["Workout history","workout-history"],["Payment history","payments"]]:role==="trainer"?[["My clients","customers"],["Session schedule","schedule"]]:[["Profile","profile"]]),["Notifications","notifications"],["Reset password","/forgot-password"]]}/></Group>
    <button className="btn secondary" onClick={logout}>Sign out</button></div>;
}
export default function Overview({data:d,user,setMonth}){
  const {open}=useForge();
  return <div className="m-stack"><div className="m-welcome"><span>{user.name[0]}</span><div><small>{d.gym?.name||"GymForge"} · {user.role==="customer"?"Member":user.role}</small><h1>{user.role==="owner"?"Gym overview":"Hi, "+user.name.split(" ")[0]}</h1></div></div>
    {user.role==="customer"?<Member d={d}/>:user.role==="trainer"?<Coach d={d}/>:<Business d={d} setMonth={setMonth}/>}
    <button className="btn secondary" onClick={()=>open()}>Open Forge Assistant</button></div>;
}
