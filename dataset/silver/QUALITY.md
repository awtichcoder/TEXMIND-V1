# Chất lượng dữ liệu silver

Cập nhật: 2026-12-05. Silver = văn bản do AI trích xuất (gpt-6.1-sol qua Codex CLI; một phần do Claude soạn khi máy chủ gpt-6.1-sol lỗi 503), **chưa ai duyệt**, chỉ dùng để train.

- Tổng số mẫu silver: **284**; **đạt: 251**; loại: 33.
- Mẫu đạt theo người tạo: gpt-6.1-sol (Codex CLI): 196; claude-opus-5-5 (Claude Code): 55.
- Ngưỡng độ dài (token Qwen2.5): nguồn ≤ 1950 (lọc trước khi gọi AI), tổng hội thoại (system 125 + nguồn + JSON + 30) ≤ 6000. Lý do: GPU T4 16 GB, Qwen2.5-3B 4-bit khi train tốn bộ nhớ tăng theo độ dài; giữ khoảng trống dưới MAX_SEQ_LEN 8192 của notebook; JSON dài 1,26–2,0 lần nguồn.
- Tổng token của mẫu đạt: nhỏ nhất 1491, trung vị 2585, lớn nhất 4915.

## Tiêu chí kiểm tự động (mọi silver)

1. Hợp lệ JSON Schema.
2. Mọi chuỗi trích từ nguồn (cơ quan, số hiệu, dòng ngày, trích yếu, căn cứ, tiêu đề điều, khoản/điểm, nơi nhận, chữ ký, ô bảng, supersedes, source_text của bất thường) có NGUYÊN VĂN trong nguồn (so sau khi gộp khoảng trắng). Không kiểm trường suy diễn: ngày ISO, id, ghi chú/cảnh báo do AI viết.
3. Mọi dòng nội dung của nguồn có mặt trong JSON (không sót đoạn). Bỏ qua: dòng kẻ, "Nơi nhận:", "QUYẾT ĐỊNH:", dòng viết hoa toàn bộ ở phần đầu (tên cơ quan/quốc hiệu/dòng cơ quan ban hành – schema không lưu riêng).
4. Số điều khớp nguồn; đoạn không số theo quy ước 20/11 (ngay sau khoản có số là con của khoản đó); ký hiệu không dính dấu.
5. Không còn cảnh báo/bất thường lỗi thời về bộ dữ liệu/giấy phép/tên tệp/source_id; bảng đúng hình dạng.
6. Tổng token ≤ ngưỡng ở trên.

Trước khi kiểm, mỗi silver được chuẩn hóa lại từ output gốc của AI bằng normalizer hiện tại (không gọi AI lại).
Bộ kiểm đã chạy trên 16 gold: 0 báo nhầm.

## Lý do loại

- sót dòng nguồn: 62 mẫu
- không nguyên văn: 22 mẫu
- số điều N ≠ nguồn N: 6 mẫu
- không tạo silver: 1 mẫu
- lỗi khi gọi AI (exit N): 1 mẫu
- AI không tìm được ngày hiệu lực cụ thể (effective_from = nul: 1 mẫu
- Nguồn không có địa danh ở dòng ngày (issue_place rỗng) nhưng: 1 mẫu

## Phân bố đặc điểm của mẫu đạt

- Có bảng: 13 (5%)
- Có phụ lục/văn bản kèm theo: 92 (37%)
- Có nơi nhận: 31 (12%)
- Có khoản/điểm lồng nhau: 62 (25%)
- Có gạch đầu dòng: 34 (14%)
- Nguồn không có dòng ký (signed_status = null): 29
- Số cơ quan ban hành khác nhau: 102
- Năm ban hành: 1986: 1, 1989: 1, 1992: 1, 1993: 1, 1995: 1, 1996: 1, 1997: 2, 1998: 3, 1999: 8, 2000: 5, 2001: 9, 2002: 3, 2003: 6, 2004: 2, 2005: 3, 2006: 9, 2007: 5, 2008: 4, 2009: 6, 2010: 3, 2011: 5, 2012: 5, 2013: 7, 2014: 3, 2015: 8, 2016: 5, 2017: 8, 2018: 10, 2019: 10, 2020: 9, 2021: 8, 2022: 13, 2023: 18, 2024: 28, 2025: 29, 2026: 11

## 5 mẫu đạt chọn ngẫu nhiên để người duyệt nhanh

Mục đích: xem máy lọc có bỏ sót lỗi không. Mở `dataset/silver/<mã>/source.txt` cạnh `silver.json`.

- **hg_161** [gpt-6.1-sol (Codex CLI)] – Quyết định số 23/2025/QĐ-UBND Bãi bỏ Quyết định số 24/2023/QĐ-UBND ngày 27/11/2023 của UBND tỉnh về việc ban hành Quy chế tổ chức và hoạt động của Trung tâm Văn hóa - Thể thao cấp xã; Nhà văn hóa - Khu thể thao thôn, làng, khu phố trên địa bàn tỉnh Bắc Ninh (2 điều, 2 khoản/điểm/đoạn, 0 nơi nhận, 0 bảng, 0 phụ lục; 2410 token)
- **hg_326** [gpt-6.1-sol (Codex CLI)] – Quyết định số 5293/QĐ.UB "V/v thu lệ phí Bến xe" (4 điều, 26 khoản/điểm/đoạn, 0 nơi nhận, 0 bảng, 0 phụ lục; 3522 token)
- **hg_233** [gpt-6.1-sol (Codex CLI)] – Quyết định số 21/2025/QĐ-UBND Bãi bỏ một số Quyết định của Ủy ban nhân dân tỉnh Hà Nam ban hành về lĩnh vực Lao động, Người có công và Xã hội (2 điều, 12 khoản/điểm/đoạn, 0 nơi nhận, 0 bảng, 0 phụ lục; 3913 token)
- **hg_511** [gpt-6.1-sol (Codex CLI)] – Quyết định số 1016/QĐ-UBND Về việc bãi bỏ Quyết định số 06/2016/QĐ-UBND ngày 04 tháng 02 năm 2016 của Ủy ban nhân dân tỉnh Đồng Nai về ban hành Quy chế phối hợp thực hiện dịch vụ công trực tuyến giải quyết một số thủ tục đầu tư theo quy định của Luật Đầu tư trên địa bàn tỉnh Đồng Nai (3 điều, 2 khoản/điểm/đoạn, 9 nơi nhận, 0 bảng, 0 phụ lục; 2740 token)
- **hf_092** [gpt-6.1-sol (Codex CLI)] – Quyết định số 106/2001/QĐ-BNN Về việc Ban hành Tiêu chuẩn cây giống cây ăn quả (3 điều, 5 khoản/điểm/đoạn, 0 nơi nhận, 0 bảng, 5 phụ lục; 2074 token)

## Danh sách từng mẫu

| Mã | Trạng thái | Người tạo | Token tổng | Điều | Lý do loại (nếu có) |
|---|---|---|---:|---:|---|
| hf_002 | accepted | gpt-6.1-sol (Codex CLI) | 3460 | 3 |  |
| hf_003 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2695 | 4 | số điều 4 ≠ nguồn 3 |
| hf_006 | accepted | gpt-6.1-sol (Codex CLI) | 2056 | 4 |  |
| hf_009 | accepted | gpt-6.1-sol (Codex CLI) | 2524 | 2 |  |
| hf_011 | accepted | claude-opus-5-5 (Claude Code) | 2216 | 3 |  |
| hf_013 | accepted | gpt-6.1-sol (Codex CLI) | 1982 | 3 |  |
| hf_015 | accepted | claude-opus-5-5 (Claude Code) | 1986 | 4 |  |
| hf_021 | accepted | claude-opus-5-5 (Claude Code) | 2055 | 2 |  |
| hf_022 | accepted | claude-opus-5-5 (Claude Code) | 3040 | 5 |  |
| hf_026 | accepted | claude-opus-5-5 (Claude Code) | 1927 | 4 |  |
| hf_027 | accepted | claude-opus-5-5 (Claude Code) | 1844 | 2 |  |
| hf_035 | accepted | gpt-6.1-sol (Codex CLI) | 2357 | 3 |  |
| hf_036 | accepted | claude-opus-5-5 (Claude Code) | 1789 | 3 |  |
| hf_037 | accepted | claude-opus-5-5 (Claude Code) | 2354 | 3 |  |
| hf_040 | accepted | claude-opus-5-5 (Claude Code) | 1877 | 3 |  |
| hf_047 | accepted | claude-opus-5-5 (Claude Code) | 4530 | 6 |  |
| hf_051 | accepted | claude-opus-5-5 (Claude Code) | 2153 | 2 |  |
| hf_055 | accepted | claude-opus-5-5 (Claude Code) | 1958 | 3 |  |
| hf_057 | accepted | claude-opus-5-5 (Claude Code) | 4562 | 6 |  |
| hf_059 | accepted | claude-opus-5-5 (Claude Code) | 2796 | 5 |  |
| hf_065 | accepted | claude-opus-5-5 (Claude Code) | 1841 | 4 |  |
| hf_076 | accepted | claude-opus-5-5 (Claude Code) | 3402 | 4 |  |
| hf_081 | accepted | claude-opus-5-5 (Claude Code) | 2860 | 3 |  |
| hf_083 | accepted | claude-opus-5-5 (Claude Code) | 2433 | 3 |  |
| hf_085 | accepted | claude-opus-5-5 (Claude Code) | 2456 | 2 |  |
| hf_087 | accepted | claude-opus-5-5 (Claude Code) | 3661 | 3 |  |
| hf_088 | accepted | claude-opus-5-5 (Claude Code) | 2884 | 5 |  |
| hf_090 | accepted | gpt-6.1-sol (Codex CLI) | 2273 | 3 |  |
| hf_092 | accepted | gpt-6.1-sol (Codex CLI) | 2074 | 3 |  |
| hf_105 | accepted | claude-opus-5-5 (Claude Code) | 2295 | 3 |  |
| hf_106 | accepted | gpt-6.1-sol (Codex CLI) | 3012 | 4 |  |
| hf_108 | accepted | claude-opus-5-5 (Claude Code) | 2361 | 3 |  |
| hf_123 | accepted | gpt-6.1-sol (Codex CLI) | 2135 | 3 |  |
| hf_127 | accepted | claude-opus-5-5 (Claude Code) | 2414 | 3 |  |
| hf_128 | accepted | claude-opus-5-5 (Claude Code) | 2327 | 2 |  |
| hf_130 | accepted | claude-opus-5-5 (Claude Code) | 2553 | 2 |  |
| hf_131 | accepted | claude-opus-5-5 (Claude Code) | 3305 | 3 |  |
| hf_133 | accepted | gpt-6.1-sol (Codex CLI) | 2492 | 2 |  |
| hf_135 | accepted | gpt-6.1-sol (Codex CLI) | 1820 | 3 |  |
| hf_138 | accepted | gpt-6.1-sol (Codex CLI) | 1767 | 3 |  |
| hf_139 | accepted | claude-opus-5-5 (Claude Code) | 2892 | 2 |  |
| hf_142 | accepted | gpt-6.1-sol (Codex CLI) | 2485 | 4 |  |
| hf_143 | accepted | gpt-6.1-sol (Codex CLI) | 2208 | 3 |  |
| hf_144 | accepted | claude-opus-5-5 (Claude Code) | 4003 | 5 |  |
| hf_146 | accepted | claude-opus-5-5 (Claude Code) | 2736 | 2 |  |
| hf_149 | accepted | claude-opus-5-5 (Claude Code) | 1701 | 3 |  |
| hf_151 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3622 | 3 | sót dòng nguồn: "Điều 2"; số điều 3 ≠ nguồn 2 |
| hf_152 | accepted | claude-opus-5-5 (Claude Code) | 2764 | 6 |  |
| hf_156 | accepted | claude-opus-5-5 (Claude Code) | 2920 | 3 |  |
| hf_158 | accepted | claude-opus-5-5 (Claude Code) | 1712 | 3 |  |
| hf_161 | accepted | gpt-6.1-sol (Codex CLI) | 1966 | 3 |  |
| hf_163 | accepted | claude-opus-5-5 (Claude Code) | 3296 | 5 |  |
| hf_164 | accepted | claude-opus-5-5 (Claude Code) | 2448 | 3 |  |
| hf_168 | accepted | gpt-6.1-sol (Codex CLI) | 2321 | 2 |  |
| hf_175 | accepted | claude-opus-5-5 (Claude Code) | 1951 | 3 |  |
| hf_189 | accepted | claude-opus-5-5 (Claude Code) | 2636 | 6 |  |
| hf_190 | accepted | claude-opus-5-5 (Claude Code) | 2997 | 4 |  |
| hf_191 | accepted | gpt-6.1-sol (Codex CLI) | 3287 | 5 |  |
| hf_192 | accepted | gpt-6.1-sol (Codex CLI) | 2617 | 5 |  |
| hf_194 | accepted | claude-opus-5-5 (Claude Code) | 2350 | 3 |  |
| hf_203 | accepted | gpt-6.1-sol (Codex CLI) | 1875 | 3 |  |
| hf_205 | rejected_manual | – | – | – | không tạo silver: nguồn kèm Danh mục có khối tiêu đề/ngày/người lập bảng riêng ("PHÒNG TƯ PHÁP", "Người lập bảng", "TRƯỞNG PHÒNG") mà schema không có chỗ chứa |
| hf_213 | accepted | gpt-6.1-sol (Codex CLI) | 2418 | 3 |  |
| hf_230 | accepted | claude-opus-5-5 (Claude Code) | 2073 | 3 |  |
| hf_234 | accepted | gpt-6.1-sol (Codex CLI) | 4123 | 3 |  |
| hf_238 | accepted | claude-opus-5-5 (Claude Code) | 2583 | 3 |  |
| hf_240 | accepted | claude-opus-5-5 (Claude Code) | 2585 | 2 |  |
| hf_243 | accepted | gpt-6.1-sol (Codex CLI) | 3031 | 5 |  |
| hf_246 | accepted | claude-opus-5-5 (Claude Code) | 2799 | 3 |  |
| hf_247 | accepted | claude-opus-5-5 (Claude Code) | 2392 | 2 |  |
| hf_250 | accepted | gpt-6.1-sol (Codex CLI) | 1958 | 3 |  |
| hf_255 | accepted | claude-opus-5-5 (Claude Code) | 3422 | 5 |  |
| hf_259 | accepted | claude-opus-5-5 (Claude Code) | 2337 | 3 |  |
| hf_271 | accepted | claude-opus-5-5 (Claude Code) | 4027 | 3 |  |
| hf_275 | accepted | claude-opus-5-5 (Claude Code) | 1907 | 3 |  |
| hf_279 | accepted | claude-opus-5-5 (Claude Code) | 4308 | 4 |  |
| hf_283 | accepted | claude-opus-5-5 (Claude Code) | 3827 | 7 |  |
| hf_284 | accepted | claude-opus-5-5 (Claude Code) | 3147 | 2 |  |
| hf_291 | accepted | claude-opus-5-5 (Claude Code) | 2867 | 3 |  |
| hf_292 | accepted | claude-opus-5-5 (Claude Code) | 3209 | 3 |  |
| hf_294 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3142 | 3 | sót dòng nguồn: "a, Đối với Phó Chủ tịch Hội cấp tỉnh được hưởng phụ cấp bằng 4,0 lần s"; sót dòng nguồn: "b, Đối với Chánh văn phòng Hội cấp tỉnh và tương đương được hưởng mức "; sót dòng nguồn: "c, Đối với Phó Chủ tịch |
| hf_295 | accepted | claude-opus-5-5 (Claude Code) | 3496 | 4 |  |
| hg_005 | accepted | gpt-6.1-sol (Codex CLI) | 2324 | 3 |  |
| hg_007 | accepted | gpt-6.1-sol (Codex CLI) | 3329 | 2 |  |
| hg_012 | accepted | gpt-6.1-sol (Codex CLI) | 2741 | 5 |  |
| hg_018 | accepted | gpt-6.1-sol (Codex CLI) | 2008 | 3 |  |
| hg_029 | accepted | gpt-6.1-sol (Codex CLI) | 4284 | 2 |  |
| hg_030 | accepted | gpt-6.1-sol (Codex CLI) | 1963 | 4 |  |
| hg_033 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4016 | 2 | không nguyên văn: Điều 1, khoản 1, điểm a, khoản 1 [1] = "‘‘Cơ quan chuyên môn về xây dựng cấp tỉnh:"; không nguyên văn: Điều 1, khoản 1, điểm b, điểm b [b] = "‘‘Dự án đầu tư xây dựng công trình dân dụng và công nghiệp ( |
| hg_037 | accepted | gpt-6.1-sol (Codex CLI) | 2359 | 3 |  |
| hg_041 | accepted | gpt-6.1-sol (Codex CLI) | 2933 | 3 |  |
| hg_042 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2411 | 4 | sót dòng nguồn: "* Các đơn vị có con dấu và tài khoản riêng:"; sót dòng nguồn: "* Các đơn vị có con dấu riêng nhưng không có tài khoản riêng:" |
| hg_043 | accepted | gpt-6.1-sol (Codex CLI) | 2499 | 4 |  |
| hg_044 | accepted | gpt-6.1-sol (Codex CLI) | 2687 | 3 |  |
| hg_045 | accepted | gpt-6.1-sol (Codex CLI) | 2080 | 5 |  |
| hg_046 | accepted | gpt-6.1-sol (Codex CLI) | 2393 | 2 |  |
| hg_049 | accepted | gpt-6.1-sol (Codex CLI) | 2808 | 3 |  |
| hg_050 | accepted | gpt-6.1-sol (Codex CLI) | 2398 | 2 |  |
| hg_051 | accepted | gpt-6.1-sol (Codex CLI) | 1802 | 3 |  |
| hg_054 | accepted | gpt-6.1-sol (Codex CLI) | 3728 | 6 |  |
| hg_055 | accepted | gpt-6.1-sol (Codex CLI) | 4034 | 4 |  |
| hg_057 | accepted | gpt-6.1-sol (Codex CLI) | 3982 | 3 |  |
| hg_059 | accepted | gpt-6.1-sol (Codex CLI) | 2826 | 3 |  |
| hg_066 | accepted | gpt-6.1-sol (Codex CLI) | 2476 | 2 |  |
| hg_068 | accepted | gpt-6.1-sol (Codex CLI) | 2837 | 2 |  |
| hg_070 | accepted | gpt-6.1-sol (Codex CLI) | 3931 | 5 |  |
| hg_071 | accepted | gpt-6.1-sol (Codex CLI) | 2906 | 3 |  |
| hg_075 | accepted | gpt-6.1-sol (Codex CLI) | 3131 | 3 |  |
| hg_077 | accepted | gpt-6.1-sol (Codex CLI) | 4139 | 6 |  |
| hg_086 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3491 | 3 | sót dòng nguồn: "a, Chức năng:"; sót dòng nguồn: "b, Nhiệm vụ:" |
| hg_091 | accepted | gpt-6.1-sol (Codex CLI) | 4666 | 3 |  |
| hg_092 | accepted | gpt-6.1-sol (Codex CLI) | 1983 | 4 |  |
| hg_093 | accepted | gpt-6.1-sol (Codex CLI) | 3404 | 3 |  |
| hg_094 | accepted | gpt-6.1-sol (Codex CLI) | 2873 | 3 |  |
| hg_096 | accepted | gpt-6.1-sol (Codex CLI) | 2002 | 4 |  |
| hg_097 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3267 | 4 | sót dòng nguồn: "Điều 1"; sót dòng nguồn: "Điều 2"; sót dòng nguồn: "CÁC ĐƠN VỊ THÀNH VIÊN HẠCH TOÁN PHỤ THUỘC"; sót dòng nguồn: "CỦA CÔNG TY VẬT LIỆU XÂY DỰNG"; sót dòng nguồn: "(tại thời điểm thành lập)"; số điều 4 ≠ n |
| hg_099 | accepted | gpt-6.1-sol (Codex CLI) | 2249 | 3 |  |
| hg_100 | accepted | gpt-6.1-sol (Codex CLI) | 2089 | 2 |  |
| hg_104 | accepted | gpt-6.1-sol (Codex CLI) | 2948 | 3 |  |
| hg_107 | accepted | gpt-6.1-sol (Codex CLI) | 3190 | 2 |  |
| hg_109 | accepted | gpt-6.1-sol (Codex CLI) | 1500 | 4 |  |
| hg_114 | accepted | gpt-6.1-sol (Codex CLI) | 2331 | 3 |  |
| hg_116 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4443 | 3 | không nguyên văn: Điều 1, khoản 2, khoản 2 [2] = ""Đặt hàng Đối với dịch vụ sự nghiệp công (dịch vụ thu gom vận chuyển v"; không nguyên văn: Điều 1, khoản 3, khoản 1 [1] = ""Đơn vị được giao nhiệm vụ tổ chức thực hiện sả |
| hg_118 | accepted | gpt-6.1-sol (Codex CLI) | 3128 | 3 |  |
| hg_121 | accepted | gpt-6.1-sol (Codex CLI) | 3349 | 7 |  |
| hg_127 | accepted | gpt-6.1-sol (Codex CLI) | 4590 | 3 |  |
| hg_129 | accepted | gpt-6.1-sol (Codex CLI) | 3023 | 3 |  |
| hg_130 | accepted | gpt-6.1-sol (Codex CLI) | 1888 | 3 |  |
| hg_133 | accepted | gpt-6.1-sol (Codex CLI) | 3261 | 7 |  |
| hg_134 | accepted | gpt-6.1-sol (Codex CLI) | 2282 | 3 |  |
| hg_136 | accepted | gpt-6.1-sol (Codex CLI) | 2543 | 5 |  |
| hg_140 | accepted | gpt-6.1-sol (Codex CLI) | 4119 | 4 |  |
| hg_145 | accepted | gpt-6.1-sol (Codex CLI) | 2062 | 3 |  |
| hg_146 | accepted | gpt-6.1-sol (Codex CLI) | 2332 | 3 |  |
| hg_147 | accepted | gpt-6.1-sol (Codex CLI) | 4283 | 6 |  |
| hg_152 | accepted | gpt-6.1-sol (Codex CLI) | 3135 | 3 |  |
| hg_154 | accepted | gpt-6.1-sol (Codex CLI) | 3774 | 2 |  |
| hg_159 | accepted | gpt-6.1-sol (Codex CLI) | 3418 | 3 |  |
| hg_160 | accepted | gpt-6.1-sol (Codex CLI) | 4704 | 2 |  |
| hg_161 | accepted | gpt-6.1-sol (Codex CLI) | 2410 | 2 |  |
| hg_164 | accepted | gpt-6.1-sol (Codex CLI) | 1876 | 3 |  |
| hg_167 | accepted | gpt-6.1-sol (Codex CLI) | 2462 | 2 |  |
| hg_168 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4089 | 5 | không nguyên văn: supersedes[0] = "Một số nội dung tương ứng tại Quy định Quản lý di tích, di vật, cổ vật" |
| hg_169 | accepted | gpt-6.1-sol (Codex CLI) | 1655 | 3 |  |
| hg_172 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3201 | 4 | không nguyên văn: Điều 1, khoản 1, khoản 1 [1] = ""Chủ tịch Ủy ban nhân dân tỉnh quyết định hoặc ủy quyền cho Thủ trưởng"; không nguyên văn: Điều 1, khoản 2, khoản 2 [2] = ""Chủ tịch Ủy ban nhân dân các xã, phường phê du |
| hg_173 | accepted | gpt-6.1-sol (Codex CLI) | 2310 | 3 |  |
| hg_180 | accepted | gpt-6.1-sol (Codex CLI) | 4106 | 4 |  |
| hg_190 | accepted | gpt-6.1-sol (Codex CLI) | 3064 | 5 |  |
| hg_198 | accepted | gpt-6.1-sol (Codex CLI) | 2089 | 3 |  |
| hg_202 | accepted | gpt-6.1-sol (Codex CLI) | 3984 | 3 |  |
| hg_203 | accepted | gpt-6.1-sol (Codex CLI) | 3408 | 4 |  |
| hg_204 | accepted | gpt-6.1-sol (Codex CLI) | 2823 | 2 |  |
| hg_207 | accepted | gpt-6.1-sol (Codex CLI) | 1561 | 2 |  |
| hg_211 | accepted | gpt-6.1-sol (Codex CLI) | 1865 | 3 |  |
| hg_216 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4205 | 2 | không nguyên văn: Điều 1, khoản 1 [-] = ""Thu mua, chế biến: Nông sản, thủy sản, muối."; không nguyên văn: Điều 1, khoản 2, khoản 4 [4] = ""Các Doanh nghiệp thuộc các lĩnh vực khác có sử dụng thường xuyên nhiề"; không ng |
| hg_219 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2855 | 3 | không nguyên văn: supersedes[0] = "Các Điều 14, Điều 15, Điều 16, Điều 17, Điều 18, Điều 19 Quyết định số" |
| hg_220 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2831 | 3 | sót dòng nguồn: "TỈNH LAI CHÂU Độc lập - Tự do - Hạnh phúc" |
| hg_224 | accepted | gpt-6.1-sol (Codex CLI) | 3712 | 3 |  |
| hg_226 | accepted | gpt-6.1-sol (Codex CLI) | 2663 | 2 |  |
| hg_228 | accepted | gpt-6.1-sol (Codex CLI) | 3622 | 3 |  |
| hg_233 | accepted | gpt-6.1-sol (Codex CLI) | 3913 | 2 |  |
| hg_237 | accepted | gpt-6.1-sol (Codex CLI) | 2979 | 3 |  |
| hg_240 | accepted | gpt-6.1-sol (Codex CLI) | 1980 | 3 |  |
| hg_242 | accepted | gpt-6.1-sol (Codex CLI) | 3158 | 5 |  |
| hg_246 | accepted | gpt-6.1-sol (Codex CLI) | 2813 | 3 |  |
| hg_249 | accepted | gpt-6.1-sol (Codex CLI) | 3517 | 5 |  |
| hg_254 | accepted | gpt-6.1-sol (Codex CLI) | 2339 | 3 |  |
| hg_257 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3022 | 4 | không nguyên văn: supersedes[0] = "Toàn bộ Quyết định số 25/2017/QĐ-UBND ngày 28 tháng 4 năm 2017 của Ủy " |
| hg_258 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2812 | 3 | sót dòng nguồn: "a/ Dự án tin học hoá quản lý Nhà nước tại Văn phòng UBND Tỉnh (tiếp th"; sót dòng nguồn: "b/ Dự án tin học hóa tại Văn phòng Tỉnh Ủy . Kinh phí 180 triệu đồng, "; sót dòng nguồn: "c/ Dự án tin học hóa tạ |
| hg_261 | accepted | gpt-6.1-sol (Codex CLI) | 1910 | 3 |  |
| hg_268 | accepted | gpt-6.1-sol (Codex CLI) | 2066 | 3 |  |
| hg_269 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2675 | 3 | sót dòng nguồn: "Nơi nhận: (VBĐT) - Như Điều 3;"; sót dòng nguồn: "CHỦ TỊCH (Đã ký)" |
| hg_277 | accepted | gpt-6.1-sol (Codex CLI) | 2961 | 3 |  |
| hg_279 | accepted | gpt-6.1-sol (Codex CLI) | 1510 | 4 |  |
| hg_288 | accepted | gpt-6.1-sol (Codex CLI) | 4071 | 5 |  |
| hg_290 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3143 | 5 | sót dòng nguồn: "● Phía Đông giáp đường Tô Ngọc Vân, phường Tam Bình."; sót dòng nguồn: "● Phía Tây giáp đường số 11 và tổ 1 khu phố 4, phường Tam Bình."; sót dòng nguồn: "● Phía Nam giáp đường số 10, phường Tam Bình.";  |
| hg_291 | accepted | gpt-6.1-sol (Codex CLI) | 2933 | 3 |  |
| hg_294 | accepted | gpt-6.1-sol (Codex CLI) | 2951 | 3 |  |
| hg_297 | accepted | gpt-6.1-sol (Codex CLI) | 3719 | 4 |  |
| hg_298 | accepted | gpt-6.1-sol (Codex CLI) | 2305 | 3 |  |
| hg_303 | accepted | gpt-6.1-sol (Codex CLI) | 2381 | 4 |  |
| hg_304 | accepted | gpt-6.1-sol (Codex CLI) | 2627 | 2 |  |
| hg_305 | accepted | gpt-6.1-sol (Codex CLI) | 1788 | 4 |  |
| hg_307 | accepted | gpt-6.1-sol (Codex CLI) | 3513 | 3 |  |
| hg_313 | accepted | gpt-6.1-sol (Codex CLI) | 2053 | 3 |  |
| hg_316 | accepted | gpt-6.1-sol (Codex CLI) | 2337 | 2 |  |
| hg_320 | accepted | gpt-6.1-sol (Codex CLI) | 2303 | 3 |  |
| hg_323 | accepted | gpt-6.1-sol (Codex CLI) | 2801 | 2 |  |
| hg_324 | accepted | gpt-6.1-sol (Codex CLI) | 3617 | 3 |  |
| hg_326 | accepted | gpt-6.1-sol (Codex CLI) | 3522 | 4 |  |
| hg_328 | accepted | gpt-6.1-sol (Codex CLI) | 2258 | 3 |  |
| hg_330 | accepted | gpt-6.1-sol (Codex CLI) | 2179 | 2 |  |
| hg_332 | accepted | gpt-6.1-sol (Codex CLI) | 4291 | 4 |  |
| hg_333 | accepted | gpt-6.1-sol (Codex CLI) | 3378 | 4 |  |
| hg_335 | accepted | gpt-6.1-sol (Codex CLI) | 4443 | 3 |  |
| hg_337 | accepted | gpt-6.1-sol (Codex CLI) | 4327 | 3 |  |
| hg_350 | accepted | gpt-6.1-sol (Codex CLI) | 1964 | 2 |  |
| hg_351 | accepted | gpt-6.1-sol (Codex CLI) | 1899 | 3 |  |
| hg_357 | accepted | gpt-6.1-sol (Codex CLI) | 3559 | 3 |  |
| hg_359 | accepted | gpt-6.1-sol (Codex CLI) | 1661 | 3 |  |
| hg_364 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4595 | 4 | không nguyên văn: source_anomalies[2].source_text = "2. 1. 2. 2. 4. 1. 4. 2." |
| hg_368 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2818 | 3 | sót dòng nguồn: "( Đã ký)" |
| hg_370 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3296 | 3 | sót dòng nguồn: "DANH MỤC"; sót dòng nguồn: "VĂN BẢN QUY PHẠM PHÁP LUẬT CỦA ỦY BAN NHÂN DÂN QUẬN GÒ VẤP BAN HÀNH HẾ"; sót dòng nguồn: "(Kèm theo Quyết định số 1370/QĐ-UBND ngày 27 tháng 01 năm 2014 của Chủ" |
| hg_372 | accepted | gpt-6.1-sol (Codex CLI) | 4184 | 4 |  |
| hg_377 | accepted | gpt-6.1-sol (Codex CLI) | 1835 | 3 |  |
| hg_383 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3694 | 3 | sót dòng nguồn: "Điều 1"; số điều 3 ≠ nguồn 2 |
| hg_384 | accepted | gpt-6.1-sol (Codex CLI) | 1674 | 5 |  |
| hg_390 | accepted | gpt-6.1-sol (Codex CLI) | 1913 | 3 |  |
| hg_392 | accepted | gpt-6.1-sol (Codex CLI) | 3551 | 5 |  |
| hg_394 | accepted | gpt-6.1-sol (Codex CLI) | 4517 | 6 |  |
| hg_395 | accepted | gpt-6.1-sol (Codex CLI) | 1970 | 2 |  |
| hg_396 | accepted | gpt-6.1-sol (Codex CLI) | 3511 | 3 |  |
| hg_398 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4346 | 3 | không nguyên văn: Điều 1, khoản 1, điểm c [c] = ""Đối tượng khó khăn khác được hưởng chính sách trợ giúp xã hội trên đị"; sót dòng nguồn: ""c) Đối tượng khó khăn khác được hưởng chính sách trợ giúp xã hội trên" |
| hg_399 | accepted | gpt-6.1-sol (Codex CLI) | 4025 | 8 |  |
| hg_401 | accepted | gpt-6.1-sol (Codex CLI) | 4915 | 5 |  |
| hg_403 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3893 | 5 | sót dòng nguồn: "Điều 2"; số điều 5 ≠ nguồn 4 |
| hg_408 | accepted | gpt-6.1-sol (Codex CLI) | 3793 | 6 |  |
| hg_412 | accepted | gpt-6.1-sol (Codex CLI) | 4198 | 4 |  |
| hg_419 | accepted | gpt-6.1-sol (Codex CLI) | 2797 | 3 |  |
| hg_421 | accepted | gpt-6.1-sol (Codex CLI) | 1723 | 3 |  |
| hg_425 | accepted | gpt-6.1-sol (Codex CLI) | 3860 | 4 |  |
| hg_429 | accepted | gpt-6.1-sol (Codex CLI) | 1952 | 3 |  |
| hg_433 | accepted | gpt-6.1-sol (Codex CLI) | 3447 | 3 |  |
| hg_439 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2961 | 5 | sót dòng nguồn: "Điều 3"; số điều 5 ≠ nguồn 4 |
| hg_440 | accepted | gpt-6.1-sol (Codex CLI) | 2205 | 2 |  |
| hg_449 | accepted | gpt-6.1-sol (Codex CLI) | 3264 | 2 |  |
| hg_453 | accepted | gpt-6.1-sol (Codex CLI) | 3023 | 4 |  |
| hg_455 | accepted | gpt-6.1-sol (Codex CLI) | 2235 | 3 |  |
| hg_456 | accepted | gpt-6.1-sol (Codex CLI) | 2680 | 3 |  |
| hg_459 | accepted | gpt-6.1-sol (Codex CLI) | 4489 | 3 |  |
| hg_472 | accepted | gpt-6.1-sol (Codex CLI) | 2126 | 2 |  |
| hg_475 | accepted | gpt-6.1-sol (Codex CLI) | 1491 | 3 |  |
| hg_477 | accepted | gpt-6.1-sol (Codex CLI) | 4249 | 4 |  |
| hg_480 | accepted | gpt-6.1-sol (Codex CLI) | 3647 | 3 |  |
| hg_491 | accepted | gpt-6.1-sol (Codex CLI) | 3189 | 4 |  |
| hg_494 | accepted | gpt-6.1-sol (Codex CLI) | 2419 | 4 |  |
| hg_499 | accepted | gpt-6.1-sol (Codex CLI) | 1870 | 3 |  |
| hg_502 | accepted | gpt-6.1-sol (Codex CLI) | 1682 | 3 |  |
| hg_508 | accepted | gpt-6.1-sol (Codex CLI) | 2013 | 4 |  |
| hg_511 | accepted | gpt-6.1-sol (Codex CLI) | 2740 | 3 |  |
| hg_514 | accepted | gpt-6.1-sol (Codex CLI) | 3672 | 3 |  |
| hg_515 | accepted | gpt-6.1-sol (Codex CLI) | 2039 | 3 |  |
| hg_517 | accepted | gpt-6.1-sol (Codex CLI) | 3782 | 6 |  |
| hg_519 | accepted | gpt-6.1-sol (Codex CLI) | 1959 | 3 |  |
| hg_520 | accepted | gpt-6.1-sol (Codex CLI) | 3670 | 2 |  |
| hg_523 | accepted | gpt-6.1-sol (Codex CLI) | 4514 | 4 |  |
| hg_533 | accepted | gpt-6.1-sol (Codex CLI) | 2806 | 2 |  |
| hg_536 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3204 | 3 | sót dòng nguồn: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"; sót dòng nguồn: "DANH MỤC"; sót dòng nguồn: "VĂN BẢN QUY PHẠM PHÁP LUẬT CỦA HĐND, UBND TỈNH KON TUM"; sót dòng nguồn: "HẾT HIỆU LỰC MỘT PHẦN NĂM 2016"; sót dòng nguồn |
| hg_538 | accepted | gpt-6.1-sol (Codex CLI) | 2050 | 3 |  |
| hg_549 | accepted | gpt-6.1-sol (Codex CLI) | 4210 | 4 |  |
| hg_552 | accepted | gpt-6.1-sol (Codex CLI) | 3469 | 6 |  |
| hg_554 | accepted | gpt-6.1-sol (Codex CLI) | 2485 | 3 |  |
| hg_555 | accepted | gpt-6.1-sol (Codex CLI) | 1665 | 3 |  |
| hg_556 | accepted | gpt-6.1-sol (Codex CLI) | 2673 | 5 |  |
| hg_561 | accepted | gpt-6.1-sol (Codex CLI) | 2351 | 2 |  |
| hg_564 | accepted | gpt-6.1-sol (Codex CLI) | 1687 | 2 |  |
| hg_566 | accepted | gpt-6.1-sol (Codex CLI) | 1966 | 3 |  |
| hg_567 | rejected_quality | gpt-6.1-sol (Codex CLI) | 3905 | 3 | sót dòng nguồn: "DANH MỤC"; sót dòng nguồn: "BẢI BỎ 03 VĂN BẢN QUY PHẠM PHÁP LUẬT CỦA ỦY BAN NHÂN DÂN TỈNH SÓC TRĂN"; sót dòng nguồn: "(Ban hành kèm theo Quyết định sổ 02 /2017/QĐ-UBND ngày 12 /01/2017 của" |
| hg_572 | accepted | gpt-6.1-sol (Codex CLI) | 2351 | 3 |  |
| hg_576 | rejected_quality | gpt-6.1-sol (Codex CLI) | 4474 | 4 | sót dòng nguồn: "Sonnk.T5.QĐ09" |
| hg_580 | accepted | gpt-6.1-sol (Codex CLI) | 2655 | 3 |  |
| hg_581 | accepted | gpt-6.1-sol (Codex CLI) | 3584 | 3 |  |
| hg_591 | accepted | gpt-6.1-sol (Codex CLI) | 2750 | 5 |  |
| hg_596 | rejected_extract_error | – | – | – | lỗi khi gọi AI (exit 1): Node.js v25.9.0 |
| qd_001 | accepted | gpt-6.1-sol (Codex CLI) | 2125 | 4 |  |
| qd_003 | accepted | gpt-6.1-sol (Codex CLI) | 1805 | 3 |  |
| qd_012 | accepted | gpt-6.1-sol (Codex CLI) | 1886 | 3 |  |
| qd_024 | accepted | gpt-6.1-sol (Codex CLI) | 2384 | 3 |  |
| qd_027 | rejected_schema | – | – | – | AI không tìm được ngày hiệu lực cụ thể (effective_from = null) nhưng schema bắt buộc ngày → sai schema, bỏ. |
| qd_029 | accepted | gpt-6.1-sol (Codex CLI) | 3419 | 3 |  |
| qd_033 | accepted | gpt-6.1-sol (Codex CLI) | 1973 | 2 |  |
| qd_039 | accepted | gpt-6.1-sol (Codex CLI) | 2282 | 3 |  |
| qd_046 | accepted | gpt-6.1-sol (Codex CLI) | 2446 | 3 |  |
| qd_055 | accepted | gpt-6.1-sol (Codex CLI) | 1829 | 4 |  |
| qd_056 | rejected_schema | – | – | – | Nguồn không có địa danh ở dòng ngày (issue_place rỗng) nhưng schema bắt buộc → sai schema, bỏ. |
| qd_059 | accepted | gpt-6.1-sol (Codex CLI) | 3176 | 4 |  |
| qd_061 | accepted | gpt-6.1-sol (Codex CLI) | 4222 | 4 |  |
| qd_062 | accepted | gpt-6.1-sol (Codex CLI) | 4325 | 4 |  |
| qd_064 | accepted | gpt-6.1-sol (Codex CLI) | 1516 | 3 |  |
| qd_070 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2550 | 5 | sót dòng nguồn: "đô thị trực thuộc Sở Xây dựng Bến Tre”" |
| qd_077 | accepted | gpt-6.1-sol (Codex CLI) | 2472 | 3 |  |
| qd_078 | rejected_quality | gpt-6.1-sol (Codex CLI) | 2777 | 3 | không nguyên văn: title.subject = "Không có dòng trích yếu riêng trong nguồn" |
| qd_092 | accepted | gpt-6.1-sol (Codex CLI) | 1819 | 2 |  |
| qd_095 | accepted | gpt-6.1-sol (Codex CLI) | 2276 | 4 |  |
