import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "./app.js";

const mongoUri = process.env.MONGODB_URI;
const integration = mongoUri ? describe : describe.skip;

integration("AccessAble tenant and session integration", () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(mongoUri!);
  });

  beforeEach(async () => {
    await mongoose.connection.dropDatabase();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  async function register(label: string) {
    const response = await request(app).post("/api/auth/register").send({
      name: `Test ${label}`,
      email: `${label.toLowerCase()}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
      password: "Integration-Test-Password-42!",
      organizationName: `Workspace ${label}`,
    });

    expect(response.status).toBe(201);
    return response.body as {
      user: { id: string; email: string };
      organization: { id: string };
      accessToken: string;
      refreshToken: string;
    };
  }

  async function createProject(token: string, name: string) {
    const response = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name,
        description: "Synthetic integration-test project",
        productUrl: `https://${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.example.test`,
        environment: "staging",
        standard: "WCAG-2.2-AA",
      });

    expect(response.status).toBe(201);
    return response.body as { _id: string; name: string };
  }

  it("isolates projects, findings, audit runs, assurance and audit history across tenants", async () => {
    const tenantA = await register("TenantA");
    const tenantB = await register("TenantB");
    const projectA = await createProject(tenantA.accessToken, "Tenant A Project");
    const projectB = await createProject(tenantB.accessToken, "Tenant B Project");

    const findingResponse = await request(app)
      .post("/api/findings")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({
        projectId: projectA._id,
        title: "Missing text alternative",
        wcagCriterion: "1.1.1",
        principle: "perceivable",
        severity: "high",
        pageUrl: "https://tenant-a.example.test/home",
        description: "A meaningful image is missing an equivalent text alternative.",
        reproductionSteps: "Open the home page and inspect the hero image.",
        impact: "Screen-reader users may miss important content.",
      });

    expect(findingResponse.status).toBe(201);
    const findingA = findingResponse.body as { _id: string };

    const projectsForA = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${tenantA.accessToken}`);
    const projectsForB = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);

    expect(projectsForA.body.items.map((item: { _id: string }) => item._id)).toEqual([projectA._id]);
    expect(projectsForB.body.items.map((item: { _id: string }) => item._id)).toEqual([projectB._id]);

    const findingsForB = await request(app)
      .get("/api/findings")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(findingsForB.status).toBe(200);
    expect(findingsForB.body.items).toHaveLength(0);

    const foreignFinding = await request(app)
      .get(`/api/findings/${findingA._id}`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(foreignFinding.status).toBe(404);
    expect(foreignFinding.body.error.code).toBe("FINDING_NOT_FOUND");

    const foreignProjectFinding = await request(app)
      .post("/api/findings")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({
        projectId: projectA._id,
        title: "Cross-tenant attempt",
        wcagCriterion: "1.1.1",
        principle: "perceivable",
        severity: "medium",
        pageUrl: "https://tenant-a.example.test/other",
        description: "This finding must not attach to another tenant's project.",
      });
    expect(foreignProjectFinding.status).toBe(404);
    expect(foreignProjectFinding.body.error.code).toBe("PROJECT_NOT_FOUND");

    const runResponse = await request(app)
      .post("/api/audit-runs")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({
        projectId: projectB._id,
        title: "Tenant B manual audit",
        checks: [{ criterion: "1.1.1", principle: "perceivable", title: "Text alternatives" }],
      });
    expect(runResponse.status).toBe(201);

    const foreignFindingLink = await request(app)
      .patch(`/api/audit-runs/${runResponse.body._id}/checks/1.1.1`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ result: "fail", notes: "Synthetic check", findingId: findingA._id });
    expect(foreignFindingLink.status).toBe(404);
    expect(foreignFindingLink.body.error.code).toBe("FINDING_NOT_FOUND");

    const assuranceForB = await request(app)
      .get("/api/assurance/overview")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(assuranceForB.status).toBe(200);
    expect(assuranceForB.body.items.map((item: { projectId: string }) => item.projectId)).toEqual([projectB._id]);

    const auditForB = await request(app)
      .get("/api/audit")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(auditForB.status).toBe(200);
    expect(auditForB.body.items.every((item: { organizationId: string }) =>
      item.organizationId === tenantB.organization.id,
    )).toBe(true);
  });

  it("enforces current membership role and suspension instead of trusting an old token", async () => {
    const account = await register("Viewer");
    const memberships = mongoose.connection.collection("accessmemberships");
    await memberships.updateOne(
      {
        organizationId: new mongoose.Types.ObjectId(account.organization.id),
        userId: new mongoose.Types.ObjectId(account.user.id),
      },
      { $set: { role: "viewer" } },
    );

    const login = await request(app).post("/api/auth/login").send({
      email: account.user.email,
      password: "Integration-Test-Password-42!",
    });
    expect(login.status).toBe(200);

    const read = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(read.status).toBe(200);

    const write = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .send({ name: "Viewer write attempt", productUrl: "https://viewer.example.test" });
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe("FORBIDDEN");

    await memberships.updateOne(
      {
        organizationId: new mongoose.Types.ObjectId(account.organization.id),
        userId: new mongoose.Types.ObjectId(account.user.id),
      },
      { $set: { status: "suspended" } },
    );

    const suspendedRead = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(suspendedRead.status).toBe(403);
    expect(suspendedRead.body.error.code).toBe("MEMBERSHIP_REQUIRED");
  });

  it("allows only one concurrent refresh-token rotation and rejects replay", async () => {
    const account = await register("Refresh");
    const attempts = await Promise.all([
      request(app).post("/api/auth/refresh").send({ refreshToken: account.refreshToken }),
      request(app).post("/api/auth/refresh").send({ refreshToken: account.refreshToken }),
    ]);

    expect(attempts.map((response) => response.status).sort()).toEqual([200, 401]);
    const replay = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: account.refreshToken });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("INVALID_REFRESH_TOKEN");
  });
});
