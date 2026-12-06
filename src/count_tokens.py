"""Đếm token bằng tokenizer Qwen2.5 (dùng chung cho bản 1.5B và 3B).

Đọc từ stdin một mảng JSON các chuỗi, in ra mảng JSON số token tương ứng.
Tokenizer: work/tokenizer/qwen2.5_tokenizer.json (tải từ
https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct/resolve/main/tokenizer.json).

    python src/count_tokens.py --tokenizer work/tokenizer/qwen2.5_tokenizer.json < texts.json
"""
import argparse
import json
import sys

from tokenizers import Tokenizer


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--tokenizer", required=True)
    args = parser.parse_args()
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    tokenizer = Tokenizer.from_file(args.tokenizer)
    texts = json.load(sys.stdin)
    counts = [len(encoding.ids) for encoding in tokenizer.encode_batch(texts, add_special_tokens=False)]
    json.dump(counts, sys.stdout)


if __name__ == "__main__":
    main()
