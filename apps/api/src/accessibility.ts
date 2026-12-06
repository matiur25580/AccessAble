import "express-async-errors";
import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type Request, type Response, type NextFunction } from "express";
import mongoose, { Schema } from "mongoose";
import { z } from "zod";
import { env } from "./config/env.js";

const scrypt=promisify(scryptCallback);
const roles=["owner","admin","auditor","engineer","viewer"] as const;
type Role=typeof roles[number];
type Principal={userId:string;organizationId:string;role:Role};
type AuthRequest=Request & {principal?:Principal};
const model=(name:string,schema:mongoose.Schema)=>mongoose.models[name]??mongoose.model<any>(name,schema);
const User=model("AccessUser",new Schema({name:{type:String,required:true,trim:true,maxlength:100},email:{type:String,required:true,lowercase:true,unique:true,index:true},passwordHash:{type:String,required:true}},{timestamps:true}));
const Organization=model("AccessOrganization",new Schema({name:{type:String,required:true,trim:true,maxlength:120}},{timestamps:true}));
const Membership=model("AccessMembership",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},userId:{type:Schema.Types.ObjectId,required:true,index:true},role:{type:String,enum:roles,required:true},status:{type:String,enum:["active","suspended"],default:"active"}},{timestamps:true}).index({organizationId:1,userId:1},{unique:true}));
const Session=model("AccessSession",new Schema({userId:{type:Schema.Types.ObjectId,required:true,index:true},organizationId:{type:Schema.Types.ObjectId,required:true,index:true},tokenHash:{type:String,required:true,unique:true},expiresAt:{type:Date,required:true,index:{expires:0}},revokedAt:Date},{timestamps:true}));
const Project=model("AccessProject",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},name:{type:String,required:true,trim:true,maxlength:160},description:{type:String,maxlength:2000,default:""},productUrl:{type:String,required:true,maxlength:2048},environment:{type:String,enum:["production","staging","development"],default:"production"},standard:{type:String,enum:["WCAG-2.1-AA","WCAG-2.2-AA","WCAG-2.1-AAA","WCAG-2.2-AAA"],default:"WCAG-2.2-AA"},status:{type:String,enum:["active","paused","completed"],default:"active"},createdBy:{type:Schema.Types.ObjectId,required:true}},{timestamps:true}).index({organizationId:1,status:1}));
const Finding=model("AccessFinding",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},projectId:{type:Schema.Types.ObjectId,required:true,index:true},title:{type:String,required:true,trim:true,maxlength:180},wcagCriterion:{type:String,required:true,match:/^\d\.\d\.\d$/},principle:{type:String,enum:["perceivable","operable","understandable","robust"],required:true},severity:{type:String,enum:["critical","high","medium","low"],required:true},status:{type:String,enum:["open","triaged","in_progress","ready_for_retest","verified","reopened","accepted_risk"],default:"open"},pageUrl:{type:String,required:true,maxlength:2048},description:{type:String,required:true,maxlength:3000},reproductionSteps:{type:String,maxlength:3000,default:""},impact:{type:String,maxlength:1500,default:""},assigneeId:{type:Schema.Types.ObjectId,default:null},createdBy:{type:Schema.Types.ObjectId,required:true},verifiedAt:Date},{timestamps:true}).index({organizationId:1,projectId:1,status:1,severity:1}));
const Evidence=model("AccessEvidence",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},findingId:{type:Schema.Types.ObjectId,required:true,index:true},fileName:{type:String,required:true,maxlength:180},mediaType:{type:String,required:true,maxlength:120},referenceUrl:{type:String,required:true,maxlength:2048},sha256:{type:String,match:/^[a-f0-9]{64}$/i},note:{type:String,maxlength:1000,default:""},createdBy:{type:Schema.Types.ObjectId,required:true}},{timestamps:true}));
const Retest=model("AccessRetest",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},findingId:{type:Schema.Types.ObjectId,required:true,index:true},outcome:{type:String,enum:["pass","fail"],required:true},notes:{type:String,maxlength:2000,default:""},testedBy:{type:Schema.Types.ObjectId,required:true},testedAt:{type:Date,default:Date.now}},{timestamps:true}));
const Audit=model("AccessAuditEvent",new Schema({organizationId:{type:Schema.Types.ObjectId,required:true,index:true},actorId:{type:Schema.Types.ObjectId,required:true},action:{type:String,required:true},entityType:{type:String,required:true},entityId:{type:String,required:true},metadata:{type:Schema.Types.Mixed,default:{}}},{timestamps:true}));

const email=z.string().email().max(254).transform(v=>v.toLowerCase());
const registerSchema=z.object({name:z.string().trim().min(2).max(100),email,password:z.string().min(12).max(128),organizationName:z.string().trim().min(2).max(120)});
const loginSchema=z.object({email,password:z.string().min(1).max(128)});
const projectSchema=z.object({name:z.string().trim().min(2).max(160),description:z.string().max(2000).default(""),productUrl:z.string().url().max(2048),environment:z.enum(["production","staging","development"]).default("production"),standard:z.enum(["WCAG-2.1-AA","WCAG-2.2-AA","WCAG-2.1-AAA","WCAG-2.2-AAA"]).default("WCAG-2.2-AA")});
const findingSchema=z.object({projectId:z.string().regex(/^[a-f\d]{24}$/i),title:z.string().trim().min(3).max(180),wcagCriterion:z.string().regex(/^\d\.\d\.\d$/),principle:z.enum(["perceivable","operable","understandable","robust"]),severity:z.enum(["critical","high","medium","low"]),pageUrl:z.string().url().max(2048),description:z.string().trim().min(5).max(3000),reproductionSteps:z.string().max(3000).default(""),impact:z.string().max(1500).default("")});
const evidenceSchema=z.object({fileName:z.string().trim().min(1).max(180),mediaType:z.string().trim().min(3).max(120),referenceUrl:z.string().url().max(2048),sha256:z.string().regex(/^[a-f0-9]{64}$/i).optional(),note:z.string().max(1000).default("")}).refine(v=>{try{const u=new URL(v.referenceUrl);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}},{message:"Evidence references must be HTTPS URLs without embedded credentials"});
const idSchema=z.string().regex(/^[a-f\d]{24}$/i);
function digest(v:string){return createHash("sha256").update(v).digest("hex");}
async function hashPassword(v:string){const salt=randomBytes(16).toString("hex");const key=await scrypt(v,salt,64) as Buffer;return salt+":"+key.toString("hex");}
async function verifyPassword(v:string,stored:string){const [salt,key]=stored.split(":");if(!salt||!key)return false;const derived=await scrypt(v,salt,64) as Buffer;const expected=Buffer.from(key,"hex");return expected.length===derived.length&&timingSafeEqual(expected,derived);}
function sign(p:Principal){const payload=Buffer.from(JSON.stringify({...p,exp:Date.now()+900000})).toString("base64url");return payload+"."+createHmac("sha256",env.JWT_SECRET).update(payload).digest("base64url");}
function verify(token:string):Principal|null{const [payload,sig]=token.split(".");if(!payload||!sig)return null;const expected=createHmac("sha256",env.JWT_SECRET).update(payload).digest();const actual=Buffer.from(sig,"base64url");if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;try{const v=JSON.parse(Buffer.from(payload,"base64url").toString()) as Principal&{exp:number};return v.exp>Date.now()&&roles.includes(v.role)?{userId:v.userId,organizationId:v.organizationId,role:v.role}:null;}catch{return null;}}
async function issue(p:Principal){const refreshToken=randomBytes(48).toString("base64url");await Session.create({userId:p.userId,organizationId:p.organizationId,tokenHash:digest(refreshToken),expiresAt:new Date(Date.now()+30*86400000)});return {accessToken:sign(p),refreshToken,expiresIn:900};}
async function auth(req:AuthRequest,res:Response,next:NextFunction){const h=req.header("authorization")||"",p=h.startsWith("Bearer ")?verify(h.slice(7)):null;if(!p)return res.status(401).json({error:{code:"UNAUTHORIZED",message:"A valid access token is required"}});const m=await Membership.findOne({organizationId:p.organizationId,userId:p.userId,status:"active"}).lean() as {role:Role}|null;if(!m||m.role!==p.role)return res.status(403).json({error:{code:"MEMBERSHIP_REQUIRED",message:"Active workspace membership is required"}});req.principal=p;return next();}
function permit(...allowed:Role[]){return(req:AuthRequest,res:Response,next:NextFunction)=>{if(!req.principal||!allowed.includes(req.principal.role))return res.status(403).json({error:{code:"FORBIDDEN",message:"Insufficient workspace permissions"}});return next();};}
async function audit(p:Principal,action:string,type:string,id:string,metadata:Record<string,unknown>={}){await Audit.create({organizationId:p.organizationId,actorId:p.userId,action,entityType:type,entityId:id,metadata});}
const router=Router();
router.post("/auth/register",async(req,res)=>{const v=registerSchema.parse(req.body);if(await User.exists({email:v.email}))return res.status(409).json({error:{code:"EMAIL_IN_USE",message:"Email already registered"}});const u=await User.create({name:v.name,email:v.email,passwordHash:await hashPassword(v.password)});const org=await Organization.create({name:v.organizationName});await Membership.create({organizationId:org._id,userId:u._id,role:"owner",status:"active"});const p:Principal={userId:String(u._id),organizationId:String(org._id),role:"owner"};return res.status(201).json({user:{id:p.userId,name:u.name,email:u.email},organization:{id:p.organizationId,name:org.name},...await issue(p)});});
router.post("/auth/login",async(req,res)=>{const v=loginSchema.parse(req.body),u=await User.findOne({email:v.email});if(!u||!(await verifyPassword(v.password,u.passwordHash)))return res.status(401).json({error:{code:"INVALID_CREDENTIALS",message:"Email or password is incorrect"}});const m=await Membership.findOne({userId:u._id,status:"active"}).sort({createdAt:1}).lean() as {organizationId:mongoose.Types.ObjectId;role:Role}|null;if(!m)return res.status(403).json({error:{code:"NO_WORKSPACE",message:"No active workspace membership"}});const org=await Organization.findById(m.organizationId).lean() as {name:string}|null;const p:Principal={userId:String(u._id),organizationId:String(m.organizationId),role:m.role};return res.json({user:{id:p.userId,name:u.name,email:u.email},organization:{id:p.organizationId,name:org?.name},...await issue(p)});});
router.post("/auth/refresh",async(req,res)=>{const v=z.string().min(32).safeParse(req.body?.refreshToken);if(!v.success)return res.status(400).json({error:{code:"INVALID_REFRESH_TOKEN",message:"Refresh token required"}});const s=await Session.findOneAndUpdate({tokenHash:digest(v.data),revokedAt:null,expiresAt:{$gt:new Date()}},{$set:{revokedAt:new Date()}},{new:false});if(!s)return res.status(401).json({error:{code:"INVALID_REFRESH_TOKEN",message:"Refresh token invalid or expired"}});const m=await Membership.findOne({userId:s.userId,organizationId:s.organizationId,status:"active"}).lean() as {role:Role}|null;if(!m)return res.status(403).json({error:{code:"MEMBERSHIP_REQUIRED",message:"Active workspace membership required"}});return res.json(await issue({userId:String(s.userId),organizationId:String(s.organizationId),role:m.role}));});
router.post("/auth/logout",async(req,res)=>{const v=z.string().min(32).safeParse(req.body?.refreshToken);if(v.success)await Session.updateOne({tokenHash:digest(v.data),revokedAt:null},{$set:{revokedAt:new Date()}});return res.status(204).send();});
router.use(auth);
router.get("/auth/me",async(req:AuthRequest,res)=>{const p=req.principal!;const [u,o]=await Promise.all([User.findById(p.userId).select("name email").lean(),Organization.findById(p.organizationId).select("name").lean()]);return res.json({user:u,organization:o,role:p.role});});
router.get("/dashboard",async(req:AuthRequest,res)=>{const organizationId=req.principal!.organizationId;const [projects,open,critical,verified,latest]=await Promise.all([Project.countDocuments({organizationId,status:"active"}),Finding.countDocuments({organizationId,status:{$nin:["verified","accepted_risk"]}}),Finding.countDocuments({organizationId,severity:"critical",status:{$nin:["verified","accepted_risk"]}}),Finding.countDocuments({organizationId,status:"verified"}),Finding.find({organizationId}).sort({updatedAt:-1}).limit(8).select("title severity status wcagCriterion projectId").lean()]);return res.json({metrics:{activeProjects:projects,openFindings:open,criticalFindings:critical,verifiedFindings:verified},recentFindings:latest});});
router.get("/projects",async(req:AuthRequest,res)=>{const p=req.principal!,items=await Project.find({organizationId:p.organizationId}).sort({updatedAt:-1}).lean();return res.json({items});});
router.post("/projects",permit("owner","admin","auditor"),async(req:AuthRequest,res)=>{const v=projectSchema.parse(req.body),p=req.principal!;const project=await Project.create({...v,organizationId:p.organizationId,createdBy:p.userId});await audit(p,"project.created","project",String(project._id));return res.status(201).json(project);});
router.patch("/projects/:id",permit("owner","admin","auditor"),async(req:AuthRequest,res)=>{const p=req.principal!,id=idSchema.parse(req.params.id),v=z.object({status:z.enum(["active","paused","completed"])}).strict().parse(req.body);const project=await Project.findOneAndUpdate({_id:id,organizationId:p.organizationId},{$set:v},{new:true});if(!project)return res.status(404).json({error:{code:"PROJECT_NOT_FOUND",message:"Audit project not found"}});await audit(p,"project.status_changed","project",String(project._id),v);return res.json(project);});
router.get("/findings",async(req:AuthRequest,res)=>{const p=req.principal!,page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));const f:Record<string,unknown>={organizationId:p.organizationId};if(typeof req.query.projectId==="string"&&/^[a-f\d]{24}$/i.test(req.query.projectId))f.projectId=req.query.projectId;if(["open","triaged","in_progress","ready_for_retest","verified","reopened","accepted_risk"].includes(String(req.query.status)))f.status=req.query.status;if(["critical","high","medium","low"].includes(String(req.query.severity)))f.severity=req.query.severity;const [items,total]=await Promise.all([Finding.find(f).sort({updatedAt:-1}).skip((page-1)*limit).limit(limit).lean(),Finding.countDocuments(f)]);return res.json({items,page,limit,total,pages:Math.ceil(total/limit)});});
router.post("/findings",permit("owner","admin","auditor"),async(req:AuthRequest,res)=>{const v=findingSchema.parse(req.body),p=req.principal!;const project=await Project.findOne({_id:v.projectId,organizationId:p.organizationId,status:"active"});if(!project)return res.status(404).json({error:{code:"PROJECT_NOT_FOUND",message:"Active audit project not found in this workspace"}});const finding=await Finding.create({...v,organizationId:p.organizationId,projectId:v.projectId,createdBy:p.userId});await audit(p,"finding.created","finding",String(finding._id),{severity:v.severity,wcagCriterion:v.wcagCriterion});return res.status(201).json(finding);});
router.get("/findings/:id",async(req:AuthRequest,res)=>{const p=req.principal!,id=idSchema.parse(req.params.id),finding=await Finding.findOne({_id:id,organizationId:p.organizationId}).lean();if(!finding)return res.status(404).json({error:{code:"FINDING_NOT_FOUND",message:"Finding not found"}});const [evidence,retests]=await Promise.all([Evidence.find({organizationId:p.organizationId,findingId:id}).sort({createdAt:-1}).lean(),Retest.find({organizationId:p.organizationId,findingId:id}).sort({testedAt:-1}).lean()]);return res.json({finding,evidence,retests});});

router.patch("/findings/:id",permit("owner","admin","auditor","engineer"),async(req:AuthRequest,res)=>{
 const p=req.principal!,id=idSchema.parse(req.params.id);
 const v=z.object({title:z.string().trim().min(3).max(180).optional(),severity:z.enum(["critical","high","medium","low"]).optional(),description:z.string().min(5).max(3000).optional(),reproductionSteps:z.string().max(3000).optional(),impact:z.string().max(1500).optional(),assigneeId:z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),status:z.enum(["open","triaged","in_progress","ready_for_retest","verified","reopened","accepted_risk"]).optional()}).strict().parse(req.body);
 const current=await Finding.findOne({_id:id,organizationId:p.organizationId});
 if(!current)return res.status(404).json({error:{code:"FINDING_NOT_FOUND",message:"Finding not found"}});
 if(v.status){
  const transitions:Record<string,string[]>={open:["triaged","accepted_risk"],triaged:["in_progress","accepted_risk"],in_progress:["ready_for_retest","accepted_risk"],ready_for_retest:[],verified:["reopened"],reopened:["triaged","in_progress","accepted_risk"],accepted_risk:["reopened"]};
  if(v.status==="verified")return res.status(409).json({error:{code:"RETEST_REQUIRED",message:"A finding can only be verified by a passing retest"}});
  if(!transitions[current.status]?.includes(v.status))return res.status(409).json({error:{code:"INVALID_TRANSITION",message:`Cannot move a ${current.status} finding to ${v.status}` }});
  if(v.status==="accepted_risk"&&!["owner","admin"].includes(p.role))return res.status(403).json({error:{code:"FORBIDDEN",message:"Only workspace owners and admins may accept risk"}});
 }
 const updated=await Finding.findOneAndUpdate({_id:id,organizationId:p.organizationId},{$set:{...v,...(v.status==="reopened"?{verifiedAt:null}:{})}},{new:true,runValidators:true});
 await audit(p,"finding.updated","finding",String(id),{fields:Object.keys(v)});
 return res.json(updated);
});
router.post("/findings/:id/evidence",permit("owner","admin","auditor","engineer"),async(req:AuthRequest,res)=>{
 const p=req.principal!,id=idSchema.parse(req.params.id),v=evidenceSchema.parse(req.body);
 const finding=await Finding.findOne({_id:id,organizationId:p.organizationId});
 if(!finding)return res.status(404).json({error:{code:"FINDING_NOT_FOUND",message:"Finding not found"}});
 const evidence=await Evidence.create({...v,organizationId:p.organizationId,findingId:id,createdBy:p.userId});
 await audit(p,"evidence.reference_added","evidence",String(evidence._id),{findingId:id,mediaType:v.mediaType});
 return res.status(201).json(evidence);
});
router.post("/findings/:id/retests",permit("owner","admin","auditor","engineer"),async(req:AuthRequest,res)=>{
 const p=req.principal!,id=idSchema.parse(req.params.id),v=z.object({outcome:z.enum(["pass","fail"]),notes:z.string().max(2000).default("")}).strict().parse(req.body);
 const finding=await Finding.findOneAndUpdate({_id:id,organizationId:p.organizationId,status:"ready_for_retest"},{$set:{status:v.outcome==="pass"?"verified":"reopened",...(v.outcome==="pass"?{verifiedAt:new Date()}:{verifiedAt:null})}},{new:true});
 if(!finding)return res.status(409).json({error:{code:"RETEST_NOT_READY",message:"Finding must be in ready_for_retest state before a retest"}}); 
 const retest=await Retest.create({organizationId:p.organizationId,findingId:id,outcome:v.outcome,notes:v.notes,testedBy:p.userId});
 await audit(p,"finding.retested","finding",id,{outcome:v.outcome,retestId:String(retest._id)});
 return res.status(201).json({retest,finding});
});
router.get("/audit",permit("owner","admin"),async(req:AuthRequest,res)=>{
 const p=req.principal!,page=Math.max(1,Number(req.query.page)||1);
 const [items,total]=await Promise.all([Audit.find({organizationId:p.organizationId}).sort({createdAt:-1}).skip((page-1)*25).limit(25).lean(),Audit.countDocuments({organizationId:p.organizationId})]);
 return res.json({items,page,total,pages:Math.ceil(total/25)});
});
export const accessibilityRouter=router;


const AuditRun=model("AccessAuditRun",new Schema({
 organizationId:{type:Schema.Types.ObjectId,required:true,index:true},
 projectId:{type:Schema.Types.ObjectId,required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:160},
 standard:{type:String,enum:["WCAG-2.1-AA","WCAG-2.2-AA","WCAG-2.1-AAA","WCAG-2.2-AAA"],required:true},
 status:{type:String,enum:["draft","in_progress","completed"],default:"draft"},
 auditorId:{type:Schema.Types.ObjectId,required:true},
 startedAt:Date,completedAt:Date,
 checks:[{
  criterion:{type:String,required:true,match:/^\d\.\d\.\d$/},
  principle:{type:String,enum:["perceivable","operable","understandable","robust"],required:true},
  title:{type:String,required:true,maxlength:180},
  result:{type:String,enum:["not_tested","pass","fail","not_applicable"],default:"not_tested"},
  notes:{type:String,maxlength:1500,default:""},
  findingId:{type:Schema.Types.ObjectId,default:null}
 }]
},{timestamps:true}).index({organizationId:1,projectId:1,createdAt:-1}));
const auditRunSchema=z.object({
 projectId:idSchema,
 title:z.string().trim().min(3).max(160),
 checks:z.array(z.object({
  criterion:z.string().regex(/^\d\.\d\.\d$/),
  principle:z.enum(["perceivable","operable","understandable","robust"]),
  title:z.string().trim().min(3).max(180)
 }).strict()).min(1).max(80)
}).strict();
const auditCheckUpdateSchema=z.object({
 result:z.enum(["not_tested","pass","fail","not_applicable"]),
 notes:z.string().max(1500).default(""),
 findingId:idSchema.nullable().optional()
}).strict();
router.get("/audit-runs",async(req:AuthRequest,res)=>{
 const p=req.principal!,page=Math.max(1,Number(req.query.page)||1),limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));
 const [items,total]=await Promise.all([
  AuditRun.find({organizationId:p.organizationId}).sort({updatedAt:-1}).skip((page-1)*limit).limit(limit).lean(),
  AuditRun.countDocuments({organizationId:p.organizationId})
 ]);
 return res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
router.post("/audit-runs",permit("owner","admin","auditor"),async(req:AuthRequest,res)=>{
 const p=req.principal!,v=auditRunSchema.parse(req.body);
 const project=await Project.findOne({_id:v.projectId,organizationId:p.organizationId,status:"active"}).select("_id standard");
 if(!project)return res.status(404).json({error:{code:"PROJECT_NOT_FOUND",message:"Active audit project not found in this workspace"}});
 const run=await AuditRun.create({
  organizationId:p.organizationId,projectId:project._id,title:v.title,standard:project.standard,auditorId:p.userId,
  checks:v.checks.map(c=>({...c,result:"not_tested",notes:"",findingId:null}))
 });
 await audit(p,"audit_run.created","audit_run",String(run._id),{projectId:String(project._id),checkCount:v.checks.length});
 return res.status(201).json(run);
});
router.patch("/audit-runs/:id/checks/:criterion",permit("owner","admin","auditor","engineer"),async(req:AuthRequest,res)=>{
 const p=req.principal!,id=idSchema.parse(req.params.id),criterion=z.string().regex(/^\d\.\d\.\d$/).parse(req.params.criterion),v=auditCheckUpdateSchema.parse(req.body);
 const run=await AuditRun.findOne({_id:id,organizationId:p.organizationId,status:{$ne:"completed"}});
 if(!run)return res.status(404).json({error:{code:"AUDIT_RUN_NOT_FOUND",message:"Open audit run not found"}});
 const check=run.checks.find((item:any)=>item.criterion===criterion);
 if(!check)return res.status(404).json({error:{code:"CHECK_NOT_FOUND",message:"Audit criterion not found"}});
 if(v.findingId){
  const finding=await Finding.findOne({_id:v.findingId,organizationId:p.organizationId,projectId:run.projectId});
  if(!finding)return res.status(404).json({error:{code:"FINDING_NOT_FOUND",message:"Linked finding must belong to this workspace and audit project"}});
 }
 check.result=v.result;check.notes=v.notes;check.findingId=v.findingId??null;
 if(run.status==="draft"){run.status="in_progress";run.startedAt=new Date();}
 await run.save();
 await audit(p,"audit_run.check_updated","audit_run",String(run._id),{criterion,result:v.result,hasFinding:Boolean(v.findingId)});
 return res.json(run);
});
router.post("/audit-runs/:id/complete",permit("owner","admin","auditor"),async(req:AuthRequest,res)=>{
 const p=req.principal!,id=idSchema.parse(req.params.id);
 const run=await AuditRun.findOne({_id:id,organizationId:p.organizationId,status:{$ne:"completed"}});
 if(!run)return res.status(404).json({error:{code:"AUDIT_RUN_NOT_FOUND",message:"Open audit run not found"}});
 const pending=run.checks.filter((c:any)=>c.result==="not_tested").length;
 if(pending)return res.status(409).json({error:{code:"AUDIT_CHECKS_PENDING",message:"Every checklist item must be assessed before completing the audit",pending}});
 const failures=run.checks.filter((c:any)=>c.result==="fail"&&!c.findingId).length;
 if(failures)return res.status(409).json({error:{code:"FINDINGS_REQUIRED",message:"Every failed criterion must link to a finding",unlinkedFailures:failures}});
 run.status="completed";run.completedAt=new Date();await run.save();
 await audit(p,"audit_run.completed","audit_run",String(run._id),{passed:run.checks.filter((c:any)=>c.result==="pass").length,failed:run.checks.filter((c:any)=>c.result==="fail").length,notApplicable:run.checks.filter((c:any)=>c.result==="not_applicable").length});
 return res.json(run);
});


export function calculateAccessibilityPosture(input:{passed:number;failed:number;critical:number;high:number;medium:number;low:number}){
 const assessed=input.passed+input.failed;
 if(assessed===0)return {score:null as number|null,band:"unassessed",assessedChecks:0,passRate:null as number|null,findingPenalty:0};
 const passRate=Math.round(input.passed/assessed*100);
 const findingPenalty=Math.min(60,input.critical*18+input.high*10+input.medium*5+input.low*2);
 const score=Math.max(0,Math.min(100,passRate-findingPenalty));
 return {score,band:score>=85?"strong":score>=65?"moderate":score>=40?"elevated":"critical",assessedChecks:assessed,passRate,findingPenalty};
}
router.get("/assurance/overview",permit("owner","admin","auditor","engineer","viewer"),async(req:AuthRequest,res)=>{
 const organizationId=new mongoose.Types.ObjectId(req.principal!.organizationId);
 const [projects,findingGroups,checkGroups]=await Promise.all([
  Project.find({organizationId}).sort({updatedAt:-1}).limit(200).select("name standard status productUrl updatedAt").lean(),
  Finding.aggregate([
   {$match:{organizationId,status:{$nin:["verified","accepted_risk"]}}},
   {$group:{_id:"$projectId",critical:{$sum:{$cond:[{$eq:["$severity","critical"]},1,0]}},high:{$sum:{$cond:[{$eq:["$severity","high"]},1,0]}},medium:{$sum:{$cond:[{$eq:["$severity","medium"]},1,0]}},low:{$sum:{$cond:[{$eq:["$severity","low"]},1,0]}},open:{$sum:1}}}
  ]),
  AuditRun.aggregate([
   {$match:{organizationId,status:"completed"}},
   {$unwind:"$checks"},
   {$group:{_id:"$projectId",passed:{$sum:{$cond:[{$eq:["$checks.result","pass"]},1,0]}},failed:{$sum:{$cond:[{$eq:["$checks.result","fail"]},1,0]}},notApplicable:{$sum:{$cond:[{$eq:["$checks.result","not_applicable"]},1,0]}},completedRuns:{$addToSet:"$_id"}}}
  ])
 ]);
 const findingMap=new Map(findingGroups.map((g:any)=>[String(g._id),g]));
 const checkMap=new Map(checkGroups.map((g:any)=>[String(g._id),g]));
 const items=projects.map((project:any)=>{
  const f=findingMap.get(String(project._id))||{critical:0,high:0,medium:0,low:0,open:0};
  const c=checkMap.get(String(project._id))||{passed:0,failed:0,notApplicable:0,completedRuns:[]};
  const posture=calculateAccessibilityPosture({passed:c.passed,failed:c.failed,critical:f.critical,high:f.high,medium:f.medium,low:f.low});
  return {projectId:String(project._id),name:project.name,standard:project.standard,status:project.status,updatedAt:project.updatedAt,findings:{open:f.open,critical:f.critical,high:f.high,medium:f.medium,low:f.low},audits:{completedRuns:c.completedRuns.length,passed:c.passed,failed:c.failed,notApplicable:c.notApplicable},posture};
 }).sort((a:any,b:any)=>(a.posture.score===null?101:a.posture.score)-(b.posture.score===null?101:b.posture.score));
 const assessed=items.filter((i:any)=>i.posture.score!==null);
 return res.json({
  methodology:"Posture score = pass rate from completed manual checklist checks minus a capped unresolved-finding penalty (critical 18, high 10, medium 5, low 2 points each; maximum penalty 60). Not-applicable checks are excluded from pass rate.",
  scope:{projectsAnalyzed:items.length,capped:items.length===200,assessedProjects:assessed.length},
  summary:{openFindings:items.reduce((n:number,i:any)=>n+i.findings.open,0),criticalFindings:items.reduce((n:number,i:any)=>n+i.findings.critical,0),completedAuditRuns:items.reduce((n:number,i:any)=>n+i.audits.completedRuns,0),averagePosture:assessed.length?Math.round(assessed.reduce((n:number,i:any)=>n+i.posture.score,0)/assessed.length):null},
  items
 });
});
