const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { after, before, describe, it } = require("node:test");
const nock = require("nock").default;
const request = require("supertest");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const mongoose = require("mongoose");

function parseMongoTarget(uri, variableName) {
  if (!uri) throw new Error(`${variableName} is required; no tests were run.`);

  try {
    const client = new mongoose.mongo.MongoClient(uri);
    const options = client.options;
    const databaseName = options.dbName;
    const hosts = options.srvHost
      ? [options.srvHost.toLowerCase().replace(/\.$/, "")]
      : (options.hosts || []).map((host) => host.toString().toLowerCase());
    if (!databaseName || hosts.length === 0) throw new Error("incomplete target");
    return {
      databaseName,
      hosts,
      replicaSet: options.replicaSet?.toLowerCase() || null,
    };
  } catch {
    throw new Error(`${variableName} is not a valid MongoDB connection string; no tests were run.`);
  }
}

const appMongoTarget = parseMongoTarget(process.env.MONGODB_URI, "MONGODB_URI");
const testMongoUri = process.env.MONGODB_TEST_URI;
const testMongoTarget = parseMongoTarget(testMongoUri, "MONGODB_TEST_URI");

if (!testMongoTarget.databaseName.toLowerCase().includes("test")) {
  throw new Error("MONGODB_TEST_URI database name must include 'test'; no tests were run.");
}

const sameDeployment =
  testMongoTarget.hosts.some((host) => appMongoTarget.hosts.includes(host)) ||
  (testMongoTarget.replicaSet && testMongoTarget.replicaSet === appMongoTarget.replicaSet);
if (testMongoTarget.databaseName.toLowerCase() === appMongoTarget.databaseName.toLowerCase()) {
  const reason = sameDeployment
    ? "the same database on the same deployment"
    : "a database name that could alias the application target";
  throw new Error(
    `MONGODB_TEST_URI points to ${reason}; no tests were run.`
  );
}

process.env.NODE_ENV = "test";
process.env.JWT_SECRET ||= "test-only-secret-value-with-at-least-32-characters";
process.env.AI_SERVICE_URL = "http://semantivenue-ai.test";
process.env.AI_SERVICE_TIMEOUT_MS = "5000";

const app = require("../src/app");
const User = require("../src/models/User");
const Paper = require("../src/models/Paper");
const Analysis = require("../src/models/Analysis");
const SavedRecommendation = require("../src/models/SavedRecommendation");

const aiBaseUrl = "http://semantivenue-ai.test";
const runId = `${process.pid}-${Date.now()}`;
const ownerEmail = `owner-${runId}@example.test`;
const otherEmail = `other-${runId}@example.test`;
const createdResources = {
  userIds: new Set(),
  paperIds: new Set(),
  analysisIds: new Set(),
  recommendationIds: new Set(),
  storedFiles: new Set(),
};
const aiResult = {
  input_type: "arxiv",
  paper_title: "A Test Paper About Retrieval",
  ranked_conferences: [
    "Conference: TestConf\nScope: Retrieval and ranking\nTopics: IR, NLP",
    "Conference: AnotherConf\nScope: Information systems\nTopics: search",
  ],
  scores: [0.91, 0.72],
  explanation: "TestConf has strong semantic alignment.",
  metrics: { "ndcg@5": 0.95, mrr: 1 },
};

async function registerUser(email) {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name: "Research User", email, password: "research123" });

  // Only a successful registration response proves this run created the ID.
  // Ambiguous outcomes are left untouched rather than inferred from an email.
  if (response.status === 201 && response.body?.data?.user?.id) {
    createdResources.userIds.add(String(response.body.data.user.id));
  }
  assert.equal(response.status, 201);
  return response.body.data;
}

async function snapshotOwnedResources(userId) {
  const [papers, analyses, recommendations] = await Promise.all([
    Paper.find({ userId }).select("_id"),
    Analysis.find({ userId }).select("_id"),
    SavedRecommendation.find({ userId }).select("_id"),
  ]);
  return {
    paperIds: new Set(papers.map((paper) => String(paper._id))),
    analysisIds: new Set(analyses.map((analysis) => String(analysis._id))),
    recommendationIds: new Set(recommendations.map((recommendation) => String(recommendation._id))),
  };
}

async function trackOwnedResourceDeltas(userId, before) {
  const [papers, analyses, recommendations] = await Promise.all([
    Paper.find({ userId }).select("_id originalFile.storagePath"),
    Analysis.find({ userId }).select("_id"),
    SavedRecommendation.find({ userId }).select("_id"),
  ]);

  for (const paper of papers) {
    if (!before.paperIds.has(String(paper._id))) {
      createdResources.paperIds.add(String(paper._id));
      if (paper.originalFile?.storagePath) {
        createdResources.storedFiles.add(paper.originalFile.storagePath);
      }
    }
  }
  for (const analysis of analyses) {
    if (!before.analysisIds.has(String(analysis._id))) {
      createdResources.analysisIds.add(String(analysis._id));
    }
  }
  for (const recommendation of recommendations) {
    if (!before.recommendationIds.has(String(recommendation._id))) {
      createdResources.recommendationIds.add(String(recommendation._id));
    }
  }
}

async function withTrackedOwnerWrites(userId, action) {
  const before = await snapshotOwnedResources(userId);
  try {
    return await action();
  } finally {
    await trackOwnedResourceDeltas(userId, before);
  }
}

function cleanupErrorMessage(error) {
  return String(error?.message || error).replace(
    /mongodb(?:\+srv)?:\/\/[^\s'\"]+/gi,
    "[redacted MongoDB URI]"
  );
}

async function cleanupStep(errors, operation, action) {
  try {
    await action();
  } catch (error) {
    errors.push(new Error(`${operation}: ${cleanupErrorMessage(error)}`));
  }
}

describe("SemantiVenue Express API", () => {
  let owner;
  let otherUser;
  let paperId;
  let recommendationId;

  before(async () => {
    await mongoose.connect(testMongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([
      User.init(),
      Paper.init(),
      Analysis.init(),
      SavedRecommendation.init(),
    ]);
  });

  after(async () => {
    const errors = [];
    const userIds = [...createdResources.userIds];

    await cleanupStep(errors, "Nock cleanup", () => nock.cleanAll());

    try {
      if (userIds.length > 0) {
        if (mongoose.connection.readyState === 1) {
          if (createdResources.recommendationIds.size > 0) {
            await cleanupStep(errors, "Delete tracked recommendations", () => SavedRecommendation.deleteMany({
              _id: { $in: [...createdResources.recommendationIds] },
              userId: { $in: userIds },
            }));
          }
          if (createdResources.analysisIds.size > 0) {
            await cleanupStep(errors, "Delete tracked analyses", () => Analysis.deleteMany({
              _id: { $in: [...createdResources.analysisIds] },
              userId: { $in: userIds },
            }));
          }
          if (createdResources.paperIds.size > 0) {
            await cleanupStep(errors, "Delete tracked papers", () => Paper.deleteMany({
              _id: { $in: [...createdResources.paperIds] },
              userId: { $in: userIds },
            }));
          }
          await cleanupStep(errors, "Delete tracked users", () => User.deleteMany({ _id: { $in: userIds } }));
        } else {
          errors.push(new Error("Delete tracked database records: MongoDB connection is not open."));
        }
      }

      let deleteStoredFile;
      try {
        ({ deleteStoredFile } = require("../src/services/fileStorageService"));
      } catch (error) {
        errors.push(new Error(`Load file cleanup service: ${cleanupErrorMessage(error)}`));
      }
      if (deleteStoredFile) {
        await Promise.all([...createdResources.storedFiles].map((filePath) =>
          cleanupStep(errors, "Delete tracked upload", () => deleteStoredFile(filePath))
        ));
      }
    } catch (error) {
      errors.push(new Error(`Cleanup orchestration: ${cleanupErrorMessage(error)}`));
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await cleanupStep(errors, "Disconnect MongoDB", () => mongoose.disconnect());
      }
    }

    if (errors.length > 0) {
      const details = errors.map((error) => error.message).join("; ");
      throw new AggregateError(errors, `Test cleanup reported ${errors.length} error(s): ${details}`);
    }
  });

  it("connects to the isolated test database and reports API health", async () => {
    const health = await request(app).get("/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.data.database, "connected");
  });

  it("registers users, hashes passwords, and rejects duplicate email addresses", async () => {
    owner = await registerUser(ownerEmail);
    assert.ok(owner.token);
    assert.equal(owner.user.email, ownerEmail);
    assert.equal(Object.hasOwn(owner.user, "password"), false);

    const storedUser = await User.findOne({ email: owner.user.email }).select("+password");
    assert.notEqual(storedUser.password, "research123");

    const duplicate = await request(app)
      .post("/api/auth/register")
      .send({ name: "Research User", email: owner.user.email, password: "research123" });
    assert.equal(duplicate.status, 409);
  });

  it("logs in, rejects invalid credentials, and protects /me with a JWT", async () => {
    const badLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.user.email, password: "wrongpass1" });
    assert.equal(badLogin.status, 401);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.user.email, password: "research123" });
    assert.equal(login.status, 200);
    owner.token = login.body.data.token;

    const unauthorized = await request(app).get("/api/auth/me");
    assert.equal(unauthorized.status, 401);

    const profile = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.user.email, owner.user.email);
    assert.equal(Object.hasOwn(profile.body.data.user, "password"), false);
  });

  it("forwards an arXiv analysis to FastAPI and persists normalized results", async () => {
    nock(aiBaseUrl).post("/analyze").reply(200, aiResult);
    const response = await withTrackedOwnerWrites(owner.user.id, () => request(app)
      .post("/api/papers/analyze")
      .set("Authorization", `Bearer ${owner.token}`)
      .field("arxivId", "2405.12345"));

    assert.equal(response.status, 201);
    assert.equal(response.body.data.paper.title, aiResult.paper_title);
    assert.equal(response.body.data.analysis.status, "completed");
    assert.equal(response.body.data.analysis.rankedConferences.length, 2);
    assert.equal(response.body.data.analysis.rankedConferences[0].name, "TestConf");
    paperId = response.body.data.paper._id;
    recommendationId = response.body.data.analysis.rankedConferences[0]._id;
  });

  it("returns paginated user history and real dashboard counts", async () => {
    const history = await request(app)
      .get("/api/papers/history?page=1&limit=5&order=desc")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(history.status, 200);
    assert.equal(history.body.data.pagination.total, 1);
    assert.equal(history.body.data.items[0].paper.title, aiResult.paper_title);

    const stats = await request(app)
      .get("/api/dashboard/stats")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(stats.status, 200);
    assert.equal(stats.body.data.totalPapersAnalyzed, 1);
    assert.equal(stats.body.data.totalAnalysesCompleted, 1);
  });

  it("saves and removes recommendations while enforcing account ownership", async () => {
    otherUser = await registerUser(otherEmail);
    const ownerCanRead = await request(app)
      .get(`/api/papers/${paperId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(ownerCanRead.status, 200);

    const otherCannotRead = await request(app)
      .get(`/api/papers/${paperId}`)
      .set("Authorization", `Bearer ${otherUser.token}`);
    assert.equal(otherCannotRead.status, 404);

    const saved = await withTrackedOwnerWrites(owner.user.id, () => request(app)
      .post(`/api/recommendations/${recommendationId}/save`)
      .set("Authorization", `Bearer ${owner.token}`));
    assert.equal(saved.status, 201);

    const duplicate = await request(app)
      .post(`/api/recommendations/${recommendationId}/save`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(duplicate.status, 409);

    const otherCannotSave = await withTrackedOwnerWrites(otherUser.user.id, () => request(app)
      .post(`/api/recommendations/${recommendationId}/save`)
      .set("Authorization", `Bearer ${otherUser.token}`));
    assert.equal(otherCannotSave.status, 404);

    const list = await request(app)
      .get("/api/recommendations")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(list.status, 200);
    assert.equal(list.body.data.items.length, 1);
    const savedId = list.body.data.items[0].id;

    const removed = await request(app)
      .delete(`/api/recommendations/${savedId}/save`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(removed.status, 200);

    const otherCannotDelete = await request(app)
      .delete(`/api/recommendations/${savedId}/save`)
      .set("Authorization", `Bearer ${otherUser.token}`);
    assert.equal(otherCannotDelete.status, 404);
  });

  it("maps an unavailable FastAPI service to a safe API error", async () => {
    nock(aiBaseUrl).post("/analyze").replyWithError(
      Object.assign(new Error("Connection refused"), { code: "ECONNREFUSED" })
    );
    const response = await withTrackedOwnerWrites(owner.user.id, () => request(app)
      .post("/api/papers/analyze")
      .set("Authorization", `Bearer ${owner.token}`)
      .field("arxivId", "2405.12346"));

    assert.equal(response.status, 503);
    assert.equal(response.body.error.code, "ai_service_unavailable");
    assert.equal(response.text.includes(aiBaseUrl), false);
    const failedAnalysis = await Analysis.findOne({ userId: owner.user.id, status: "failed" });
    assert.ok(failedAnalysis);
  });

  it("uploads PDFs to local storage and cascades deletion of owned records", async () => {
    nock(aiBaseUrl).post("/analyze").reply(200, { ...aiResult, input_type: "pdf" });
    const pdfBytes = Buffer.from("%PDF-1.4\nSemantiVenue test PDF\n%%EOF", "ascii");
    const response = await withTrackedOwnerWrites(owner.user.id, () => request(app)
      .post("/api/papers/analyze")
      .set("Authorization", `Bearer ${owner.token}`)
      .attach("file", pdfBytes, { filename: "paper.pdf", contentType: "application/pdf" }));

    assert.equal(response.status, 201);
    const pdfPaper = await Paper.findById(response.body.data.paper._id);
    assert.ok(pdfPaper.originalFile);
    assert.equal(Object.hasOwn(response.body.data.paper.originalFile, "storagePath"), false);
    const storedPath = path.resolve(__dirname, "../", pdfPaper.originalFile.storagePath);
    assert.equal(fs.existsSync(storedPath), true);

    const deleted = await request(app)
      .delete(`/api/papers/${pdfPaper.id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(deleted.status, 200);
    assert.equal(fs.existsSync(storedPath), false);
    assert.equal(await Paper.exists({ _id: pdfPaper._id }), null);

    const otherCannotDelete = await request(app)
      .delete(`/api/papers/${paperId}`)
      .set("Authorization", `Bearer ${otherUser.token}`);
    assert.equal(otherCannotDelete.status, 404);
  });

  it("marks analyses left processing by a previous server run as failed", async () => {
    const { failInterruptedAnalyses, INTERRUPTED_ERROR } = require("../src/services/analysisRecoveryService");
    const scope = { userId: owner.user.id };
    const stale = await Analysis.create({
      userId: owner.user.id,
      paperId: new mongoose.Types.ObjectId(),
      status: "processing",
    });
    createdResources.analysisIds.add(String(stale._id));
    const startedAt = new Date(Date.now() + 1000);
    const current = await Analysis.create({
      userId: owner.user.id,
      paperId: new mongoose.Types.ObjectId(),
      status: "processing",
      createdAt: new Date(startedAt.getTime() + 1000),
    });
    createdResources.analysisIds.add(String(current._id));

    const marked = await failInterruptedAnalyses(startedAt, scope);
    assert.equal(marked, 1);

    const [staleAfter, currentAfter] = await Promise.all([
      Analysis.findById(stale._id),
      Analysis.findById(current._id),
    ]);
    assert.equal(staleAfter.status, "failed");
    assert.equal(staleAfter.error.code, INTERRUPTED_ERROR.code);
    assert.equal(currentAfter.status, "processing");
  });

  it("invalidates the old token after a password change", async () => {
    const changed = await request(app)
      .put("/api/users/change-password")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ currentPassword: "research123", newPassword: "research456" });
    assert.equal(changed.status, 200);

    const oldToken = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(oldToken.status, 401);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: owner.user.email, password: "research456" });
    assert.equal(login.status, 200);
  });
});
