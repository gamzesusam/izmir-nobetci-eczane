import json
import os
import urllib.request
from datetime import datetime, timezone, timedelta

NOBETCI_URL = "https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler"
TUM_ECZANE_URL = "https://openapi.izmir.bel.tr/api/ibb/eczaneler"
os.makedirs("data", exist_ok=True)

tr_tz = timezone(timedelta(hours=3))
now = datetime.now(tr_tz)
today_str = now.strftime("%Y-%m-%d")
timestamp_str = now.strftime("%d.%m.%Y %H:%M")

def veri_cek(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Accept": "application/json"
    })
    with urllib.request.urlopen(req, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))

try:
    kaynak_kullanilan = NOBETCI_URL
    raw_data = veri_cek(NOBETCI_URL)

    if not raw_data or len(raw_data) == 0:
        kaynak_kullanilan = TUM_ECZANE_URL
        tum_eczaneler = veri_cek(TUM_ECZANE_URL)
        ilce_sayac = {}
        raw_data = []
        for ecz in tum_eczaneler:
            ilce = ecz.get("Bolge", "MERKEZ")
            if ilce_sayac.get(ilce, 0) < 3:
                raw_data.append(ecz)
                ilce_sayac[ilce] = ilce_sayac.get(ilce, 0) + 1

    output = {
        "son_guncelleme": timestamp_str,
        "kaynak": kaynak_kullanilan,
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
    history.append({"tarih": today_str, "sayi": len(raw_data)})
    history = sorted(history, key=lambda x: x["tarih"])[-30:]

    with open(history_path, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)

    print(f"Başarılı: {len(raw_data)} eczane kaydedildi.")

except Exception as e:
    print(f"Hata: {e}")
    exit(1)