import { useCallback, useEffect, useState, type FormEvent } from "react";
type Project={_id:string;name:string;standard:string};
type Finding={_id:string;title:string;wcagCriterion:string};
type Check={criterion:string;principle:string;title:string;result:string;notes:string;findingId?:string|null};
type Run={_id:string;title:string;projectId:string;status:string;checks:Check[];completedAt?:string};
const API=import.meta.env.VITE_API_URL||"http://localhost:4000/api";
const TEMPLATE=[
 ["1.1.1","perceivable","Non-text content has an appropriate text alternative"],
 ["1.3.1","perceivable","Information and relationships are programmatically determinable"],
 ["1.4.3","perceivable","Text contrast meets the selected WCAG threshold"],
 ["1.4.11","perceivable","Non-text contrast is sufficient for controls and graphics"],
 ["2.1.1","operable","All functionality is operable using a keyboard"],
 ["2.4.7","operable","Keyboard focus is visible"],
 ["2.4.11","operable","Focused components are not obscured"],
 ["3.3.2","understandable","Labels or instructions are provided for user input"],
 ["3.3.7","understandable","Redundant entry is minimized"],
 ["4.1.2","robust","Name, role and value are programmatically exposed"]
] as const;
export default function AuditRuns({token,projects,findings}:{token:string;projects:Project[];findings:Finding[]}){
 const [runs,setRuns]=useState<Run[]>([]),[projectId,setProjectId]=useState(""),[title,setTitle]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const api=useCallback(async(path:string,init:RequestInit={})=>{const r=await fetch(API+path,{...init,headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`,...init.headers}});if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.error?.message||"Request failed");}return r.status===204?null:r.json();},[token]);
 const load=useCallback(async()=>{try{const d=await api("/audit-runs?limit=50");setRuns(d.items);setError("");}catch(e){setError(e instanceof Error?e.message:"Unable to load audit runs");}},[api]);
 useEffect(()=>{void load();},[load]);
 async function create(e:FormEvent){e.preventDefault();setBusy(true);try{await api("/audit-runs",{method:"POST",body:JSON.stringify({projectId,title,checks:TEMPLATE.map(([criterion,principle,name])=>({criterion,principle,title:name}))})});setTitle("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to create audit");}finally{setBusy(false);}}
 async function update(run:Run,check:Check,result:string,findingId:string|null){try{await api(`/audit-runs/${run._id}/checks/${check.criterion}`,{method:"PATCH",body:JSON.stringify({result,notes:check.notes||"",findingId})});await load();}catch(e){setError(e instanceof Error?e.message:"Unable to update check");}}
 async function complete(run:Run){try{await api(`/audit-runs/${run._id}/complete`,{method:"POST",body:"{}"});await load();}catch(e){setError(e instanceof Error?e.message:"Unable to complete audit");}}
 return <section className="panel" id="audit-runs"><div className="section-head"><div><small>REPEATABLE HUMAN-LED ASSESSMENTS</small><h2>Structured audit runs</h2></div><span className="status">{runs.length} runs</span></div>
 <form className="form-card" onSubmit={create}><h3>Start a checklist assessment</h3><div className="form-grid"><label>Audit project<select required value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Choose project</option>{projects.map(p=><option key={p._id} value={p._id}>{p.name} · {p.standard}</option>)}</select></label><label>Assessment title<input required minLength={3} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Release 2026.12 accessibility review"/></label></div><p className="muted">Creates a 10-criterion starter checklist. Assessors must verify each criterion manually.</p><button disabled={busy||!projects.length}>{busy?"Creating…":"Create audit run"}</button></form>
 {error&&<p className="notice">{error}</p>}
 <div className="project-grid">{runs.map(run=><article key={run._id}><small>{projects.find(p=>p._id===run.projectId)?.name||"Audit project"} · {run.status}</small><h3>{run.title}</h3><p>{run.checks.filter(c=>c.result!=="not_tested").length}/{run.checks.length} assessed · {run.checks.filter(c=>c.result==="fail").length} failed</p>
 {run.status!=="completed"&&run.checks.map(check=><div className="audit-check" key={check.criterion}><b>{check.criterion}</b><span>{check.title}</span><select aria-label={`Result for ${check.criterion}`} value={check.result} onChange={e=>void update(run,check,e.target.value,check.findingId||null)}><option value="not_tested">Not tested</option><option value="pass">Pass</option><option value="fail">Fail</option><option value="not_applicable">Not applicable</option></select>{check.result==="fail"&&<select aria-label={`Finding linked to ${check.criterion}`} value={check.findingId||""} onChange={e=>void update(run,check,check.result,e.target.value||null)}><option value="">Link finding…</option>{findings.filter(f=>f.wcagCriterion===check.criterion).map(f=><option key={f._id} value={f._id}>{f.title}</option>)}</select>}</div>)}
 {run.status!=="completed"&&<button className="secondary" onClick={()=>void complete(run)} disabled={run.checks.some(c=>c.result==="not_tested"||(c.result==="fail"&&!c.findingId))}>Complete assessment</button>}
 {run.status==="completed"&&<span className="status">Completed {run.completedAt?new Date(run.completedAt).toLocaleDateString():""}</span>}
 </article>)}</div>
 </section>;
}
