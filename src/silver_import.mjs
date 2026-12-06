// Nạp silver do người/AI khác soạn sẵn (không gọi máy chủ AI), ví dụ khi máy chủ gpt-6.1-sol bị lỗi 503.
//   node src/silver_import.mjs --by "claude-opus-5-5 (Claude Code)" hf_011 hf_015 ...
// Mỗi mẫu đọc bản thô work/silver/<mã>/<mã>.raw.json, chuẩn hóa bằng normalizer hiện tại, kiểm JSON Schema,
// ghi dataset/silver/<mã>/silver.json + metadata (silver_status=extracted, extracted_by), rồi in kết quả
// kiểm chất lượng (qualityCheck) để biết bản nào cần xem lại. Vẫn là SILVER: chưa người duyệt, chỉ để train.
import { existsSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeExtraction, sourceInfoFromMetadata } from "./normalize_extraction.mjs";
import { SILVER_DIR } from "./silver.mjs";
import { qualityCheck } from "./silver_quality.mjs";
import { validateAgainstSchema } from "./validate_json_schema.mjs";

// Bản soạn gọn (work/silver/<mã>/<mã>.spec.json) → bản thô đầy đủ theo schema. Chỉ phần nội dung lấy từ
// văn bản là do người soạn; khung cố định (schema_version, quality...) được điền ở đây.
//   clause  = [number|null, text, [children...]?]
//   article = [heading, [clauses...], [table_ids...]?]
//   sig     = [authority, delegation|null, position, signed_status|null, signer_name]
export function expandSpec(spec, { sampleId, sourceText }) {
  const lines = String(sourceText).split(/\r?\n/u).map((line) => line.trim());
  const nationalHeading = lines.find((line) => /^CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM$/u.test(line)) ?? "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM";
  const motto = spec.motto ?? lines.find((line) => /^Độc\s+lập\s*[-–—]\s*Tự\s+do/u.test(line));
  const clause = ([number, text, children]) => ({ number, text, ...(children?.length ? { children: children.map(clause) } : {}) });
  const warnings = [...(spec.warnings ?? [])];
  if (spec.sig[3] === null && !warnings.some((w) => /dòng ký|đã ký/iu.test(w))) warnings.push("Nguồn không có dòng ghi trạng thái ký (ví dụ '(Đã ký)').");
  const anomalies = (spec.anomalies ?? []).map(([source_text, note]) => ({ source_text, note }));
  const normalizations = [{ source_text: spec.date_text, normalized_text: spec.date, reason: "Chuẩn hóa ngày ban hành sang định dạng ISO." }];
  if (spec.effective !== spec.date && spec.effective_text) {
    normalizations.push({ source_text: spec.effective_text, normalized_text: spec.effective, reason: "Chuẩn hóa ngày có hiệu lực sang định dạng ISO." });
  }
  return {
    schema_version: "1.0",
    sample_id: sampleId,
    document_type: "quyet_dinh",
    language: "vi",
    template: null,
    source: { source_id: sampleId, dataset: "?", license: "?", input_file: "source.txt", preserve_original_content: true },
    header: {
      issuer: spec.issuer,
      national_heading: nationalHeading,
      motto,
      document_number: spec.doc_no,
      issue_place: spec.place,
      issue_date: spec.date,
      issue_date_text: spec.date_text,
    },
    title: { document_name: spec.name ?? "QUYẾT ĐỊNH", subject: spec.subject },
    legal_bases: spec.bases,
    enactment: spec.enact ?? "QUYẾT ĐỊNH:",
    articles: spec.articles.map(([heading, clauses = [], tables = []], index) => ({
      number: index + 1,
      heading,
      clauses: clauses.map(clause),
      related_table_ids: tables,
    })),
    data_tables: spec.tables ?? [],
    attachments: (spec.attachments ?? []).map(([id, title, source_reference, included_in_source]) => ({ id, title, source_reference, included_in_source })),
    recipients: spec.recipients ?? [],
    signature: { authority: spec.sig[0], delegation: spec.sig[1], position: spec.sig[2], signed_status: spec.sig[3], signer_name: spec.sig[4] },
    legal_effect: {
      effective_from: spec.effective,
      supersedes: spec.supersedes ?? [],
      review_note: "Kết quả chưa được chuyên gia pháp lý kiểm duyệt và không thay thế tư vấn pháp lý.",
    },
    provenance: { normalizations, source_anomalies: anomalies },
    quality: {
      extraction_status: "verified",
      content_status: "source_preserved",
      legal_review_status: "not_expert_reviewed",
      source_consistency: warnings.length || anomalies.length ? "warning" : "passed",
      warnings,
    },
  };
}

export async function importSilver({ root = process.cwd(), ids, extractedBy }) {
  if (!extractedBy) throw new Error("Thiếu --by (ai/công cụ đã soạn bản thô).");
  const schema = JSON.parse(readFileSync(resolve(root, "schemas", "texmind-document.schema.json"), "utf8"));
  const results = [];
  for (const id of ids) {
    const dir = resolve(root, SILVER_DIR, id);
    const rawPath = resolve(root, "work", "silver", id, `${id}.raw.json`);
    if (!existsSync(join(dir, "metadata.json"))) throw new Error(`Không có ${SILVER_DIR}/${id}/metadata.json`);
    const metadata = JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8"));
    const sourceText = readFileSync(join(dir, "source.txt"), "utf8");
    const specPath = resolve(root, "work", "silver", id, `${id}.spec.json`);
    if (existsSync(specPath)) {
      const raw = expandSpec(JSON.parse(readFileSync(specPath, "utf8")), { sampleId: id, sourceText });
      await writeFile(rawPath, `${JSON.stringify(raw, null, 2)}\n`, "utf8");
    }
    if (!existsSync(rawPath)) throw new Error(`Không có bản thô ${rawPath}`);
    const { normalized } = normalizeExtraction(JSON.parse(readFileSync(rawPath, "utf8")), {
      sampleId: id,
      sourceText,
      sourceInfo: sourceInfoFromMetadata(metadata),
    });
    const schemaErrors = validateAgainstSchema(schema, normalized);
    if (schemaErrors.length) {
      results.push({ id, ok: false, problems: schemaErrors.map((e) => `sai schema: ${e}`) });
      continue;
    }
    await writeFile(join(dir, "silver.json"), `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
    const updated = { ...metadata, silver_status: "extracted", extracted_by: extractedBy, extracted_on: new Date().toISOString().slice(0, 10) };
    delete updated.rejected_reason;
    delete updated.rejected_on;
    await writeFile(join(dir, "metadata.json"), `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    const { problems } = qualityCheck({ doc: normalized, sourceText, schema });
    results.push({ id, ok: true, problems });
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const byIndex = argv.indexOf("--by");
  const extractedBy = byIndex >= 0 ? argv[byIndex + 1] : null;
  const ids = argv.filter((_, index) => index !== byIndex && index !== byIndex + 1);
  const results = await importSilver({ ids, extractedBy });
  for (const { id, ok, problems } of results) {
    console.log(`${id}: ${ok ? "đã nạp" : "KHÔNG nạp"}; kiểm chất lượng: ${problems.length ? problems.length + " lỗi" : "đạt"}`);
    for (const problem of problems.slice(0, 8)) console.log(`  - ${problem}`);
  }
}
