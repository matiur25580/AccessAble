import {describe,it,expect} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
import {calculateAccessibilityPosture} from "./accessibility.js";
describe("AccessAble API foundation",()=>{
 it("serves liveness",async()=>{const r=await request(createApp()).get("/api/health/live");expect(r.status).toBe(200);expect(r.body.status).toBe("ok");});
 it("returns a standard not-found response",async()=>{const r=await request(createApp()).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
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
