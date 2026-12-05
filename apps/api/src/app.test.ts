import {describe,it,expect} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
describe("AccessAble API foundation",()=>{
 it("serves liveness",async()=>{const r=await request(createApp()).get("/api/health/live");expect(r.status).toBe(200);expect(r.body.status).toBe("ok");});
 it("returns a standard not-found response",async()=>{const r=await request(createApp()).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
});
