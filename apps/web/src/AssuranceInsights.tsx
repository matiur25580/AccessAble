import {useCallback,useEffect,useState} from "react";
type Item={projectId:string;name:string;standard:string;status:string;findings:{open:number;critical:number;high:number;medium:number;low:number};audits:{completedRuns:number;passed:number;failed:number;notApplicable:number};posture:{score:number|null;band:string;passRate:number|null;findingPenalty:number;assessedChecks:number}};
type Data={methodology:string;scope:{projectsAnalyzed:number;capped:boolean;assessedProjects:number};summary:{openFindings:number;criticalFindings:number;completedAuditRuns:number;averagePosture:number|null};items:Item[]};
const API=import.meta.env.VITE_API_URL||"http://localhost:4000/api";
export default function AssuranceInsights({token}:{token:string}){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState("");
 const load=useCallback(async()=>{try{const r=await fetch(API+"/assurance/overview",{headers:{Authorization:`Bearer ${token}`}});if(!r.ok)throw new Error("Unable to load assurance overview");setData(await r.json());setError("");}catch(e){setError(e instanceof Error?e.message:"Unable to load assurance overview");}},[token]);
 useEffect(()=>{void load();},[load]);
 return <section className="panel" id="assurance-insights"><div className="section-head"><div><small>PORTFOLIO-LEVEL GOVERNANCE</small><h2>Accessibility posture</h2></div><span className="status">{data?.scope.assessedProjects??"—"} assessed</span></div>
 {error&&<p className="notice">{error}</p>}
 {data&&<><div className="metrics">{[["Open barriers",data.summary.openFindings],["Critical barriers",data.summary.criticalFindings],["Completed audits",data.summary.completedAuditRuns],["Average posture",data.summary.averagePosture===null?"N/A":`${data.summary.averagePosture}/100`]].map(([label,value])=><article key={String(label)}><small>{label}</small><strong>{value}</strong></article>)}</div>
 <p className="muted">{data.methodology} {data.scope.capped?"Analysis is capped at 200 projects.":""}</p>
 <div className="table-wrap"><table><thead><tr><th>Project</th><th>Posture</th><th>Manual checks</th><th>Open findings</th><th>Penalty</th></tr></thead><tbody>{data.items.map(item=><tr key={item.projectId}><td><b>{item.name}</b><small>{item.standard} · {item.status}</small></td><td><span className="status">{item.posture.score===null?"Unassessed":`${item.posture.score}/100 · ${item.posture.band}`}</span></td><td>{item.audits.passed} pass / {item.audits.failed} fail / {item.audits.notApplicable} N/A</td><td>{item.findings.open} <small>Critical {item.findings.critical} · High {item.findings.high}</small></td><td>{item.posture.score===null?"—":item.posture.findingPenalty}</td></tr>)}</tbody></table></div>
 </>}
 <p className="muted">Scores are operational prioritization signals from recorded manual assessments and unresolved findings, not WCAG conformance certification or a legal opinion.</p>
 </section>;
}
