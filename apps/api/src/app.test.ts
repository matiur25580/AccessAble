import {describe,it,expect} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
import {calculateAccessibilityPosture} from "./accessibility.js";

const protectedRoutes = [
  ["/api/auth/me", "current-user profile"],
  ["/api/dashboard", "workspace dashboard"],
  ["/api/projects", "project list"],
  ["/api/projects/507f1f77bcf86cd799439011", "project update"],
  ["/api/findings", "finding list"],
  ["/api/findings/507f1f77bcf86cd799439011", "finding detail and update"],
  ["/api/findings/507f1f77bcf86cd799439011/evidence", "evidence reference"],
  ["/api/findings/507f1f77bcf86cd799439011/retests", "finding retest"],
  ["/api/audit", "audit history"],
  ["/api/audit-runs", "manual audit run list"],
  ["/api/audit-runs", "manual audit run creation"],
  ["/api/audit-runs/507f1f77bcf86cd799439011/checks/1.1.1", "audit checklist update"],
  ["/api/audit-runs/507f1f77bcf86cd799439011/complete", "audit run completion"],
  ["/api/assurance/overview", "portfolio assurance overview"],
] as const;

describe("AccessAble API",()=>{
 it("serves liveness",async()=>{
  const r=await request(createApp()).get("/api/health/live");
  expect(r.status).toBe(200);
  expect(r.body.status).toBe("ok");
 });
 it.each(protectedRoutes)("rejects unauthenticated access to %s (%s)",async(path)=>{
  const r=await request(createApp()).get(path);
  expect(r.status).toBe(401);
  expect(r.body.error.code).toBe("UNAUTHORIZED");
 });
 it("rejects a malformed bearer token before accessing protected data",async()=>{
  const r=await request(createApp()).get("/api/projects").set("Authorization","Bearer invalid-token");
  expect(r.status).toBe(401);
  expect(r.body.error.code).toBe("UNAUTHORIZED");
 });
 it("returns a standard not-found response",async()=>{
  const r=await request(createApp()).get("/missing");
  expect(r.status).toBe(404);
  expect(r.body.error.code).toBe("NOT_FOUND");
 });
 it("validates registration input before creating a workspace",async()=>{
  const r=await request(createApp()).post("/api/auth/register").send({email:"not-an-email",password:"short"});
  expect(r.status).toBe(400);
  expect(r.body.error.code).toBe("VALIDATION_ERROR");
 });
});

describe("accessibility posture scoring",()=>{
 it("does not imply a score when no completed checks exist",()=>{
  const result=calculateAccessibilityPosture({passed:0,failed:0,critical:0,high:0,medium:0,low:0});
  expect(result.score).toBeNull();
  expect(result.band).toBe("unassessed");
 });
 it("explains the unresolved finding penalty in a deterministic score",()=>{
  const result=calculateAccessibilityPosture({passed:8,failed:2,critical:1,high:1,medium:0,low:0});
  expect(result.passRate).toBe(80);
  expect(result.findingPenalty).toBe(28);
  expect(result.score).toBe(52);
  expect(result.band).toBe("elevated");
 });
});
