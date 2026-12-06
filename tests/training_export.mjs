import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertNoLeak,
  buildTestInputs,
  buildTrainingRecords,
  sourceFingerprint,
  toChatLine,
} from "../src/export_training_data.mjs";
import { readSplits, samplePaths } from "../src/samples.mjs";
import { isTransientProviderError, SILVER_DIR, silverEligibility } from "../src/silver.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const schema = JSON.parse(readFileSync(join(root, "schemas", "texmind-document.schema.json"), "utf8"));

test("dữ liệu train chỉ gồm gold split train + silver, không có mẫu dev/test", async () => {
  const splits = await readSplits(root);
  const { records } = buildTrainingRecords({ root, splits, schema });
  const forbidden = new Set([...splits.dev, ...splits.test]);
  for (const record of records) {
    assert.equal(forbidden.has(record.sampleId), false, `${record.sampleId} là dev/test`);
    if (record.origin === "gold") assert.ok(splits.train.includes(record.sampleId), `${record.sampleId} không thuộc train`);
  }
  assert.doesNotThrow(() => assertNoLeak(records, { splits, root }));
  for (const record of records) {
    const line = JSON.parse(toChatLine(record));
    assert.deepEqual(line.messages.map((m) => m.role), ["system", "user", "assistant"]);
    assert.deepEqual(JSON.parse(line.messages[2].content), record.target);
  }
});

test("chặn rò rỉ: mã dev/test hoặc văn bản trùng nội dung dev/test đều bị từ chối", async () => {
  const splits = await readSplits(root);
  const testId = splits.test[0];
  const testSource = readFileSync(samplePaths(testId, root).source, "utf8");
  assert.throws(
    () => assertNoLeak([{ sampleId: testId, origin: "gold", source: "x", target: {} }], { splits, root }),
    /RÒ RỈ/u,
  );
  // Cùng văn bản nhưng đổi mã và thêm khoảng trắng: vẫn bị bắt nhờ so dấu vân tay nội dung.
  assert.throws(
    () =>
      assertNoLeak([{ sampleId: "qd_999", origin: "silver", source: `  ${testSource.replace(/\n/gu, "\n\n")}  `, target: {} }], {
        splits,
        root,
      }),
    /trùng văn bản nguồn/u,
  );
  const devId = splits.dev[0];
  assert.throws(() => assertNoLeak([{ sampleId: devId, origin: "gold", source: "y", target: {} }], { splits, root }), /dev\/test/u);
  assert.equal(sourceFingerprint("a  b\nc"), sourceFingerprint("a b c"));
});

test("silver không trùng mẫu trong dataset/samples và ghi rõ là AI tạo, chưa duyệt", () => {
  const silverRoot = join(root, SILVER_DIR);
  if (!existsSync(silverRoot)) return;
  const samples = new Set(readdirSync(join(root, "dataset", "samples")));
  const sampleSourceIds = new Set(
    [...samples]
      .filter((id) => existsSync(join(root, "dataset", "samples", id, "metadata.json")))
      .map((id) => String(JSON.parse(readFileSync(join(root, "dataset", "samples", id, "metadata.json"), "utf8")).source_id)),
  );
  const silverSourceIds = new Set();
  const statuses = ["pending", "extracted", "accepted", "rejected_quality", "rejected_schema", "rejected_extract_schema", "rejected_extract_error", "rejected_manual"];
  for (const entry of readdirSync(silverRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    assert.equal(samples.has(id), false, `${id} vừa là silver vừa là mẫu trong dataset/samples`);
    const metadata = JSON.parse(readFileSync(join(silverRoot, id, "metadata.json"), "utf8"));
    assert.equal(metadata.data_quality, "silver");
    assert.equal(metadata.review_status, "unreviewed");
    assert.match(metadata.note, /AI tạo, chưa duyệt/u);
    assert.equal(existsSync(join(silverRoot, id, "gold.json")), false, `${id}: silver không được có gold.json`);
    // Cùng một văn bản gốc (source_id) không vừa là silver vừa là mẫu gold, và không lặp trong silver.
    assert.equal(sampleSourceIds.has(String(metadata.source_id)), false, `${id}: trùng văn bản gốc với dataset/samples`);
    assert.equal(silverSourceIds.has(String(metadata.source_id)), false, `${id}: trùng văn bản gốc trong silver`);
    silverSourceIds.add(String(metadata.source_id));
    assert.ok(statuses.includes(metadata.silver_status ?? "pending"), `${id}: silver_status lạ ${metadata.silver_status}`);
  }
});

test("export:train chỉ lấy silver đã đạt kiểm chất lượng (accepted)", async () => {
  const splits = await readSplits(root);
  const { records } = buildTrainingRecords({ root, splits, schema });
  for (const record of records.filter((r) => r.origin === "silver")) {
    const metadata = JSON.parse(readFileSync(join(root, SILVER_DIR, record.sampleId, "metadata.json"), "utf8"));
    assert.equal(metadata.silver_status, "accepted", `${record.sampleId} chưa đạt mà vẫn vào train`);
  }
});

test("đầu vào test cho notebook chỉ có văn bản nguồn, không chứa gold", async () => {
  const splits = await readSplits(root);
  const inputs = buildTestInputs({ root, splits });
  assert.deepEqual(inputs.map((item) => item.sample_id), splits.test);
  for (const item of inputs) {
    assert.deepEqual(item.messages.map((m) => m.role), ["system", "user"]);
    const gold = readFileSync(samplePaths(item.sample_id, root).gold, "utf8");
    assert.equal(JSON.stringify(item).includes(JSON.parse(gold).legal_effect.review_note), false, "lộ nội dung gold");
  }
});

test("tiêu chí chọn silver: loại văn bản thiếu quốc hiệu/số hiệu/chữ ký/dòng ngày/ngày hiệu lực hoặc có Chương", () => {
  const good = [
    "ỦY BAN NHÂN DÂN", "Số: 1/2024/QĐ-UBND", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "Hà Nội, ngày 05 tháng 3 năm 2024", "QUYẾT ĐỊNH",
    "Điều 1. Nội dung một.", "Điều 2. Quyết định này có hiệu lực kể từ ngày 15 tháng 3 năm 2024.",
    "TM. ỦY BAN NHÂN DÂN", "CHỦ TỊCH", "(Đã ký)", "Nguyễn Văn A",
  ].join("\n").padEnd(1500, " x");
  assert.deepEqual(silverEligibility(good), []);
  assert.ok(silverEligibility(good.replace("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "")).includes("thiếu quốc hiệu"));
  assert.ok(silverEligibility(`${good}\nChương I`).includes("có Chương"));
  assert.ok(silverEligibility(good.replace("Hà Nội, ngày", "ngày")).includes("thiếu dòng địa danh, ngày"));
  assert.ok(
    silverEligibility(good.replace("có hiệu lực kể từ ngày 15 tháng 3 năm 2024", "có hiệu lực thi hành")).includes(
      "thiếu ngày hiệu lực xác định",
    ),
  );
  assert.deepEqual(silverEligibility(good.replace("kể từ ngày 15 tháng 3 năm 2024", "kể từ ngày ký")), []);
});

test("silver: lỗi tạm thời của máy chủ AI được thử lại, lỗi khác thì không", () => {
  assert.equal(isTransientProviderError("ERROR: unexpected status 503 Service Unavailable: Service temporarily unavailable"), true);
  assert.equal(isTransientProviderError("ERROR: unexpected status 429 Too Many Requests"), true);
  assert.equal(isTransientProviderError("ERROR: unexpected status 401 Unauthorized"), false);
  assert.equal(isTransientProviderError("JSON không hợp lệ theo schema"), false);
  assert.equal(isTransientProviderError(undefined), false);
});

test("kiểm chất lượng silver: 16 gold không bị báo nhầm; bắt được chuỗi bịa và đoạn bị sót", async () => {
  const { qualityCheck } = await import("../src/silver_quality.mjs");
  const ids = readdirSync(join(root, "dataset", "samples")).filter((id) => existsSync(samplePaths(id, root).gold));
  assert.ok(ids.length >= 16);
  for (const id of ids) {
    const paths = samplePaths(id, root);
    const { problems } = qualityCheck({ doc: JSON.parse(readFileSync(paths.gold, "utf8")), sourceText: readFileSync(paths.source, "utf8"), schema });
    assert.deepEqual(problems, [], `${id}: bộ kiểm báo nhầm trên gold`);
  }
  const paths = samplePaths("qd_042", root);
  const gold = JSON.parse(readFileSync(paths.gold, "utf8"));
  const sourceText = readFileSync(paths.source, "utf8");
  const invented = structuredClone(gold);
  invented.title.subject = "Không có dòng trích yếu riêng trong nguồn";
  assert.ok(qualityCheck({ doc: invented, sourceText, schema }).problems.some((p) => p.startsWith("không nguyên văn: title.subject")));
  const missing = structuredClone(gold);
  missing.recipients.pop();
  assert.ok(qualityCheck({ doc: missing, sourceText, schema }).problems.some((p) => p.startsWith("sót dòng nguồn")));
  const flat = structuredClone(gold);
  const article = flat.articles.find((a) => a.clauses.some((c) => c.children?.some((x) => x.number === null)));
  const clause = article.clauses.find((c) => c.children?.some((x) => x.number === null));
  const moved = clause.children.splice(clause.children.findIndex((x) => x.number === null), 1)[0];
  article.clauses.splice(article.clauses.indexOf(clause) + 1, 0, moved);
  assert.ok(qualityCheck({ doc: flat, sourceText, schema }).problems.some((p) => p.startsWith("đoạn không số sai cấp")));
});

test("chấm dự đoán model ngoài: tách JSON, chuẩn hóa, chấm như pipeline; JSON cụt → điểm 0", async () => {
  const { mkdtemp, rm, writeFile, readFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { extractJsonObject, scorePredictionsFile } = await import("../src/score_predictions.mjs");
  assert.deepEqual(extractJsonObject('Đây là kết quả:\n```json\n{"a": "x}y", "b": {"c": 1}}\n```'), { a: "x}y", b: { c: 1 } });
  assert.throws(() => extractJsonObject('{"a": 1, "b": {'), /cắt cụt/u);

  const gold = readFileSync(samplePaths("qd_042", root).gold, "utf8");
  const work = await mkdtemp(join(tmpdir(), "texmind-score-"));
  try {
    const predictions = join(work, "pred.jsonl");
    await writeFile(
      predictions,
      [
        JSON.stringify({ sample_id: "qd_042", output: `\`\`\`json\n${gold}\n\`\`\`` }),
        JSON.stringify({ sample_id: "qd_096", output: gold.slice(0, 500) }),
      ].join("\n"),
    );
    const summary = await scorePredictionsFile({
      predictionsPath: predictions,
      model: "lora-test",
      runsDir: join(work, "runs"),
      root,
      date: new Date(2026, 10, 20, 9, 0),
    });
    assert.equal(summary[0].status, "completed");
    assert.equal(summary[0].strict, 1);
    assert.equal(summary[1].status, "failed_parse");
    assert.equal(summary[1].strict, 0);
    const pipeline = JSON.parse(await readFile(join(work, "runs", "2026-11-20_0900_lora-test_qd_042", "pipeline.json"), "utf8"));
    assert.equal(pipeline.split, "test");
    assert.equal(pipeline.model, "lora-test");
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test("silver_import: bản soạn gọn được mở rộng thành JSON hợp lệ schema, qua chuẩn hóa và kiểm chất lượng", async () => {
  const { expandSpec } = await import("../src/silver_import.mjs");
  const { normalizeExtraction } = await import("../src/normalize_extraction.mjs");
  const { qualityCheck } = await import("../src/silver_quality.mjs");
  const { validateAgainstSchema } = await import("../src/validate_json_schema.mjs");
  const sourceText = [
    "ỦY BAN NHÂN DÂN", "TỈNH THỬ", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "Độc lập - Tự do - Hạnh phúc",
    "Số: 01/2026/QĐ-UBND", "Thử, ngày 02 tháng 01 năm 2026", "QUYẾT ĐỊNH", "Về việc thử",
    "ỦY BAN NHÂN DÂN TỈNH THỬ", "Căn cứ Luật A;", "QUYẾT ĐỊNH:",
    "Điều 1. Nội dung", "1/ Khoản một.", "Đoạn tiếp theo của khoản một.",
    "Điều 2. Quyết định này có hiệu lực kể từ ngày ký.",
    "TM. ỦY BAN NHÂN DÂN", "CHỦ TỊCH", "Nguyễn Văn A",
  ].join("\n");
  const spec = {
    issuer: "ỦY BAN NHÂN DÂN\nTỈNH THỬ", doc_no: "01/2026/QĐ-UBND", place: "Thử", date: "2026-01-02",
    date_text: "ngày 02 tháng 01 năm 2026", subject: "Về việc thử", bases: ["Căn cứ Luật A;"],
    articles: [["Nội dung", [["1", "Khoản một.", [[null, "Đoạn tiếp theo của khoản một."]]]]], ["Quyết định này có hiệu lực kể từ ngày ký."]],
    sig: ["TM. ỦY BAN NHÂN DÂN", null, "CHỦ TỊCH", null, "Nguyễn Văn A"], effective: "2026-01-02",
  };
  const raw = expandSpec(spec, { sampleId: "hf_999", sourceText });
  assert.ok(raw.quality.warnings.some((w) => w.includes("dòng ghi trạng thái ký")), "signed_status null phải kèm cảnh báo");
  const { normalized } = normalizeExtraction(raw, { sampleId: "hf_999", sourceText, sourceInfo: { source_id: "1", dataset: "d", license: "CC BY 4.0", input_file: "source.txt" } });
  assert.deepEqual(validateAgainstSchema(schema, normalized), []);
  assert.deepEqual(qualityCheck({ doc: normalized, sourceText, schema }).problems, [], "ký hiệu '1/' phải được nhận là ký hiệu khoản");
});

test("quy ước 24/11: điều không tiêu đề (heading=null) và 'Điều I' số La Mã qua được schema và máy lọc", async () => {
  const { qualityCheck } = await import("../src/silver_quality.mjs");
  const paths = samplePaths("qd_042", root);
  const gold = JSON.parse(readFileSync(paths.gold, "utf8"));
  const sourceText = readFileSync(paths.source, "utf8");
  // Giả lập nguồn có dòng "Điều 1." đứng riêng: tiêu đề cũ thành đoạn đầu tiên của điều.
  const first = gold.articles[0];
  const bareSource = sourceText.replace(/^Điều 1\.\s*(.+)$/mu, "Điều I.\n$1");
  const doc = structuredClone(gold);
  doc.articles[0] = { ...first, heading: null, clauses: [{ number: null, text: first.heading }, ...first.clauses] };
  assert.notEqual(bareSource, sourceText);
  assert.deepEqual(qualityCheck({ doc, sourceText: bareSource, schema }).problems, []);
});
