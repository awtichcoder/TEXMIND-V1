# HANDOFF – cập nhật 05/12/2026 (giờ VN), phiên Claude Code trên Windows

File này ghi trạng thái để phiên Claude Code tiếp quản. Đọc hết trước khi làm.

## 1. Bối cảnh nhanh

- Thư mục: `C:\CNPM\AI-r1-2026`. 19/11 người dùng yêu cầu tạo nhánh mới: toàn bộ thay đổi đã commit (`e3b493c`) trên nhánh `feature-texmind-codex-samples` và push lên `origin` (GitHub awtichcoder/TEXMIND-V1). Nhánh cũ `feature-texmind` giữ nguyên ở `f2792dd`.
- Push từ Claude Code: `.git/config` có `credential.credentialStore = cache` (không chạy trên Windows) → push bằng `git -c credential.credentialStore=wincredman push ...` (chỉ ghi đè cho lệnh đó, chưa sửa config).
- Provider AI: `https://api.xingchiapi.com/v1`, model `gpt-6.1-sol`, wire API responses, header `x-openai-actor-authorization: local-image-extension`.
- Gọi thẳng `POST /v1/responses` bằng script bị provider từ chối → transport mặc định `OPENAI_TRANSPORT=codex_cli`. **Đường Codex CLI đã chạy được thật (19/11).**
- Codex CLI: máy KHÔNG cài toàn cục; dùng `codex.exe` đi kèm extension VS Code `openai.chatgpt-*` (client tự tìm, bản 0.169.0-alpha.11.1). Có thể ép bằng `OPENAI_CODEX_COMMAND`.
- Python: đã cài Python 3.12.10 (winget, phạm vi user) + `.venv` trong dự án có `python-docx 1.2.0` và `pymupdf` (đổi PDF → ảnh để soát DOCX). Renderer tự dùng `.venv` (hoặc `TEXMIND_PYTHON`).
- Xem DOCX: LibreOffice headless (`C:\Program Files\LibreOffice\program\soffice.exe --headless --convert-to pdf`) chạy tốt. Word COM (automation) bị treo do hộp thoại ẩn → không dùng.
- Template: `TM-QD-001` (có bảng, mẫu qd_066, nay cả qd_082 nháp), `TM-QD-002` (không bảng; qd_021, qd_014, qd_067).

## 0000000. CẬP NHẬT MỚI NHẤT – 06/12/2026 (đã push 2b9c5a2; train LoRA 1.5B lần 1 xong; kết quả chưa commit)

1. 06/12 người dùng cho phép commit + push: commit `2b9c5a2` lên `feature-texmind-codex-samples` (không commit `dataset/hf_quyet_dinh_2`, `_3`: dữ liệu tải thô, tải lại được).
2. Chạy `notebooks/TexMind_LoRA.ipynb` bằng extension Colab trong VS Code (GPU T4, runtime Latest). Unsloth tự ghép mẫu (packing): 259 mẫu → 94 dòng, 282 bước, **train 19 phút**. Loss 0,93 → khoảng 0,05 (giảm đều, không 0/nan).
3. Điểm test Qwen2.5-1.5B LoRA (bộ chấm 2.1, gold do AI duyệt): qd_035 0,987 · qd_072 0,952 · qd_022 0,668 · qd_042 0 · qd_096 0 → **TB 0,5215** (gpt-6.1-sol: 1,0, nhưng gold làm từ output gpt nên không công bằng).
4. qd_042 và qd_096 `failed_parse`: chạm đủ 6144 token vì **lặp vô hạn** (gold chỉ khoảng 9.000 ký tự, output 19–23 nghìn): qd_042 bịa 98 mục `source_anomalies` "khoảng trắng thừa"; qd_096 bịa bảng với header "Nguồn","Nguồn",… Tăng MAX_NEW_TOKENS sẽ KHÔNG chữa được. 97/259 đáp án train có ghi chú "khoảng trắng". qd_022 cấu trúc hỏng (điều lồng sai, khoản recall 5%), 19 lỗi schema; điểm 0,67 đánh giá cao hơn thực tế.
5. `files.download` không chạy trong VS Code. Đã lấy kết quả nhỏ bằng cách in base64 trong notebook rồi giải nén: `runs/2026-12-06_0445_qwen2.5-1.5b-lora_*` + `runs/2026-12-06_0445_predictions_qwen2.5-1.5b-lora.jsonl`; `npm run scoreboard` đã cập nhật. **Adapter LoRA chỉ còn trên Colab** (mất khi tắt runtime; train lại 19 phút).
6. Notebook trên máy đang chứa output của lần chạy (và 1 ô thêm để in base64) → xóa output trước khi commit. `.vscode/settings.json` (gitignore) bật tự lưu 30s để Claude đọc output.
7. Lưu ý quy tắc: không chỉnh prompt/normalizer/dữ liệu chỉ dựa trên lỗi 5 mẫu test; muốn chỉnh cách sinh (vd. repetition_penalty) thì nên thử trên dev trước.
8. Người dùng chọn hướng 1 (thử 3B, KHÔNG đổi dữ liệu): `unsloth/Qwen2.5-3B-Instruct-bnb-4bit`, cùng 259 mẫu, cùng tham số. T4 đủ bộ nhớ; **train 40 phút** (2412 giây), loss 0,91 → khoảng 0,03–0,07. Sinh mỗi mẫu 30–70 giây, **không còn lặp**: độ dài output gần bằng gold.
9. **Điểm test 3B LoRA: qd_072 1,000 · qd_096 0,979 (tolerant 0,991) · qd_042 0,877 · qd_035 0,868 · qd_022 0,847 → TB strict 0,914, tolerant 0,917** (1.5B: 0,52). 0 lỗi schema, trừ qd_022 (2 lỗi). Điểm yếu còn lại là **cấu trúc khoản**: F1 khoản qd_022 0,08 · qd_035 0,54 · qd_042 0,72 · qd_096 0,87; tiêu đề điều qd_042 0,55 · qd_035 0,67. Các trường đầu/cuối văn bản (scalar, căn cứ, nơi nhận) đều đúng.
10. Kết quả 3B: `runs/2026-12-06_0613_qwen2.5-3b-lora_*` + `runs/2026-12-06_0613_predictions_qwen2.5-3b-lora.jsonl`; scoreboard đã cập nhật. **Adapter 3B chỉ còn trên Colab** (`/content/texmind/lora_adapter`); chưa lưu về được (files.download không chạy trong VS Code).
11. Vì `runs/` bị gitignore, bản lưu để commit nằm ở `reports/lora/`: 2 file dự đoán thô (1.5B, 3B) + `score.json` của 10 lần chạy. Notebook: sửa trong `src/build_colab_lora.mjs` rồi `npm run build:colab:lora` (test so notebook với script). Mặc định giờ là **3B**; thêm ô "Bước 12b" in base64 cho người chạy trong VS Code. Bản notebook còn output lần chạy: scratchpad của phiên (không commit). Đã commit + push theo yêu cầu "a" của người dùng 06/12.

## 000000. CẬP NHẬT – 05/12/2026 (silver 251 mẫu đạt; CHƯA commit, CHƯA push, CHƯA train)

Ghi đè số liệu ở mọi mục bên dưới.

1. Người dùng muốn tăng dữ liệu train lên khoảng 200 mẫu. Máy chủ gpt-6.1-sol đã chạy lại (`npm run smoke:codex` passed 05/12), nên đợt này **gpt-6.1-sol làm toàn bộ**, Claude không soạn tay.
2. Tải thêm 600 Quyết định từ cùng bộ HF (CC BY 4.0) vào `dataset/hf_quyet_dinh_3`, mã `hg_*`: `node src/collect_hf_samples.mjs --count 600 --max-chars 7000 --output-dir dataset/hf_quyet_dinh_3 --prefix hg_ --exclude-manifest dataset/hf_quyet_dinh/manifest.jsonl --exclude-manifest dataset/hf_quyet_dinh_2/manifest.jsonl`. Đã thêm thư mục này vào `SILVER_SOURCES` trong `src/silver.mjs`. Sau khi lọc theo điều kiện còn 204 văn bản đủ điều kiện, chuẩn bị hết (`--prepare 170`, rồi `--prepare 60` lấy nốt 34). **Kho nguồn đủ điều kiện hiện đã dùng hết**; muốn thêm phải tải đợt mới.
3. `src/silver.mjs --extract` có thêm `--shard k/n` để chạy song song (đã chạy 3 tiến trình: `--shard 0/3`, `1/3`, `2/3`). Mỗi mẫu mất 30 giây đến 5 phút tùy độ tải máy chủ.
4. Trích xuất: 203/204 ra JSON đúng schema. hg_596 bị `rejected_extract_error` (treo khoảng 95 phút rồi lỗi). Chạy lại bằng `node src/silver.mjs --extract --retry-failed` nếu cần.
5. Máy lọc (`src/silver_quality.mjs`): dòng kẻ trang trí chỉ gồm `*`, `‾`, `~` được bỏ qua như dòng `-----` (trước đây bị báo nhầm "sót dòng").
6. Kết quả `--quality`: **251/284 đạt** (196 gpt-6.1-sol + 55 Claude). Bị loại 33: 29 rejected_quality, 2 rejected_schema, 1 rejected_manual, 1 rejected_extract_error. Lỗi gpt hay gặp: thừa hoặc thiếu một điều khi nguồn có dòng "Điều N" đứng riêng, bỏ sót các dòng "a," / "*" / "●", tự thêm ngoặc kép, và ghi supersedes không nguyên văn. Chi tiết trong `dataset/silver/QUALITY.md`.
7. **`notebooks/data/train.jsonl` = 259 mẫu (8 gold + 251 silver)**; test_inputs vẫn 5 mẫu. Token mỗi mẫu silver: trung bình 2782, trung vị 2585, lớn nhất 4915. Tổng khoảng 0,7 triệu token mỗi epoch, 3 epoch. Thời gian train T4 ước 1–2 giờ cho 1.5B (chưa đo).
8. 5 mẫu silver để người duyệt nhanh (mới): hg_161, hg_326, hg_233, hg_511, hf_092.
9. `npm test` 105/105; `git diff --check` sạch.
10. Hướng dự án người dùng chọn 05/12: **định dạng lại nội dung có sẵn thành văn bản chuẩn** (AI chỉ nhận diện cấu trúc, giữ nguyên văn). Mở rộng dần: Quyết định → Công văn/Thông báo/Tờ trình → đồ án (giai đoạn sau). Chưa làm đồ án trước khi xong LoRA Quyết định. Còn chờ người dùng trả lời: file mẫu trình bày đồ án của trường và hạn chót mới (hạn 30/11 đã qua).
11. Việc tiếp theo (chờ người dùng): (a) "commit và push" lên `feature-texmind-codex-samples`; (b) chạy Colab `notebooks/TexMind_LoRA.ipynb`, mang zip kết quả về để chấm; (c) duyệt 5 mẫu test qd_042, qd_096, qd_035, qd_022, qd_072.

## 00000. CẬP NHẬT – 24/11/2026 (silver 74 mẫu đạt; CHƯA commit, CHƯA push, CHƯA train)

**Cập nhật cuối 24/11 (ghi đè số liệu ở các mục bên dưới):** người dùng để Claude tự chọn quy ước → chốt **"Điều N." đứng riêng (không chữ nào sau số điều) ⇒ `heading = null`, mọi đoạn bên dưới vào `clauses`; số La Mã "Điều I" ⇒ `number = 1`**. Đã sửa: schema (`heading` cho phép null), renderer (in "Điều N." khi heading null – đã thử DOCX hf_022), prompt (thêm 1 dòng quy ước), máy lọc (nhận "Điều I"). Nhờ vậy làm thêm hf_022, hf_291; hf_284 đổi sang heading=null. Các lựa chọn khác của Claude giữ nguyên (sửa/bãi bỏ một phần → supersedes [] + cảnh báo; "sau N ngày" = ngày ký + N; ô gộp ngang/ô trống trong bảng = ""). Kết quả mới: **74/80 đạt** (19 gpt-6.1-sol + 55 Claude), chỉ hf_205 còn `rejected_manual`; **train.jsonl 82 mẫu = 8 gold + 74 silver**; 5 mẫu duyệt nhanh: hf_164, hf_271, hf_194, qd_033, hf_026; `npm test` 105/105.

Việc người dùng giao (20/11): tạm CHƯA train, tăng silver lên 60–80 mẫu, kiểm chất lượng tự động mọi silver, chọn 5 mẫu ngẫu nhiên để người duyệt nhanh, chạy lại export:train. "Chưa cần push".

1. Nguồn: hết văn bản đủ điều kiện trong `dataset/hf_quyet_dinh` → tải thêm 300 Quyết định vào `dataset/hf_quyet_dinh_2/` (HF `th1nhng0/vietnamese-legal-documents`, CC BY 4.0, mã `hf_001…hf_300`; `collect_hf_samples.mjs` có thêm `--output-dir`, `--prefix`, `--exclude-manifest`). Lọc: 82 đạt, 282 loại; chọn 60 văn bản đa dạng nhất.
2. Ngưỡng token (Qwen2.5): nguồn ≤ 1.950 trước khi gọi AI; tổng hội thoại ≤ 6.000 (T4 16 GB, Qwen2.5-3B 4-bit, còn khoảng trống dưới MAX_SEQ_LEN 8.192; JSON ≈ 1,26–2,0 lần nguồn). `src/count_tokens.py` + tokenizer ở `work/tokenizer/` (gitignore).
3. Trích xuất: gpt-6.1-sol qua Codex chỉ làm được 4/60 (hf_002, hf_003, hf_006, hf_013) rồi máy chủ xingchiapi báo **503 Service Unavailable** liên tục 22–23/11 (không phải lỗi code; `silver.mjs --extract` đã có chờ-thử lại cho lỗi tạm thời). 24/11 người dùng đồng ý "tạm thời bạn tự làm": **Claude (claude-opus-5-5) soạn 53 silver còn lại** bằng `src/silver_import.mjs` (bản soạn gọn `work/silver/<mã>/<mã>.spec.json` → JSON đúng schema → normalizer → kiểm chất lượng). Metadata ghi `extracted_by: "claude-opus-5-5 (Claude Code)"`. Vẫn là silver: chưa người duyệt, chỉ để train.
   - 3 văn bản không làm (`silver_status: rejected_manual`, có lý do): hf_022 (Điều 2 không tiêu đề), hf_205 (Danh mục kèm có khối chữ ký riêng), hf_291 ("Điều I" số La Mã + Điều 2 không tiêu đề). → Câu hỏi quy ước cho người dùng: điều không có tiêu đề thì ghi heading thế nào? (hf_284 có "Điều 1." đứng riêng, Claude lấy đoạn kế tiếp làm heading và ghi bất thường.)
   - Một số quyết định của Claude khi soạn (người dùng có thể đổi): sửa đổi/bãi bỏ MỘT PHẦN văn bản khác → `supersedes` = [] + cảnh báo; ngày hiệu lực "sau N ngày kể từ ngày ký" = ngày ký + N; bảng có ô gộp ngang → ô gộp ghi chuỗi rỗng "" (hf_292).
4. Kiểm chất lượng (`node src/silver.mjs --quality`, báo cáo `dataset/silver/QUALITY.md`): **72/80 đạt** (19 gpt-6.1-sol + 53 Claude). Loại 8: hf_003 (thừa 1 điều), qd_070 (sót dòng), qd_078 (bịa trích yếu), qd_027/qd_056 (sai schema từ trước), 3 rejected_manual. Sửa máy lọc: nhận ký hiệu khoản dạng "1/" (`stripMarker`); vẫn 0 báo nhầm trên 16 gold. Sửa lỗi deadlock của `silver.mjs --quality` (import vòng với `silver_quality_report.mjs`). Báo cáo ghi người tạo từng mẫu.
5. 5 mẫu ngẫu nhiên để người duyệt nhanh (hạt giống cố định): hf_164, hf_271, hf_194, hf_027 (Claude) và qd_033 (gpt-6.1-sol).
6. `npm run export:train` → `notebooks/data/train.jsonl` **80 mẫu = 8 gold train + 72 silver**; `test_inputs.jsonl` 5 mẫu test. Không rò rỉ dev/test.
7. `npm test` 104/104, `git diff --check` sạch. Google Docs đã ghi + đọc lại.
8. Việc tiếp theo (chờ người dùng): (a) duyệt nhanh 5 mẫu ở mục 5; (b) trả lời câu hỏi quy ước điều không tiêu đề; (c) cho phép commit/push để Colab clone được; (d) chạy notebook `TexMind_LoRA.ipynb` trên Colab (train). Khi máy chủ gpt-6.1-sol chạy lại, có thể so một vài mẫu Claude với gpt để kiểm chéo.

## 0000. 20/11/2026 (lần 2, đã commit + push theo yêu cầu)

1. Quy ước mới (người dùng chốt): đoạn không số ngay sau khoản có số (trước khoản kế tiếp hoặc cuối điều) là CON (number=null) của khoản đó; đoạn trước khoản số đầu tiên hoặc ở điều không có khoản số giữ cấp điều. Có trong prompt + normalizer (`nestUnnumberedParagraphs`, luật `nest_unnumbered_paragraph_under_preceding_clause`). Quét 16 gold: sửa qd_040 (Điều 2 → khoản 3), qd_096 (Điều 3 → khoản 5), qd_067 (Điều 3 → khoản 3, sửa cả `structured_03.json`), ghi REVIEW.md. Không có gạch đầu dòng/điểm chữ nào nằm ngang hàng khoản.
2. `npm run scoreboard -- --rescore true --renormalize true`: áp normalizer hiện tại lên raw.json của mọi run (không gọi AI; normalized cũ lưu `normalized.previous.json`). Kết quả: test 5/5 = 1.0, dev 3/3 = 1.0 (chỉ rescore không renormalize: qd_096 0.994, qd_067 0.993 vì output cũ trước quy ước). Nhắc lại: điểm test KHÔNG độc lập (gold làm từ output gpt-6.1-sol).
3. Hướng dẫn chạy Colab từng bước: README mục "Hướng dẫn từng bước: chạy TexMind_LoRA.ipynb trên Google Colab".
4. Checklist cho NGƯỜI duyệt 5 mẫu test: mục "## Checklist người duyệt" trong REVIEW.md (8 mục chung + 2–4 mục riêng từ lỗi thật: bỏ địa danh dòng ngày 4/5 mẫu; qd_042 gộp tiêu đề khoản 1 với đoạn sau + mất 1 đoạn, đoạn lặp câu chữ giữa Điều 2–5; qd_096 sai cấp đoạn khoản 5; qd_035 ghi nhầm phụ lục Thông tư; qd_022 supersedes chung chung, chữ ký Thủ tướng, gạch đầu dòng; qd_072 tên phụ lục). Khi người dùng duyệt xong mẫu nào: `npm run samples:mark-human -- --sample <mã> --reviewer "<tên người>" --confirm true` (yêu cầu tick hết checklist người duyệt, tên không phải AI; đổi review_status → human_reviewed, lưu lần duyệt AI ở `previous_reviews`, không sửa gold).
5. `npm test` 100/100, `git diff --check` sạch.

## 000. 20/11/2026 (lần 1)

Môi trường: phiên này PATH thiếu Node → mỗi lệnh thêm `C:\nvm4w\nodejs` vào PATH (PowerShell: `$env:Path = "C:\nvm4w\nodejs;" + $env:Path`; Git Bash: `export PATH="/c/nvm4w/nodejs:$PATH"`). Node vẫn ở `C:\nvm4w\nodejs` (symlink tới `C:\nodejs\nvm\v25.9.0`).

PHẦN 1 – duyệt & promote 10 mẫu mới (người dùng yêu cầu, loại duyệt AI):
1. Claude (AI) duyệt nốt qd_081 (sửa lỗi cấu trúc: điểm a/b/c lồng vào khoản cha; đoạn không số sau "1. Phạm vi điều chỉnh" là con khoản 1), qd_040 (nối trích yếu, xóa cảnh báo lỗi thời), qd_100 và qd_068 (không cần sửa). Ghi chú + checklist trong REVIEW.md. 6 mẫu đã duyệt trước (qd_042, qd_096, qd_035, qd_022, qd_072, qd_082) không đụng.
   - Chỗ để người cân nhắc: qd_040 đoạn "Riêng mức hỗ trợ… 3%" để NGANG HÀNG khoản (giống qd_096), không lồng vào khoản 3.
2. `promote_draft.mjs --review-kind human|ai` (mặc định human). ai → metadata `review_status: "ai_reviewed"`, `status: "gold_ai_reviewed"`, lịch sử "ĐÃ DUYỆT bởi Claude (AI) – chưa có người duyệt". Bảng điểm có cột "Gold duyệt bởi" (người / AI / gold cũ).
3. Đã promote 10 mẫu (ai). Hiện 16 gold: 6 gold cũ + 10 gold AI duyệt. KHÔNG còn draft.
4. Điểm test (5 mẫu, lần chạy gpt-6.1-sol mới nhất, không gọi AI lại): cả 5 = 1.0. KHÔNG phải phép đo độc lập: gold test làm từ chính output các lần chạy này rồi AI duyệt sửa nhẹ. Lần chạy cũ (prompt cũ 09:4x): qd_042 0.955 (ký hiệu dính dấu + bỏ sót đoạn dẫn không số ở Điều 1 khoản 1), qd_035 0.833 (ghi nhầm Phụ lục V của Thông tư là phụ lục), qd_072 strict 0.833 (vị trí phụ lục thiếu dấu phẩy). Bảng trung bình nay chỉ tính lần chạy MỚI NHẤT mỗi (model, mẫu). Không sửa prompt/normalizer theo lỗi mẫu test.
5. Normalizer (lỗi chung, không theo mẫu test): `drop_stale_source_metadata_warning/anomaly` (xóa ghi chú "nguồn không cung cấp bộ dữ liệu/giấy phép/tên tệp/source_id" khi khối source đã điền từ metadata; đã kiểm không khớp nhầm gold nào), `join_line_breaks_in_heading_text` (issuer, subject).
   - Gợi ý chưa làm: luật tự lồng điểm a/b/c vào khoản số đứng trước (lỗi qd_081 – mẫu train).

PHẦN 2 – chuẩn bị LoRA:
6. Silver: `src/silver.mjs` chọn đúng 20 văn bản đủ điều kiện (64 bị loại: thiếu quốc hiệu/số hiệu/chữ ký, quá dài, có Chương...), gpt-6.1-sol trích xuất → **18/20 đạt** (`dataset/silver/<mã>/silver.json`); qd_027 (không có ngày hiệu lực cụ thể) và qd_056 (không có địa danh) sai schema → bỏ, lý do ghi trong metadata (`silver_status: rejected_schema`). Silver = AI tạo, chưa duyệt, chỉ để train.
7. `src/export_training_data.mjs` (`npm run export:train`) → `notebooks/data/train.jsonl` (8 gold train + 18 silver = 26 mẫu, mẫu dài nhất ≈ 6.2k token) và `test_inputs.jsonl` (5 mẫu test, chỉ văn bản nguồn). `assertNoLeak` chặn mã dev/test và văn bản trùng nội dung dev/test; test `tests/training_export.mjs`.
8. `src/score_predictions.mjs`: chấm dự đoán model ngoài bằng đúng chuẩn hóa + bộ chấm pipeline, ghi `runs/<run_id>/`, JSON hỏng = 0 điểm. Notebook `notebooks/TexMind_LoRA.ipynb` (sinh bằng `src/build_colab_lora.mjs`): unsloth Qwen2.5-1.5B 4-bit (+ tùy chọn 3B), LoRA r=16, train_on_responses_only, 3 epoch, sinh 5 dự đoán test, chấm, zip `runs_colab/` tải về. Colab clone nhánh `feature-texmind-codex-samples` (repo công khai → CẦN PUSH trước) hoặc tải `work/texmind_colab_bundle.zip` (`npm run build:colab:lora -- --bundle`, không có .env). Notebook CHƯA chạy thử trên Colab.
9. `npm test` 97/97, `git diff --check` sạch.

Việc tiếp theo: (1) người dùng cho phép commit/push để Colab clone được; (2) chạy notebook trên Colab T4, tải `texmind_lora_results.zip`, chép `runs_colab/*` vào `runs/`, `npm run scoreboard`; (3) người duyệt soát lại 10 gold AI duyệt (đổi sang human bằng cách sửa metadata khi đã duyệt); (4) cân nhắc luật lồng điểm vào khoản; (5) rotate API key.

## 00. Phiên 19/11 (lần 3): người dùng chốt 4 quy ước

Thay đổi sau commit `e3b493c`; đã commit và push tiếp lên nhánh `feature-texmind-codex-samples` (19/11, theo yêu cầu người dùng):

1. (a) Schema `data_tables` tổng quát: `{table_id, title, unit|null, header_rows: [[ô]], rows: [[ô]]}`; ô là chuỗi NGUYÊN VĂN hoặc null (= gộp với ô phía trên); bỏ `money_value`/`group`/`minimum_rent`/`maximum_rent`. `src/data_tables.mjs` (`tableShapeErrors`, `suspiciousNumberCells`). Renderer TM-QD-001 vẽ số cột tự do, gộp dọc ô null, căn lề theo cột, dòng "Đơn vị tính" khi có unit. Normalizer tự thêm `quality.warnings` cho ô nghi gõ sai ("1. 200").
2. (b) `attachments[].source_reference` = "Điều X" / "Điều X, khoản Y" / "Điều X, khoản Y, điểm z". Normalizer: chuẩn hóa định dạng + đổi "Phụ lục N" thành vị trí khi chỉ một khoản/điểm nhắc tới. Prompt: phụ lục của văn bản khác KHÔNG phải attachment (căn cứ mẫu train qd_082).
3. (c) Đoạn không số: nguồn có "-" → number "-", không ký hiệu → null (prompt + normalizer theo dòng nguồn). Renderer in "- ", điểm chữ ở cấp điều in "a)". Gold cũ đã đúng quy ước, không phải sửa.
4. Gold cũ đã chuyển (ghi trong REVIEW.md từng mẫu; bản `dataset/van_ban_hanh_chinh/structured_0{1,2,3,5}.json` sửa giống hệt): qd_066 (bảng mới, tiêu đề cột nguyên văn "Loại Nhà ở xã hội"), qd_021 ("Điều 1"), qd_030 (4 phụ lục "Điều 1, khoản 1, điểm a..d"), qd_067 (12 phụ lục theo vị trí). qd_014, qd_010 không đổi.
5. (d) Split đã áp: test = qd_042, qd_096, qd_035, qd_022, qd_072; dev = qd_021, qd_067, qd_014; train = qd_066, qd_030, qd_010, qd_082, qd_081, qd_100, qd_040, qd_068. Bảng điểm nay dùng split HIỆN TẠI (không dùng split cũ ghi trong pipeline.json) và có thêm bảng dev.
6. Luật chuẩn hóa thêm (căn cứ mẫu train qd_068, qd_100 – không dùng mẫu test): bỏ dấu ở ký hiệu ("a)" → "a"), xóa đoạn null lặp nguyên văn tiêu đề điều, điền khối `source` từ metadata.json (`--source-metadata`, pipeline tự truyền ở chế độ --sample).
7. 10 draft tạo lại bằng gpt-6.1-sol theo quy ước mới, rồi replay từ raw đã lưu (không gọi AI) để áp luật chuẩn hóa mới. Máy kiểm tra: 0 vấn đề (câu chữ nguyên văn, số điều, ký hiệu -/null, vị trí phụ lục, ô bảng). Gợi ý duyệt cụ thể nằm ở mục "Máy kiểm tra sơ bộ" trong REVIEW.md từng mẫu. KHÔNG có gold.json mới.
8. Dev chạy lại bằng AI thật: qd_021 1.0, qd_067 1.0, qd_014 1.0 (strict/tolerant). Test chưa có điểm vì chưa có gold. `npm test` 84/84, `git diff --check` sạch.
9. (lần 4, người dùng chốt) `signature.signed_status` = NGUYÊN VĂN dòng ký trong nguồn (giữ ngoặc, hoa/thường); nguồn không có → null (schema đã cho phép null) + cảnh báo chuẩn "Nguồn không có dòng ký..." trong quality.warnings; renderer không in gì. `legal_effect.supersedes` chỉ gồm văn bản cụ thể (có số hiệu/tên rõ); câu chung chung ("các/những/mọi ... trước đây trái với ...", không có số) → bỏ, KHÔNG cảnh báo. Đã thêm vào prompt + normalizer (`signed_status_verbatim_from_source`, `signed_status_null_when_source_has_no_signed_line`, `warn_missing_signed_line`, `drop_generic_supersedes_without_identifier`) – theo định nghĩa người dùng, không tinh chỉnh theo mẫu test.
   - Soát 6 gold: signed_status đều khớp nguyên văn (qd_067 là "(đã ký)" viết thường), supersedes đều cụ thể → KHÔNG phải sửa gold.
   - Draft đổi (replay từ raw, không gọi AI): qd_081, qd_068 "Đã ký" → "(Đã ký)"; qd_040 → null + cảnh báo (DOCX không in dòng ký); qd_022 supersedes → []. qd_022 còn cảnh báo AI tự viết về Điều 6 → để người duyệt xóa (mẫu test, không thêm luật tự xóa).
   - Kiểm tra 10 draft: 0 vấn đề. `npm test` 86/86, `git diff --check` sạch.
10. Còn chờ người dùng: duyệt 10 draft (gợi ý trong REVIEW.md). Gold cũ có `source.input_file` kiểu cũ ("input_03.txt") trong khi metadata mới là "source.txt" – chưa đổi (không được chấm điểm).
11. Google Docs: vẫn không có công cụ → người dùng dán tay.

## 0. Phiên 19/11 (lần 2)

1. Chạy thật `--sample` qd_014 (test), qd_021 (dev) và chạy lại qd_067. Bộ chấm nâng lên **2.1** (so thêm `header.issue_date_text`).
   - Điểm mới nhất (2.1): qd_067 1.0, qd_014 1.0, qd_021 0.8333. Trung bình gpt-6.1-sol trên test (4 lần chạy, 2 mẫu): 0.9972. Xem `reports/scoreboard.md`.
   - Lỗi lặp lại đã sửa: AI hay bỏ địa danh ở dòng ngày ("ngày 5 tháng 10..." thay vì "Bình Thạnh, ngày 5 tháng 10..."), DOCX in thiếu địa danh mà bộ chấm 2.0 không thấy. Sửa: luật chuẩn hóa `issue_date_text_keeps_place_from_source_line` (chỉ lấy đúng dòng có trong nguồn) + bộ chấm 2.1. Lần chạy lại qd_014 AI vẫn bỏ địa danh và luật đã tự khôi phục.
   - Lỗi còn lại qd_021 (2/2 lần): phụ lục "Quy định ban hành kèm theo" có `source_reference` = "Điều 1" (gold: "Ban hành kèm theo Quyết định này"). Gold cũ KHÔNG thống nhất (qd_030 trỏ vị trí "Điều 1 khoản 1 điểm a") → chờ người dùng chốt quy ước.
   - Soát DOCX bằng ảnh (LibreOffice → PDF → PNG): A4 đúng, không cắt/chồng chữ. Quốc hiệu xuống 2 dòng là cố ý (theo file tham chiếu).
   - `npm run scoreboard -- --rescore true` chấm lại mọi run; bản điểm cũ lưu `score.previous.json`. Lưu ý: `pipeline.json` của run cũ vẫn ghi điểm cũ; bảng điểm ưu tiên `score.json`.
2. 10 mẫu MỚI chưa từng dùng (đợt `dataset/selection/batch_2026-11-19.json`, có lý do chọn + mẫu bị loại): qd_082, qd_042, qd_096, qd_081, qd_035, qd_100, qd_022, qd_040, qd_068, qd_072.
   - Mỗi mẫu có `source.txt` (bản sao nguyên byte clean_text), `metadata.json`, `REVIEW.md` (có mục "Máy kiểm tra sơ bộ"), `draft.json` (nháp gpt-6.1-sol). KHÔNG có gold.json.
   - Loại qd_053, qd_017 (và các mẫu có bảng cũ): text thiếu quốc hiệu/số hiệu/chữ ký → làm gold sẽ phải bịa trường bắt buộc.
   - Máy kiểm tra: mọi câu chữ trong 10 draft đều có nguyên văn trong nguồn, số điều khớp 10/10. Vấn đề cần người duyệt: qd_082 (bảng: AI đổi "1. 200" → "01.200" vì mẫu số tiền của schema; phụ lục VII của Nghị định bị ghi nhầm là attachment), qd_035 (phụ lục V của Thông tư bị ghi nhầm là attachment), qd_022 (đoạn không số dùng "-" thay vì null), qd_100/qd_068 (quy ước source_reference cho quy định ban hành kèm theo).
   - CHƯA sửa prompt cho lỗi "phụ lục của văn bản khác bị ghi là attachment" vì qd_035 thuộc test đề xuất (tránh rò rỉ test). Làm sau khi chốt split, dựa trên mẫu train (qd_082).
   - Đề xuất split (CHƯA áp vào `dataset/splits/`): test = qd_042, qd_096, qd_035, qd_022, qd_072; train = qd_082, qd_081, qd_100, qd_040, qd_068. Gợi ý chuyển qd_067, qd_014 từ test sang dev vì đã thấy khi viết prompt.
3. Script mới: `npm run samples:prepare -- --batch <file>`; `npm run pipeline:e2e -- --sample <mã> --save-draft true` (từ chối nếu đã có draft/gold); `npm run samples:promote -- --sample <mã> --reviewer "<tên>" [--date YYYY-MM-DD] --confirm true` (CHỈ chạy khi người dùng ra lệnh; kiểm tra schema + checklist REVIEW.md đã tick hết; đổi draft.json → gold.json, ghi ngày duyệt vào REVIEW.md và metadata.json).
4. Sửa renderer: bảng chỉ có 3 tiêu đề cột (qd_082) gây `IndexError` → thêm cột "TT". Test 78/78, `git diff --check` sạch.
5. Câu hỏi chờ người dùng: (a) có mở rộng schema `data_tables` cho bảng tổng quát (cột tự do, số tiền không ép dạng dd.ddd) không; (b) quy ước `source_reference` cho quy định ban hành kèm theo; (c) đoạn không số dùng null hay "-"; (d) đồng ý đề xuất split không.
6. Google Docs: phiên Claude Code vẫn KHÔNG có công cụ Google Docs → người dùng dán tay đoạn báo cáo trong chat.

## 2. Đã làm trong phiên 19/11 (Claude Code)

1. Không còn tiến trình cũ (`run_end_to_end.mjs`, `qd067_openai_codex`, `texmind-codex-*`).
2. Smoke test `npm run smoke:codex`: ĐẠT (~15–17 giây, `{"ok": true}`).
   - Lỗi 1: `spawn codex ENOENT` → thêm `resolveCodexCommand()` (biến môi trường → PATH → codex.exe trong extension VS Code).
3. Pipeline qd_067 thật (`work/end_to_end/qd067_openai_codex/`): ĐẠT sau 3 lần sửa schema.
   - Lỗi 2: provider dùng Structured Outputs strict: mọi khóa phải nằm trong `required` (thiếu `children`).
   - Lỗi 3: provider từ chối `type: ["string","null"]` → phải viết `anyOf: [{type}, {type:"null"}]`.
   - Lỗi 4: một số máy chủ đòi mọi nút `enum`/`const` phải có `type`.
   - Provider KHÔNG ổn định: cùng một schema gửi 4 lần thì 3 lần nhận, 1 lần từ chối; có lúc trả `Upstream request failed`.
   - Giải pháp: `src/strict_output_schema.mjs` (`toStrictOutputSchema`, `dropNullOptionals`), extractor ghi `<output>.codex-output-schema.json` cho Codex, sau đó bỏ `null` ở khóa tùy chọn và kiểm tra bằng schema gốc. Thêm `requestCodexCliResponseWithRetry` (gọi lại tối đa `OPENAI_CODEX_ATTEMPTS`=3 lần với lỗi tạm thời) và `OPENAI_CODEX_STREAM_MAX_RETRIES`.
   - Sửa client: khi quá giờ dừng cả cây tiến trình (`taskkill /T`), chờ thoát rồi mới báo lỗi; xóa thư mục tạm có thử lại (trước đó `EBUSY` che mất lỗi gốc).
   - Kết quả: raw/normalized 0 lỗi schema, 0 thay đổi hậu xử lý, template TM-QD-002, DOCX 42 đoạn mở được, manifest `completed`. Điểm so `dataset/samples/qd_067/gold.json`: **strict 1.0, tolerant 1.0** (24/24 khoản). Lưu ý: qd_067 đã được xem khi viết prompt → điểm lạc quan. File điểm: `work/end_to_end/qd067_openai_codex/qd_067.score.json`.
   - `outputs/qd_067.rendered.docx` KHÔNG bị ghi đè.
4. Task 2 xong: `run_end_to_end.mjs --sample <mã>` → `runs/<YYYY-MM-DD>_<HHMM>_<model>_<mã>/` (raw, normalized, postprocess, rendered.docx, score.json, pipeline.json); stage `evaluate` khi có gold; manifest có `sample_id`, `run_id`, `split`, `strict_evaluation.overall_score`, `tolerant_evaluation.overall_score`, ghi chú "output AI không phải gold". `--raw` dùng nhãn `replay`. Hành vi cũ giữ nguyên. `runs/` đã vào `.gitignore`.
5. Task 3 xong: `src/build_scoreboard.mjs` + `npm run scoreboard` → `reports/scoreboard.md` (bảng theo lần chạy + trung bình theo model trên tập test, KHÔNG tính replay). Hàm thuần `renderScoreboard(rows)`.
6. Task 4 xong: `tests/samples_layout.mjs` (10 test), `tests/strict_output_schema.mjs` (4 test), thêm test cho `resolveCodexCommand`, gọi lại, cấu hình retry, `resolvePythonCommand`. Script npm `samples:migrate`, `scoreboard`. README cập nhật.
7. Test: **69/69 đạt**; `git diff --check` sạch.

## 3. Việc tiếp theo (cập nhật 19/11 cuối ngày)

Thứ tự ưu tiên:

1. **Người dùng: rotate API key** (key từng bị dán vào chat), cập nhật `.env`, chạy lại `npm run smoke:codex`.
2. **Người dùng: duyệt 5 mẫu TEST trước** (qd_042, qd_096, qd_035, qd_022, qd_072) – có gold test mới có điểm thật đầu tiên. Mỗi mẫu: mở `source.txt` + `draft.json` + `REVIEW.md` (mục "Máy kiểm tra sơ bộ"), xem DOCX nháp ở `runs/<run_id mới nhất của mẫu>/rendered.docx`; sửa thẳng `draft.json`, tick hết checklist, rồi người dùng ra lệnh: `npm run samples:promote -- --sample <mã> --reviewer "<tên>" --confirm true`.
3. **Claude: chấm test** khi đã có gold: `npm run pipeline:e2e -- --sample <mã>` cho từng mẫu test (gọi gpt-6.1-sol thật), rồi `npm run scoreboard`. Báo điểm + lỗi cụ thể. KHÔNG chỉnh prompt/normalizer dựa trên lỗi mẫu test.
4. **Người dùng: duyệt 5 mẫu TRAIN** (qd_082, qd_081, qd_100, qd_040, qd_068) rồi promote như trên.
5. **22–25/11 – đợt 2:** chọn thêm 5–10 văn bản mới từ `dataset/hf_quyet_dinh` (loại văn bản thiếu quốc hiệu/số hiệu/chữ ký), `npm run samples:prepare -- --batch dataset/selection/<đợt 2>.json`, tạo draft bằng `--save-draft true`, người dùng duyệt 3–4 mẫu/ngày → mục tiêu 15–20 gold. Chỉ sửa prompt/normalizer theo lỗi lặp lại ở dev/train.
6. **26–27/11:** train thử LoRA trên Colab (Qwen 1.5B–3B); test luôn là gold người duyệt.
7. **28–29/11:** người dùng CHƯA trả lời có cần trang demo hay chỉ chạy bằng lệnh → cần hỏi trước khi làm. Viết README + báo cáo.

Việc nhỏ còn treo (không gấp):
- `.git/config` có `credential.credentialStore = cache` (lỗi trên Windows) → người dùng có thể chạy `git config --unset credential.credentialStore`; tới lúc đó Claude push bằng `git -c credential.credentialStore=wincredman push`.
- Bộ chấm chưa chấm `data_tables` (bảng) và `signed_status`/`supersedes` → cân nhắc thêm khi có gold có bảng (qd_066, qd_082).
- Gold cũ có `source.input_file` kiểu cũ ("input_03.txt"), metadata mới là "source.txt" – không ảnh hưởng điểm.
- 2 dòng config Codex bị bỏ qua (`disable_response_storage`, `network_access`) – Codex 0.169 báo "ignored", vô hại.
- Google Docs: từ 22/11/2026 phiên Claude Code ĐÃ có công cụ Google Docs (đọc/ghi) → Claude tự ghi báo cáo vào mục "Lịch sử cập nhật" rồi đọc lại để xác nhận (các ghi chú cũ "người dùng dán tay" ở trên đã lỗi thời).

## 4. Kiểm tra cuối phiên

- `npm test`: **105/105 đạt** (24/11/2026); `git diff --check` sạch. (Mục này và mục 5 bên dưới là trạng thái cũ 19–20/11; trạng thái mới nhất xem mục "00000" ở đầu file.)
- Gold: 6 (qd_010, qd_014, qd_021, qd_030, qd_066, qd_067). Draft chờ duyệt: 10. Điểm dev mới nhất (gpt-6.1-sol): qd_021 1.0, qd_067 1.0, qd_014 1.0. Test: chưa có điểm (chưa có gold). Chi tiết: `reports/scoreboard.md` (`runs/` không lên git).

## 5. Kế hoạch tới 30/11/2026 (người dùng đã đồng ý hướng này)

| Ngày | Việc |
|---|---|
| 19–21/11 | ~~Smoke test + qd_067 thật; sắp lại thư mục; bảng điểm~~ (xong 19/11). Chạy thêm qd_014, qd_021. Nếu provider hỏng hẳn → chuyển sang Qwen trên Colab (notebook đã có). |
| 22–25/11 | AI làm nháp thêm 10–14 mẫu từ `dataset/hf_quyet_dinh`, người dùng duyệt 3–4 mẫu/ngày → 15–20 gold; chấm điểm hàng loạt; sửa prompt theo lỗi lặp lại. |
| 26–27/11 | Train thử LoRA trên Colab (Qwen 1.5B–3B) để học quy trình; có thể dùng dữ liệu "silver" do gpt-6.1-sol tạo cho train, nhưng test luôn là gold người duyệt. |
| 28–29/11 | Trang demo đơn giản (chưa chốt: người dùng chưa trả lời có cần demo hay chỉ chạy bằng lệnh) + README + báo cáo. |
| 30/11 | Dự phòng, tổng kết. |

## 6. Bảo mật

API key từng bị dán vào chat. Nhắc người dùng rotate key sau khi kiểm tra xong. Không đưa key vào prompt cho model. Kiểm tra 19/11: log và file chẩn đoán không có chuỗi dạng token (`sk-…`, `Bearer …`).

## Ý tưởng để sau (người dùng chốt 19/11: CHƯA làm trong đợt này, giữ kế hoạch ban đầu)

Mở rộng đầu vào: nhận file Word đã có nội dung nhưng chưa đúng thể thức hành chính (Nghị định 30/2020/NĐ-CP) và trả về bản chuẩn.
- Bước 0 mới: đọc DOCX (nội dung + định dạng hiện có), sau đó dùng lại pipeline sẵn có (AI → JSON → template → DOCX chuẩn).
- Lỗi trình bày (khổ giấy, lề, font, cỡ chữ, quốc hiệu, số ký hiệu, địa danh/ngày, ký thay...): code kiểm tra và sửa theo luật cố định, không dùng AI.
- Lỗi nội dung/câu chữ (viết hoa, căn cứ...): AI chỉ gợi ý dạng track changes, người quyết định; không tự sửa dữ kiện.
- Dữ liệu chấm: tự làm hỏng các DOCX chuẩn có sẵn để tạo cặp "hỏng → chuẩn" có nhãn lỗi.
