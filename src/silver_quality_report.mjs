// Kiểm chất lượng MỌI silver và ghi dataset/silver/QUALITY.md.
//   node src/silver.mjs --quality
// Với mỗi mẫu đã có silver.json: chuẩn hóa lại từ raw (work/silver/<mã>/<mã>.raw.json) bằng normalizer hiện tại,
// kiểm bằng qualityCheck() + ngưỡng token, ghi metadata.silver_status = "accepted" | "rejected_quality" (kèm lý do).
// Chỉ silver "accepted" được export:train dùng.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { buildUserMessage, LORA_SYSTEM_PROMPT } from "./export_training_data.mjs";
import { normalizeExtraction, sourceInfoFromMetadata } from "./normalize_extraction.mjs";
import { countTokens, SILVER_DIR, TOKEN_LIMITS } from "./silver.mjs";
import { qualityCheck } from "./silver_quality.mjs";

const CHAT_TEMPLATE_OVERHEAD = 30; // thẻ <|im_start|>... của 3 lượt hội thoại (ước lượng dư)

// Chọn ngẫu nhiên có hạt giống cố định (chạy lại vẫn ra cùng kết quả, để đối chiếu).
export function seededSample(items, count, seed = "2026-11-20") {
  let state = [...seed].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const pool = [...items];
  const picked = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
  return picked;
}

export async function runSilverQuality({ root = process.cwd() } = {}) {
  const schema = JSON.parse(readFileSync(resolve(root, "schemas", "texmind-document.schema.json"), "utf8"));
  const silverRoot = resolve(root, SILVER_DIR);
  const ids = readdirSync(silverRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  const rows = [];
  const toCount = [];
  for (const id of ids) {
    const dir = join(silverRoot, id);
    const metadata = JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8"));
    const sourceText = readFileSync(join(dir, "source.txt"), "utf8");
    const silverPath = join(dir, "silver.json");
    if (!existsSync(silverPath)) {
      rows.push({ id, dir, metadata, status: metadata.silver_status ?? "pending", reasons: [metadata.rejected_reason ?? "chưa có silver.json"] });
      continue;
    }
    // Chuẩn hóa lại từ output gốc của AI bằng normalizer hiện tại (không gọi AI).
    let doc = JSON.parse(readFileSync(silverPath, "utf8"));
    const rawPath = resolve(root, "work", "silver", id, `${id}.raw.json`);
    if (existsSync(rawPath)) {
      doc = normalizeExtraction(JSON.parse(readFileSync(rawPath, "utf8")), {
        sampleId: id,
        sourceText,
        sourceInfo: sourceInfoFromMetadata(metadata),
      }).normalized;
      await writeFile(silverPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    }
    const { problems, features } = qualityCheck({ doc, sourceText, schema });
    const row = { id, dir, metadata, doc, sourceText, problems, features };
    rows.push(row);
    toCount.push(row);
  }
  // Đếm token cả hội thoại train: system + user (nguồn) + assistant (JSON viết liền).
  const texts = toCount.flatMap((row) => [buildUserMessage(row.id, row.sourceText), JSON.stringify(row.doc)]);
  const counts = countTokens([LORA_SYSTEM_PROMPT, ...texts], root);
  const systemTokens = counts[0];
  toCount.forEach((row, index) => {
    row.userTokens = counts[1 + 2 * index];
    row.jsonTokens = counts[2 + 2 * index];
    row.totalTokens = systemTokens + row.userTokens + row.jsonTokens + CHAT_TEMPLATE_OVERHEAD;
    if (row.totalTokens > TOKEN_LIMITS.maxTotalTokens) {
      row.problems.push(`tổng ${row.totalTokens} token > ${TOKEN_LIMITS.maxTotalTokens}`);
    }
    row.status = row.problems.length ? "rejected_quality" : "accepted";
    row.reasons = row.problems;
  });
  // Ghi trạng thái vào metadata.
  for (const row of rows) {
    if (!row.doc) continue;
    const metadata = { ...row.metadata, silver_status: row.status, quality_checked_on: new Date().toISOString().slice(0, 10) };
    metadata.total_tokens = row.totalTokens;
    if (row.status === "accepted") delete metadata.rejected_reason;
    else metadata.rejected_reason = row.reasons.join(" | ");
    await writeFile(join(row.dir, "metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`, "utf8");
  }
  const accepted = rows.filter((row) => row.status === "accepted");
  const spotCheck = seededSample(accepted, 5);
  await writeFile(join(silverRoot, "QUALITY.md"), renderQualityReport({ rows, accepted, spotCheck, systemTokens }), "utf8");
  return { total: rows.length, accepted: accepted.map((row) => row.id), spotCheck: spotCheck.map((row) => row.id), rows };
}

const pct = (part, total) => (total ? `${Math.round((100 * part) / total)}%` : "–");

// Ai tạo bản silver: metadata.extracted_by (silver_import.mjs ghi), mặc định là gpt-6.1-sol qua Codex CLI.
const creatorOf = (row) => row.metadata?.extracted_by ?? "gpt-6.1-sol (Codex CLI)";

export function renderQualityReport({ rows, accepted, spotCheck, systemTokens }) {
  const rejected = rows.filter((row) => row.status !== "accepted");
  const reasonCounts = {};
  for (const row of rejected) {
    for (const reason of row.reasons ?? []) {
      const key = reason.replace(/:.*$/u, "").replace(/\d+/gu, "N").slice(0, 60);
      reasonCounts[key] = (reasonCounts[key] ?? 0) + 1;
    }
  }
  const feature = (key) => accepted.filter((row) => row.features?.[key]).length;
  const issuers = {};
  for (const row of accepted) issuers[row.features.issuer] = (issuers[row.features.issuer] ?? 0) + 1;
  const years = {};
  for (const row of accepted) years[row.features.year || "?"] = (years[row.features.year || "?"] ?? 0) + 1;
  const tokens = accepted.map((row) => row.totalTokens).sort((a, b) => a - b);
  const creators = {};
  for (const row of accepted) creators[creatorOf(row)] = (creators[creatorOf(row)] ?? 0) + 1;
  const lines = [
    "# Chất lượng dữ liệu silver",
    "",
    `Cập nhật: ${new Date().toISOString().slice(0, 10)}. Silver = văn bản do AI trích xuất (gpt-6.1-sol qua Codex CLI; một phần do Claude soạn khi máy chủ gpt-6.1-sol lỗi 503), **chưa ai duyệt**, chỉ dùng để train.`,
    "",
    `- Tổng số mẫu silver: **${rows.length}**; **đạt: ${accepted.length}**; loại: ${rejected.length}.`,
    `- Mẫu đạt theo người tạo: ${Object.entries(creators).map(([name, count]) => `${name}: ${count}`).join("; ")}.`,
    `- Ngưỡng độ dài (token Qwen2.5): nguồn ≤ ${TOKEN_LIMITS.maxSourceTokens} (lọc trước khi gọi AI), tổng hội thoại (system ${systemTokens} + nguồn + JSON + ${CHAT_TEMPLATE_OVERHEAD}) ≤ ${TOKEN_LIMITS.maxTotalTokens}. Lý do: GPU T4 16 GB, Qwen2.5-3B 4-bit khi train tốn bộ nhớ tăng theo độ dài; giữ khoảng trống dưới MAX_SEQ_LEN 8192 của notebook; JSON dài 1,26–2,0 lần nguồn.`,
    tokens.length ? `- Tổng token của mẫu đạt: nhỏ nhất ${tokens[0]}, trung vị ${tokens[Math.floor(tokens.length / 2)]}, lớn nhất ${tokens.at(-1)}.` : "",
    "",
    "## Tiêu chí kiểm tự động (mọi silver)",
    "",
    "1. Hợp lệ JSON Schema.",
    "2. Mọi chuỗi trích từ nguồn (cơ quan, số hiệu, dòng ngày, trích yếu, căn cứ, tiêu đề điều, khoản/điểm, nơi nhận, chữ ký, ô bảng, supersedes, source_text của bất thường) có NGUYÊN VĂN trong nguồn (so sau khi gộp khoảng trắng). Không kiểm trường suy diễn: ngày ISO, id, ghi chú/cảnh báo do AI viết.",
    "3. Mọi dòng nội dung của nguồn có mặt trong JSON (không sót đoạn). Bỏ qua: dòng kẻ, \"Nơi nhận:\", \"QUYẾT ĐỊNH:\", dòng viết hoa toàn bộ ở phần đầu (tên cơ quan/quốc hiệu/dòng cơ quan ban hành – schema không lưu riêng).",
    "4. Số điều khớp nguồn; đoạn không số theo quy ước 20/11 (ngay sau khoản có số là con của khoản đó); ký hiệu không dính dấu.",
    "5. Không còn cảnh báo/bất thường lỗi thời về bộ dữ liệu/giấy phép/tên tệp/source_id; bảng đúng hình dạng.",
    "6. Tổng token ≤ ngưỡng ở trên.",
    "",
    "Trước khi kiểm, mỗi silver được chuẩn hóa lại từ output gốc của AI bằng normalizer hiện tại (không gọi AI lại).",
    "Bộ kiểm đã chạy trên 16 gold: 0 báo nhầm.",
    "",
    "## Lý do loại",
    "",
    ...(Object.keys(reasonCounts).length ? Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v} mẫu`) : ["- (không có)"]),
    "",
    "## Phân bố đặc điểm của mẫu đạt",
    "",
    `- Có bảng: ${feature("tables")} (${pct(feature("tables"), accepted.length)})`,
    `- Có phụ lục/văn bản kèm theo: ${feature("attachments")} (${pct(feature("attachments"), accepted.length)})`,
    `- Có nơi nhận: ${accepted.filter((r) => r.features.recipients > 0).length} (${pct(accepted.filter((r) => r.features.recipients > 0).length, accepted.length)})`,
    `- Có khoản/điểm lồng nhau: ${feature("nested")} (${pct(feature("nested"), accepted.length)})`,
    `- Có gạch đầu dòng: ${feature("dashes")} (${pct(feature("dashes"), accepted.length)})`,
    `- Nguồn không có dòng ký (signed_status = null): ${feature("signed_null")}`,
    `- Số cơ quan ban hành khác nhau: ${Object.keys(issuers).length}`,
    `- Năm ban hành: ${Object.entries(years).sort().map(([y, n]) => `${y}: ${n}`).join(", ")}`,
    "",
    "## 5 mẫu đạt chọn ngẫu nhiên để người duyệt nhanh",
    "",
    "Mục đích: xem máy lọc có bỏ sót lỗi không. Mở `dataset/silver/<mã>/source.txt` cạnh `silver.json`.",
    "",
    ...spotCheck.map(
      (row) =>
        `- **${row.id}** [${creatorOf(row)}] – ${row.metadata.source_metadata?.title ?? ""} (${row.features.articles} điều, ${row.features.clauses} khoản/điểm/đoạn, ${row.features.recipients} nơi nhận, ${row.features.tables} bảng, ${row.features.attachments} phụ lục; ${row.totalTokens} token)`,
    ),
    "",
    "## Danh sách từng mẫu",
    "",
    "| Mã | Trạng thái | Người tạo | Token tổng | Điều | Lý do loại (nếu có) |",
    "|---|---|---|---:|---:|---|",
    ...rows.map(
      (row) =>
        `| ${row.id} | ${row.status} | ${row.doc ? creatorOf(row) : "–"} | ${row.totalTokens ?? "–"} | ${row.features?.articles ?? "–"} | ${(row.reasons ?? []).join("; ").replace(/\|/gu, "\\|").slice(0, 220)} |`,
    ),
    "",
  ];
  return lines.join("\n");
}
