// Dữ liệu "silver": văn bản lấy từ dataset/hf_quyet_dinh*, do AI (gpt-6.1-sol) trích xuất, CHƯA ai duyệt.
// Chỉ dùng để TRAIN (cùng gold thuộc split train). KHÔNG BAO GIỜ dùng để chấm điểm hay coi là gold.
//
//   node src/silver.mjs --select 60      # in danh sách sẽ chọn (không ghi gì)
//   node src/silver.mjs --prepare 60     # tạo thêm tối đa 60 thư mục dataset/silver/<mã>/{source.txt, metadata.json}
//   node src/silver.mjs --extract        # gọi AI cho mẫu chưa xong; chạy lại được (bỏ qua mẫu đã xong/đã loại)
//   node src/silver.mjs --quality        # chuẩn hóa lại từ raw + kiểm chất lượng mọi silver, ghi dataset/silver/QUALITY.md
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const SILVER_DIR = join("dataset", "silver");
export const SILVER_SOURCES = [join("dataset", "hf_quyet_dinh"), join("dataset", "hf_quyet_dinh_2"), join("dataset", "hf_quyet_dinh_3")];
const scriptDir = dirname(fileURLToPath(import.meta.url));

// Ngưỡng độ dài (token Qwen2.5, tokenizer chung cho 1.5B/3B). Lý do: GPU T4 16 GB + Qwen2.5-3B 4-bit khi train
// tốn bộ nhớ tăng theo độ dài chuỗi; giữ tổng ≤ 6000 token (system + nguồn + JSON) để còn khoảng trống dưới
// MAX_SEQ_LEN 8192 của notebook; JSON ≈ 1.26–2.0 lần nguồn (đo trên 26 mẫu) nên lọc trước nguồn ≤ 1950 token.
export const TOKEN_LIMITS = { maxSourceTokens: 1950, maxTotalTokens: 6000 };
export const TOKENIZER_PATH = join("work", "tokenizer", "qwen2.5_tokenizer.json");

export const SILVER_NOTE = "silver: AI tạo, chưa duyệt – chỉ dùng để train, không phải gold, không dùng để chấm điểm.";

// Tiêu chí chọn (trước khi gọi AI): không có "Chương"; có số hiệu, quốc hiệu, khối chữ ký, ≥ 2 điều;
// có dòng "<địa danh>, ngày ..." và xác định được ngày hiệu lực (schema bắt buộc các trường này).
export function silverEligibility(text) {
  const reasons = [];
  if (text.length < 1200) reasons.push("quá ngắn");
  if (/^Chương\s+[IVXLC\d]+/mu.test(text)) reasons.push("có Chương");
  if (!/^Số\s*:/mu.test(text)) reasons.push("thiếu số hiệu");
  if (!/CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM/u.test(text)) reasons.push("thiếu quốc hiệu");
  if (!/^(TM\.|KT\.|Q\.|TL\.)|^\((?:đã\s+)?ký[^()]{0,40}\)$|^(CHỦ TỊCH|PHÓ CHỦ TỊCH|BỘ TRƯỞNG|THỦ TƯỚNG|GIÁM ĐỐC)\s*$/mu.test(text)) {
    reasons.push("thiếu khối chữ ký");
  }
  if ((text.match(/^Điều\s+\d+[.:]/gmu) ?? []).length < 2) reasons.push("ít hơn 2 điều");
  if (!/^[^\n,]{2,40},\s*ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/mu.test(text)) reasons.push("thiếu dòng địa danh, ngày");
  const effective = /hiệu\s+lực[^\n]{0,80}?(\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4}|kể\s+từ\s+ngày\s+ký|từ\s+ngày\s+ký)/iu;
  if (!effective.test(text)) reasons.push("thiếu ngày hiệu lực xác định");
  return reasons;
}

// Đặc điểm để chọn đa dạng và thống kê.
export function sourceFeatures(text, issuer = "") {
  return {
    table: /^Đơn\s+vị\s+tính/imu.test(text) || (text.match(/^[\d.,\s%]+$/gmu) ?? []).length >= 4,
    appendix: /Phụ\s+lục/iu.test(text),
    recipients: /^Nơi\s+nhận/imu.test(text),
    nested: /^[a-zđ]\)\s/mu.test(text),
    dashes: /^-\s/mu.test(text),
    issuer: String(issuer ?? "").trim() || "không rõ",
  };
}

// Đếm token Qwen2.5 cho danh sách chuỗi (gọi src/count_tokens.py trong .venv).
export function countTokens(texts, root = process.cwd()) {
  if (texts.length === 0) return [];
  const python = process.platform === "win32" ? join(root, ".venv", "Scripts", "python.exe") : join(root, ".venv", "bin", "python");
  if (!existsSync(resolve(root, TOKENIZER_PATH))) {
    throw new Error(`Thiếu ${TOKENIZER_PATH}. Tải: https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct/resolve/main/tokenizer.json`);
  }
  const run = spawnSync(python, ["-I", join(scriptDir, "count_tokens.py"), "--tokenizer", resolve(root, TOKENIZER_PATH)], {
    input: JSON.stringify(texts),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) throw new Error(`Đếm token lỗi: ${run.stderr}`);
  return JSON.parse(run.stdout);
}

function loadPool(root) {
  const pool = [];
  for (const sourceDir of SILVER_SOURCES) {
    const manifest = resolve(root, sourceDir, "manifest.jsonl");
    if (!existsSync(manifest)) continue;
    for (const line of readFileSync(manifest, "utf8").split(/\r?\n/u)) {
      if (line.trim()) pool.push({ ...JSON.parse(line), source_dir: sourceDir.replaceAll("\\", "/") });
    }
  }
  return pool;
}

const listDirs = (path) =>
  existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];

// Chọn đa dạng: lần lượt lấy văn bản làm tăng nhiều nhất các đặc điểm còn hiếm và cơ quan ban hành mới.
export function pickDiverse(candidates, limit) {
  const picked = [];
  const counts = new Map();
  const issuers = new Map();
  const remaining = [...candidates];
  while (picked.length < limit && remaining.length) {
    let best = 0;
    let bestScore = -Infinity;
    remaining.forEach((item, index) => {
      let score = 0;
      for (const key of ["table", "appendix", "recipients", "nested", "dashes"]) {
        if (item.features[key]) score += 1 / (1 + (counts.get(key) ?? 0));
      }
      score += 1.5 / (1 + (issuers.get(item.features.issuer) ?? 0));
      score -= index * 1e-6; // giữ thứ tự ổn định khi bằng điểm
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    });
    const [item] = remaining.splice(best, 1);
    picked.push(item);
    for (const key of ["table", "appendix", "recipients", "nested", "dashes"]) {
      if (item.features[key]) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    issuers.set(item.features.issuer, (issuers.get(item.features.issuer) ?? 0) + 1);
  }
  return picked;
}

export function selectSilverCandidates({ root = process.cwd(), limit = 60 } = {}) {
  const used = new Set([...listDirs(resolve(root, "dataset", "samples")), ...listDirs(resolve(root, SILVER_DIR))]);
  const usedSourceIds = new Set(
    [...listDirs(resolve(root, "dataset", "samples")).map((id) => join("dataset", "samples", id)), ...listDirs(resolve(root, SILVER_DIR)).map((id) => join(SILVER_DIR, id))]
      .map((dir) => resolve(root, dir, "metadata.json"))
      .filter((path) => existsSync(path))
      .map((path) => String(JSON.parse(readFileSync(path, "utf8")).source_id)),
  );
  const rejected = [];
  const eligible = [];
  for (const item of loadPool(root).sort((a, b) => a.sample_id.localeCompare(b.sample_id))) {
    if (used.has(item.sample_id) || usedSourceIds.has(String(item.source_id))) continue;
    const text = readFileSync(resolve(root, item.source_dir, item.clean_text_file), "utf8");
    const reasons = silverEligibility(text);
    if (reasons.length) rejected.push({ sample_id: item.sample_id, reasons });
    else eligible.push({ ...item, text, features: sourceFeatures(text, item.issuer) });
  }
  const tokens = countTokens(eligible.map((item) => item.text), root);
  const fit = [];
  eligible.forEach((item, index) => {
    item.source_tokens = tokens[index];
    if (tokens[index] > TOKEN_LIMITS.maxSourceTokens) {
      rejected.push({ sample_id: item.sample_id, reasons: [`nguồn ${tokens[index]} token > ${TOKEN_LIMITS.maxSourceTokens}`] });
    } else fit.push(item);
  });
  return { picked: pickDiverse(fit, limit), eligible: fit.length, rejected };
}

export function buildSilverMetadata(item) {
  return {
    sample_id: item.sample_id,
    source_id: item.source_id,
    document_type: "quyet_dinh",
    language: "vi",
    source_dataset: item.source_dataset,
    source_page: item.source_page,
    license: item.license,
    input_file: "source.txt",
    silver_file: "silver.json",
    data_quality: "silver",
    note: SILVER_NOTE,
    review_status: "unreviewed",
    usage: "train_only",
    silver_status: "pending",
    source_tokens: item.source_tokens ?? null,
    source_features: item.features ?? null,
    source_metadata: { title: item.title, document_number: item.document_number, issuing_date: item.issuing_date, issuer: item.issuer },
    hf_files: { clean_text: `${item.source_dir ?? "dataset/hf_quyet_dinh"}/${item.clean_text_file}` },
  };
}

export async function prepareSilver({ root = process.cwd(), limit = 60 } = {}) {
  const { picked } = selectSilverCandidates({ root, limit });
  // sample_id phải khớp pattern của schema, nếu không mọi JSON AI trả về sẽ sai schema (đã gặp với "hf2_").
  const badIds = picked.map((item) => item.sample_id).filter((id) => !/^[a-z]{2}_[0-9]{3}$/u.test(id));
  if (badIds.length) throw new Error(`Mã không khớp schema ^[a-z]{2}_[0-9]{3}$: ${badIds.join(", ")}`);
  for (const item of picked) {
    const dir = resolve(root, SILVER_DIR, item.sample_id);
    await mkdir(dir, { recursive: true });
    const sourcePath = join(dir, "source.txt");
    if (!existsSync(sourcePath)) await copyFile(resolve(root, item.source_dir, item.clean_text_file), sourcePath);
    const metadataPath = join(dir, "metadata.json");
    if (!existsSync(metadataPath)) await writeFile(metadataPath, `${JSON.stringify(buildSilverMetadata(item), null, 2)}\n`, "utf8");
  }
  return picked.map((item) => item.sample_id);
}

const readMetadata = (dir) => JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8"));
const writeMetadata = (dir, metadata) => writeFile(join(dir, "metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`, "utf8");

// Gọi extract_with_ai cho từng mẫu chưa xong. Chạy lại được: bỏ qua mẫu đã có silver.json hoặc đã bị loại.
// Lỗi tạm thời của máy chủ AI (quá tải, giới hạn tốc độ, đứt mạng) không phải lỗi của văn bản:
// giữ mẫu lại, chờ rồi thử lại; hết lượt chờ thì dừng cả đợt để không đánh dấu loại hàng loạt.
const TRANSIENT_PROVIDER_ERROR =
  /unexpected status (?:429|50[0-9])|Service Unavailable|Bad Gateway|Gateway Timeout|stream disconnected|error sending request/iu;
export const OUTAGE_WAIT_MINUTES = [1, 2, 5, 10, 15, 30];

export function isTransientProviderError(text) {
  return TRANSIENT_PROVIDER_ERROR.test(String(text ?? ""));
}

function freshCodexStderr(path, sinceMs) {
  if (!existsSync(path) || statSync(path).mtimeMs < sinceMs) return "";
  try {
    return String(JSON.parse(readFileSync(path, "utf8")).stderr_tail ?? "");
  } catch {
    return "";
  }
}

// shard = { index, count }: chạy song song nhiều tiến trình, mỗi tiến trình chỉ lấy mẫu có vị trí % count === index
// (vd. --shard 0/3, --shard 1/3, --shard 2/3) để không hai tiến trình làm trùng một mẫu.
export async function extractSilver({ root = process.cwd(), retryFailed = false, shard = null } = {}) {
  const ids = listDirs(resolve(root, SILVER_DIR)).filter((_, position) => !shard || position % shard.count === shard.index);
  const todo = ids.filter((id) => {
    const dir = resolve(root, SILVER_DIR, id);
    if (existsSync(join(dir, "silver.json"))) return false;
    const status = readMetadata(dir).silver_status ?? "pending";
    return status === "pending" || (retryFailed && status.startsWith("rejected_extract"));
  });
  const results = [];
  for (const [index, id] of todo.entries()) {
    const dir = resolve(root, SILVER_DIR, id);
    const workDir = resolve(root, "work", "silver", id);
    await mkdir(workDir, { recursive: true });
    const output = join(workDir, `${id}.normalized.json`);
    const started = Date.now();
    const diagnostics = join(workDir, `${id}.normalized.codex-diagnostics.json`);
    let run;
    for (let waitIndex = 0; ; waitIndex += 1) {
      const attemptStarted = Date.now();
      run = spawnSync(
        process.execPath,
        [
          resolve(scriptDir, "extract_with_ai.mjs"),
          "--input", join(dir, "source.txt"),
          "--sample-id", id,
          "--output", output,
          "--raw-output", join(workDir, `${id}.raw.json`),
          "--report", join(workDir, `${id}.postprocess.json`),
          "--source-metadata", join(dir, "metadata.json"),
        ],
        { cwd: root, encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024 },
      );
      if (run.status === 0) break;
      if (!isTransientProviderError(`${run.stderr ?? ""}\n${freshCodexStderr(diagnostics, attemptStarted)}`)) break;
      if (waitIndex >= OUTAGE_WAIT_MINUTES.length) {
        const totalMinutes = OUTAGE_WAIT_MINUTES.reduce((sum, minutes) => sum + minutes, 0);
        console.log(`Dừng: máy chủ AI vẫn lỗi tạm thời ở ${id} sau ${totalMinutes} phút chờ. Chạy lại: node src/silver.mjs --extract --retry-failed`);
        process.exitCode = 3;
        return results;
      }
      const minutes = OUTAGE_WAIT_MINUTES[waitIndex];
      console.log(`Chờ ${minutes} phút: máy chủ AI lỗi tạm thời ở ${id} (lần ${waitIndex + 1}/${OUTAGE_WAIT_MINUTES.length})`);
      await sleep(minutes * 60_000);
    }
    const metadata = readMetadata(dir);
    let status;
    if (run.status === 0 && existsSync(output)) {
      await copyFile(output, join(dir, "silver.json"));
      status = "extracted";
      metadata.silver_status = "extracted";
      delete metadata.rejected_reason;
    } else {
      const schemaError = existsSync(join(workDir, `${id}.normalized.schema-errors.json`))
        ? JSON.parse(readFileSync(join(workDir, `${id}.normalized.schema-errors.json`), "utf8"))[0]
        : null;
      status = schemaError ? "rejected_extract_schema" : "rejected_extract_error";
      metadata.silver_status = status;
      metadata.rejected_on = new Date().toISOString().slice(0, 10);
      metadata.rejected_reason = schemaError ? `AI ra JSON sai schema: ${schemaError}` : `lỗi khi gọi AI (exit ${run.status}): ${String(run.stderr).trim().split("\n").pop()?.slice(0, 200)}`;
    }
    await writeMetadata(dir, metadata);
    results.push({ id, status });
    console.log(`[${index + 1}/${todo.length}] ${id}: ${status} (${Math.round((Date.now() - started) / 1000)} giây)`);
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, value] = process.argv.slice(2);
  if (flag === "--select") {
    const { picked, eligible, rejected } = selectSilverCandidates({ limit: Number(value) || 60 });
    console.log(`Đủ điều kiện: ${eligible}; sẽ chọn ${picked.length}: ${picked.map((item) => `${item.sample_id}(${item.source_tokens} tok)`).join(", ")}`);
    const summary = {};
    for (const item of rejected) for (const reason of item.reasons) summary[reason.replace(/\d+ token/u, "N token")] = (summary[reason.replace(/\d+ token/u, "N token")] ?? 0) + 1;
    console.log(`Bị loại ${rejected.length}:`, JSON.stringify(summary));
  } else if (flag === "--prepare") {
    console.log(`Đã chuẩn bị: ${(await prepareSilver({ limit: Number(value) || 60 })).join(", ")}`);
  } else if (flag === "--extract") {
    const argv = process.argv.slice(2);
    const shardArg = argv[argv.indexOf("--shard") + 1];
    const shardMatch = argv.includes("--shard") ? /^(\d+)\/(\d+)$/u.exec(shardArg ?? "") : null;
    if (argv.includes("--shard") && !shardMatch) throw new Error("--shard phải dạng k/n, vd. 0/3");
    const shard = shardMatch ? { index: Number(shardMatch[1]), count: Number(shardMatch[2]) } : null;
    const results = await extractSilver({ retryFailed: argv.includes("--retry-failed"), shard });
    console.log(`Xong: ${results.filter((r) => r.status === "extracted").length}/${results.length} ra JSON hợp lệ schema.`);
  } else if (flag === "--quality") {
    // Không dùng await ở cấp trên cùng: silver_quality_report.mjs import ngược lại file này,
    // chờ ở đây sẽ làm hai module đợi nhau mãi (deadlock).
    import("./silver_quality_report.mjs")
      .then(({ runSilverQuality }) => runSilverQuality())
      .then((report) => console.log(`Đạt ${report.accepted.length}/${report.total}. Báo cáo: dataset/silver/QUALITY.md`))
      .catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
  } else {
    console.error("Cách dùng: node src/silver.mjs --select 60 | --prepare 60 | --extract [--retry-failed] | --quality");
    process.exit(2);
  }
}
