import json
import os
import urllib.request
from datetime import datetime, timezone, timedelta

API_URL = "https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler"
os.makedirs("data", exist_ok=True)

tr_tz = timezone(timedelta(hours=3))
now = datetime.now(tr_tz)
today_str = now.strftime("%Y-%m-%d")
timestamp_str = now.strftime("%d.%m.%Y %H:%M")

try:
    req = urllib.request.Request(API_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=15) as response:
        raw_data = json.loads(response.read().decode("utf-8"))

    output = {
        "son_guncelleme": timestamp_str,
        "kaynak": API_URL,
        "toplam_eczane": len(raw_data),
        "eczaneler": raw_data
    }
    with open("data/guncel.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    history_path = "data/gecmis.json"
    if os.path.exists(history_path):
        with open(history_path, "r", encoding="utf-8") as f:
            history = json.load(f)
    else:
        history = []

    history = [item for item in history if item["tarih"] != today_str]
    history.append({
        "tarih": today_str,
        "sayi": len(raw_data)
    })
    history = sorted(history, key=lambda x: x["tarih"])[-30:]

    with open(history_path, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)

    print(f"Başarılı: {len(raw_data)} eczane kaydedildi ({timestamp_str}).")

except Exception as e:
    print(f"Hata oluştu: {e}")
    exit(1)