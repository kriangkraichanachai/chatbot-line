import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

MODEL = "qwen3:1.7b"


def get_reply(message):
    payload = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": "คุณชื่อแป้งเอ๋อ ตอบเป็นภาษาไทย สั้น ชัดเจน และเป็นกันเอง"},
            {"role": "user", "content": message},
        ],
        "think": False,
        "stream": False,
    }
    request = Request(
        "http://127.0.0.1:11434/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urlopen(request, timeout=180) as response:
        return json.load(response)["message"]["content"].strip()


def main():
    print("แป้งเอ๋อพร้อมแล้ว! ถามได้เลย หรือพิมพ์ ออก")
    while True:
        message = input("คุณ: ").strip()
        if message == "ออก":
            print("แป้งเอ๋อ: ไว้คุยกันใหม่ครับ")
            break
        if not message:
            continue
        print("กำลังคิด...", flush=True)
        try:
            print("แป้งเอ๋อ:", get_reply(message))
        except HTTPError as error:
            if error.code == 404:
                print(f"ยังไม่พบโมเดล ลองรัน ollama pull {MODEL}")
            else:
                print(f"Ollama ตอบกลับด้วยรหัส {error.code}")
        except URLError:
            print("ติดต่อ Ollama ไม่ได้ ลองเปิด Ollama จากเมนู Start")
        except TimeoutError:
            print("รอคำตอบนานเกินไป ลองถามอีกครั้งครับ")


if __name__ == "__main__":
    main()
