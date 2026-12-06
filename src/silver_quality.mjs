// Kiểm tra chất lượng tự động cho một bản JSON TexMind so với văn bản nguồn (dùng cho silver, và để
// hiệu chỉnh trên gold). Trả về danh sách lỗi (rỗng = đạt) và đặc điểm để thống kê.
import { tableShapeErrors } from "./data_tables.mjs";
import { isStaleSourceMetadataNote, nestUnnumberedParagraphs, walkClauses } from "./normalize_extraction.mjs";
import { validateAgainstSchema } from "./validate_json_schema.mjs";

const norm = (value) => String(value ?? "").replace(/\s+/gu, " ").trim();

// Dòng nguồn không có trường tương ứng trong schema (bỏ qua khi kiểm "không sót đoạn").
const IGNORED_SOURCE_LINE = [
  /^[-_=.…*‾~\s‐-―­​-‍﻿]+$/u, // dòng kẻ (-, _, =, *, ‾, ~), gạch ngang Unicode, ký tự ẩn
  /^Nơi\s+(nhận|gửi)\s*:?$/iu,
  /^QUYẾT ĐỊNH:?$/u,
];

// Bỏ ký hiệu đầu dòng để so với text đã tách ký hiệu: "Điều 3.", "1.", "1/", "2. 1.", "1.1.", "a)", "-", "+", "Số:".
const stripMarker = (line) => {
  let text = line
    .replace(/^Điều\s+(\d+|[IVXLC]+)\s*[.:]\s*/u, "")
    .replace(/^Số\s*:\s*/u, "")
    .replace(/^Đơn\s+vị\s+tính\s*:\s*/iu, "");
  for (let round = 0; round < 3; round += 1) {
    text = text.replace(/^(\d+(\s*\.\s*\d+)*\s*[.)\-/]|[a-zđ]\s*[).]|[-–+•])\s*/iu, "");
  }
  return text.trim();
};

// Dòng viết HOA toàn bộ (tên cơ quan, quốc hiệu, "QUYẾT ĐỊNH", dòng cơ quan ban hành trước căn cứ).
const isUpperCaseLine = (line) => /\p{L}/u.test(line) && line === line.toLocaleUpperCase("vi");

// Dòng nguồn được "phủ" nếu xóa hết các chuỗi JSON nằm trong nó thì chỉ còn ký hiệu/dấu câu
// (vd. một dòng chữ ký "KT. CHỦ TỊCH … PHÓ CHỦ TỊCH" được tách thành delegation + position).
function coveredBy(line, strings) {
  let rest = line;
  for (const value of strings) if (value && rest.includes(value)) rest = rest.split(value).join(" ");
  return stripMarker(rest).replace(/[\s.,;:()"“”'‘’\-–/]+/gu, "") === "";
}

// Các chuỗi trích nguyên văn từ nguồn (không gồm trường suy diễn: ngày ISO, id, ghi chú của AI...).
export function verbatimStrings(doc) {
  const items = [];
  const push = (path, value) => {
    if (typeof value === "string" && value.trim()) items.push({ path, value });
  };
  for (const key of ["issuer", "national_heading", "motto", "document_number", "issue_place", "issue_date_text"]) {
    push(`header.${key}`, doc.header?.[key]);
  }
  push("title.document_name", doc.title?.document_name);
  push("title.subject", doc.title?.subject);
  (doc.legal_bases ?? []).forEach((value, index) => push(`legal_bases[${index}]`, value));
  push("enactment", doc.enactment);
  for (const article of doc.articles ?? []) {
    push(`Điều ${article.number}.heading`, article.heading);
    for (const { clause, location } of walkClauses(article.clauses, `Điều ${article.number}`, "")) {
      push(`${location} [${clause.number}]`, clause.text);
    }
  }
  (doc.recipients ?? []).forEach((value, index) => push(`recipients[${index}]`, value));
  for (const key of ["authority", "delegation", "position", "signed_status", "signer_name"]) push(`signature.${key}`, doc.signature?.[key]);
  for (const table of doc.data_tables ?? []) {
    push(`bảng ${table.table_id}.unit`, table.unit);
    [...(table.header_rows ?? []), ...(table.rows ?? [])].forEach((row, r) =>
      (Array.isArray(row) ? row : []).forEach((cell, c) => push(`bảng ${table.table_id}[${r}][${c}]`, cell)),
    );
  }
  (doc.legal_effect?.supersedes ?? []).forEach((value, index) => push(`supersedes[${index}]`, value));
  (doc.provenance?.source_anomalies ?? []).forEach((item, index) => push(`source_anomalies[${index}].source_text`, item?.source_text));
  return items;
}

// Chuỗi có trong nguồn? So sau khi gộp khoảng trắng; tên cơ quan/chức danh có thể nối từ các dòng liền nhau
// bị chen dòng khác (vd. "ỦY BAN NHÂN DÂN" / "TỈNH X" xen "CỘNG HÒA..."): chấp nhận nếu mọi phần là dòng nguồn.
function appearsInSource(value, sourceNorm, sourceLines) {
  const text = norm(value);
  if (sourceNorm.includes(text)) return true;
  // Bất thường liệt kê nhiều đoạn ngăn bằng "; ": từng đoạn phải có nguyên văn.
  if (text.includes("; ") && text.split("; ").every((part) => part && sourceNorm.includes(part))) return true;
  const words = text.split(" ");
  for (let cut = 1; cut < words.length; cut += 1) {
    const left = words.slice(0, cut).join(" ");
    const right = words.slice(cut).join(" ");
    if (sourceLines.has(left) && sourceLines.has(right)) return true;
  }
  return false;
}

export function qualityCheck({ doc, sourceText, schema }) {
  const problems = [];
  const schemaErrors = validateAgainstSchema(schema, doc);
  if (schemaErrors.length) problems.push(`sai schema (${schemaErrors.length} lỗi): ${String(schemaErrors[0]).slice(0, 120)}`);
  if (!doc?.articles) return { problems, features: {} };

  const sourceNorm = norm(sourceText);
  const rawLines = String(sourceText).split(/\r?\n/u).map(norm).filter(Boolean);
  const sourceLines = new Set(rawLines);

  // (a) Mọi chuỗi trích có nguyên văn trong nguồn.
  const strings = verbatimStrings(doc);
  for (const { path, value } of strings) {
    if (!appearsInSource(value, sourceNorm, sourceLines)) problems.push(`không nguyên văn: ${path} = "${norm(value).slice(0, 70)}"`);
  }

  // (b) Mọi dòng nội dung của nguồn có mặt trong JSON (không sót đoạn).
  const haystack = strings.map((item) => norm(item.value));
  const joined = haystack.join("\n");
  const byLength = [...new Set(haystack)].sort((a, b) => b.length - a.length);
  const firstArticle = rawLines.findIndex((line) => /^Điều\s+(\d+|[IVXLC]+)\s*[.:]/u.test(line));
  rawLines.forEach((line, index) => {
    if (IGNORED_SOURCE_LINE.some((pattern) => pattern.test(line))) return;
    // Dòng viết hoa ở phần đầu (trước Điều 1): tên cơ quan/quốc hiệu/dòng cơ quan ban hành – schema không
    // lưu riêng dòng cơ quan ban hành; issuer và quốc hiệu đã được kiểm nguyên văn ở bước (a).
    if (firstArticle >= 0 && index < firstArticle && isUpperCaseLine(line)) return;
    const bare = stripMarker(line);
    if (!bare) return;
    if (joined.includes(line) || joined.includes(bare) || coveredBy(line, byLength)) return;
    problems.push(`sót dòng nguồn: "${line.slice(0, 70)}"`);
  });

  // (c) Số điều khớp nguồn.
  const sourceArticles = (sourceText.match(/^\s*Điều\s+(\d+|[IVXLC]+)\s*[.:]/gmu) ?? []).length;
  if (sourceArticles !== doc.articles.length) problems.push(`số điều ${doc.articles.length} ≠ nguồn ${sourceArticles}`);

  // (d) Đoạn không số theo quy ước 20/11 (không còn đoạn null ngang hàng ngay sau khoản có số).
  const probe = structuredClone(doc.articles);
  const misplaced = nestUnnumberedParagraphs(probe);
  if (misplaced.length) problems.push(`đoạn không số sai cấp: ${misplaced.length} chỗ (vd. Điều ${misplaced[0].article} sau khoản ${misplaced[0].clause})`);

  // (e) Không cảnh báo/bất thường lỗi thời về thông tin nguồn dữ liệu.
  const notes = [...(doc.quality?.warnings ?? []), ...(doc.provenance?.source_anomalies ?? []).map((a) => a?.note)];
  if (notes.some((note) => isStaleSourceMetadataNote(note))) problems.push("còn cảnh báo lỗi thời về bộ dữ liệu/giấy phép/tên tệp");

  // (f) Bảng đúng hình dạng; ký hiệu không dính dấu.
  for (const table of doc.data_tables ?? []) for (const error of tableShapeErrors(table)) problems.push(error);
  const clauses = doc.articles.flatMap((article) => [...walkClauses(article.clauses, "", "")]);
  if (clauses.some(({ clause }) => typeof clause.number === "string" && /[.)]$/u.test(clause.number))) {
    problems.push("ký hiệu khoản/điểm dính dấu '.' hoặc ')'");
  }

  const depth = Math.max(0, ...clauses.map(({ path }) => (path.match(/children/gu) ?? []).length));
  const features = {
    articles: doc.articles.length,
    clauses: clauses.length,
    nested: depth > 0,
    tables: (doc.data_tables ?? []).length,
    attachments: (doc.attachments ?? []).length,
    recipients: (doc.recipients ?? []).length,
    dashes: clauses.some(({ clause }) => clause.number === "-"),
    issuer: norm(doc.header?.issuer),
    year: String(doc.header?.issue_date ?? "").slice(0, 4),
    signed_null: doc.signature?.signed_status === null,
  };
  return { problems, features };
}
