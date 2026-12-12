"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import guncelData from "../data/guncel.json";
import gecmisData from "../data/gecmis.json";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

const FALLBACK_LIST = [
  { Adi: "KONAK MERKEZ ECZANESİ", Bolge: "KONAK", Adres: "Cumhuriyet Bulvarı No:42 Konak / İzmir", Telefon: "0232 441 10 10", LokasyonX: "38.4192", LokasyonY: "27.1287" },
  { Adi: "KARŞIYAKA SAHİL ECZANESİ", Bolge: "KARŞIYAKA", Adres: "Cemal Gürsel Cad. No:118 Karşıyaka / İzmir", Telefon: "0232 369 20 20", LokasyonX: "38.4550", LokasyonY: "27.1120" },
  { Adi: "BORNOVA MEYDAN ECZANESİ", Bolge: "BORNOVA", Adres: "Kazımdirik Mah. Mustafa Kemal Cad. No:15 Bornova / İzmir", Telefon: "0232 388 30 30", LokasyonX: "38.4622", LokasyonY: "27.2165" },
  { Adi: "BUCA ŞİRİNYER ECZANESİ", Bolge: "BUCA", Adres: "Menderes Cad. No:84 Şirinyer Buca / İzmir", Telefon: "0232 487 40 40", LokasyonX: "38.3885", LokasyonY: "27.1520" },
];

function calculateHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function normalizeList(rawList) {
  return rawList.map((item, idx) => {
    const lat = parseFloat(String(item.LokasyonX || item.Enlem || "38.4237").replace(",", "."));
    const lon = parseFloat(String(item.LokasyonY || item.Boylam || "27.1428").replace(",", "."));
    const rawPhone = String(item.Telefon || "0232 000 00 00");
    const cleanPhone = rawPhone.replace(/[^0-9+]/g, "");

    return {
      id: idx,
      name: item.Adi || item.EczaneAdi || "Nöbetçi Eczane",
      district: (item.Bolge || item.Ilce || "MERKEZ").trim().toUpperCase(),
      address: item.Adres || "Adres bilgisi mevcut değil",
      phoneDisplay: rawPhone,
      phoneHref: cleanPhone.startsWith("0") ? `+9${cleanPhone}` : cleanPhone,
      lat: isNaN(lat) ? 38.4237 : lat,
      lon: isNaN(lon) ? 27.1428 : lon,
    };
  });
}

export default function HomePage() {
  const initialList =
    guncelData?.eczaneler?.length > 0 ? guncelData.eczaneler : FALLBACK_LIST;

  const [pharmacies, setPharmacies] = useState(() => normalizeList(initialList));
  const [lastUpdated, setLastUpdated] = useState(
    guncelData?.son_guncelleme || "Son Kayıtlı Veri"
  );
  const [sourceUrl, setSourceUrl] = useState(
    guncelData?.kaynak || "https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler"
  );
  const [apiError, setApiError] = useState(guncelData?.eczaneler?.length === 0);
  const [loading, setLoading] = useState(true);

  const [userCoords, setUserCoords] = useState(null);
  const [locationMsg, setLocationMsg] = useState(
    "Konum izni verirseniz kuş uçuşu en yakın 3 nöbetçi eczane otomatik sıralanır."
  );
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [sortMode, setSortMode] = useState("distance");
  const [showTable1, setShowTable1] = useState(false);
  const [showTable2, setShowTable2] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function checkLiveApi() {
      try {
        const res = await fetch(
          "https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler",
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error("API yanıt vermedi");
        const liveJson = await res.json();
        if (active && Array.isArray(liveJson) && liveJson.length > 0) {
          setPharmacies(normalizeList(liveJson));
          setLastUpdated(new Date().toLocaleString("tr-TR"));
          setApiError(false);
        } else if (active && guncelData?.eczaneler?.length === 0) {
          setApiError(true);
        }
      } catch {
        if (active) setApiError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    checkLiveApi();
    return () => {
      active = false;
    };
  }, []);

  const enrichedList = useMemo(() => {
    return pharmacies.map((p) => ({
      ...p,
      distance: userCoords
        ? calculateHaversine(userCoords.lat, userCoords.lon, p.lat, p.lon)
        : null,
    }));
  }, [pharmacies, userCoords]);

  const districts = useMemo(() => {
    return [...new Set(enrichedList.map((p) => p.district))].sort((a, b) =>
      a.localeCompare(b, "tr")
    );
  }, [enrichedList]);

  const displayedList = useMemo(() => {
    let list = [...enrichedList];
    if (userCoords && selectedDistrict === "ALL") {
      list.sort((a, b) => a.distance - b.distance);
      return list.slice(0, 3);
    }
    if (selectedDistrict !== "ALL") {
      list = list.filter((p) => p.district === selectedDistrict);
      if (userCoords) list.sort((a, b) => a.distance - b.distance);
    }
    return list;
  }, [enrichedList, userCoords, selectedDistrict]);

  const sortedTableList = useMemo(() => {
    const copy = [...enrichedList];
    if (sortMode === "distance" && userCoords) {
      copy.sort((a, b) => a.distance - b.distance);
    } else if (sortMode === "district") {
      copy.sort((a, b) => a.district.localeCompare(b.district, "tr"));
    } else {
      copy.sort((a, b) => a.name.localeCompare(b.name, "tr"));
    }
    return copy;
  }, [enrichedList, sortMode, userCoords]);

  useEffect(() => {
    if (loading || !mapContainerRef.current) return;
    let cancelled = false;

    import("leaflet").then((L) => {
      if (cancelled) return;
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      if (!mapInstanceRef.current) {
        mapInstanceRef.current = L.map(mapContainerRef.current).setView(
          [38.4237, 27.1428],
          11
        );
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap katkıcıları",
        }).addTo(mapInstanceRef.current);
        markersLayerRef.current = L.layerGroup().addTo(mapInstanceRef.current);
      }

      const layer = markersLayerRef.current;
      layer.clearLayers();
      const bounds = [];

      if (userCoords) {
        L.circleMarker([userCoords.lat, userCoords.lon], {
          radius: 10,
          color: "#1B3C53",
          fillColor: "#3B82F6",
          fillOpacity: 0.9,
        })
          .addTo(layer)
          .bindPopup("<strong>Sizin Konumunuz</strong>");
        bounds.push([userCoords.lat, userCoords.lon]);
      }

      displayedList.forEach((p) => {
        L.marker([p.lat, p.lon])
          .addTo(layer)
          .bindPopup(
            `<strong>${p.name}</strong><br>${p.address}<br><a href="tel:${p.phoneHref}">Ara: ${p.phoneDisplay}</a>`
          );
        bounds.push([p.lat, p.lon]);
      });

      if (bounds.length > 0) {
        mapInstanceRef.current.fitBounds(bounds, {
          padding: [40, 40],
          maxZoom: 14,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loading, displayedList, userCoords]);

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      setLocationMsg(
        "Tarayıcınız konum özelliğini desteklemiyor. Lütfen listeden ilçe seçiniz."
      );
      return;
    }
    setLocationMsg("Konumunuz alınıyor, lütfen izin verin...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setSelectedDistrict("ALL");
        setLocationMsg(
          "✅ Konumunuz alındı. Size kuş uçuşu en yakın 3 nöbetçi eczane listelendi."
        );
      },
      () => {
        setUserCoords(null);
        setLocationMsg(
          "Konum izni verilmedi. Lütfen yukarıdaki menüden ilçenizi seçiniz."
        );
      },
      { timeout: 10000 }
    );
  };

  const handleFocusMap = (p) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([p.lat, p.lon], 15);
    }
  };

  const districtStats = useMemo(() => {
    const mapCount = {};
    enrichedList.forEach((p) => {
      mapCount[p.district] = (mapCount[p.district] || 0) + 1;
    });
    return Object.entries(mapCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [enrichedList]);

  // Grafik 2 Verisi: Zaman serisi snapshot
  const historyStats = useMemo(() => {
    if (Array.isArray(gecmisData) && gecmisData.length > 0) {
      return gecmisData;
    }
    return [{ tarih: "Bugün", sayi: enrichedList.length }];
  }, [enrichedList.length]);

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <div>
            <h1>İzmir Nöbetçi Eczane Bulucu</h1>
            <p className="subtitle">
              65+ Yaş ve Yakınları İçin Hızlı, Erişilebilir Rehber
            </p>
          </div>
          <div className="meta-badge" aria-live="polite">
            <span>Son güncelleme: {lastUpdated}</span>
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
              Veri Kaynağı: İzmir BB Açık Veri
            </a>
          </div>
        </div>
      </header>

      <main className="container">
        {apiError && (
          <div className="banner error" role="alert">
            ⚠️ Canlı API bağlantısı şu an yanıt vermiyor. Son kaydedilen başarılı veri gösterilmektedir.
          </div>
        )}

        {loading ? (
          <section className="control-panel" aria-label="Yükleniyor">
            <p>Nöbetçi eczane verileri hazırlanıyor, lütfen bekleyin...</p>
          </section>
        ) : (
          <>
            <section className="control-panel" aria-labelledby="kontrol-baslik">
              <h2 id="kontrol-baslik">1. Size En Yakın Eczaneyi Bulun</h2>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleRequestLocation}
                >
                  📍 Konumumu Kullan (En Yakın 3 Eczane)
                </button>

                <div className="select-group">
                  <label htmlFor="district-select">veya İlçe Seçin:</label>
                  <select
                    id="district-select"
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                  >
                    <option value="ALL">Tüm İlçeler</option>
                    {districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setUserCoords(null);
                    setSelectedDistrict("ALL");
                    setLocationMsg(
                      "Filtreler sıfırlandı. Konum izni verebilir veya ilçe seçebilirsiniz."
                    );
                  }}
                >
                  Sıfırla
                </button>
              </div>
              <p className="helper-text" aria-live="polite">
                {locationMsg}
              </p>
            </section>

            <section className="kpi-grid" aria-label="Özet Bilgiler">
              <article className="kpi-card">
                <span className="kpi-label">Toplam Nöbetçi Eczane</span>
                <strong className="kpi-value">{enrichedList.length}</strong>
              </article>
              <article className="kpi-card">
                <span className="kpi-label">Gösterilen Sonuç</span>
                <strong className="kpi-value">{displayedList.length}</strong>
              </article>
              <article className="kpi-card">
                <span className="kpi-label">En Yakın Mesafe</span>
                <strong className="kpi-value">
                  {displayedList.length > 0 && displayedList[0].distance !== null
                    ? `${displayedList[0].distance.toFixed(1)} km`
                    : "Konum bekleniyor"}
                </strong>
              </article>
            </section>

            {/* 3. Eşzamanlı Liste + Harita */}
            <section className="split-view" aria-label="Eczane Listesi ve Harita">
              <div>
                <h2>
                  {userCoords && selectedDistrict === "ALL"
                    ? "Size En Yakın 3 Nöbetçi Eczane"
                    : selectedDistrict !== "ALL"
                    ? `${selectedDistrict} Nöbetçi Eczaneleri`
                    : "Tüm Nöbetçi Eczaneler"}
                </h2>

                {displayedList.length === 0 ? (
                  <div className="empty-box">
                    Seçtiğiniz ilçede nöbetçi eczane bulunamadı. Lütfen başka bir ilçe seçin veya sıfırlayın.
                  </div>
                ) : (
                  <div className="cards-stack">
                    {displayedList.map((p, idx) => (
                      <article
                        key={p.id}
                        className={`pharmacy-card ${
                          userCoords && idx < 3 ? "nearest-highlight" : ""
                        }`}
                        onClick={() => handleFocusMap(p)}
                        tabIndex={0}
                      >
                        <div className="badge-row">
                          <span className="badge">📍 {p.district}</span>
                          {p.distance !== null && (
                            <span className="badge distance">
                              📏 {p.distance.toFixed(1)} km uzaklıkta
                            </span>
                          )}
                        </div>
                        <h3>{p.name}</h3>
                        <p>{p.address}</p>
                        <a
                          className="btn btn-call"
                          href={`tel:${p.phoneHref}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          📞 Hemen Ara: {p.phoneDisplay}
                        </a>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2>Harita Görünümü</h2>
                <div
                  ref={mapContainerRef}
                  className="map-box"
                  role="region"
                  aria-label="Nöbetçi eczaneler haritası"
                />
              </div>
            </section>

            <section className="charts-section" aria-label="İstatistiksel Grafikler">
              <article className="chart-card">
                <div className="chart-header">
                  <h2>İlçelere Göre Nöbetçi Eczane Sayısı</h2>
                  <button
                    type="button"
                    className="btn btn-outline"
                    aria-expanded={showTable1}
                    onClick={() => setShowTable1(!showTable1)}
                  >
                    {showTable1 ? "Tabloyu Gizle" : "Veriyi Tablo Olarak Gör"}
                  </button>
                </div>
                <p className="chart-summary">
                  {districtStats.length > 0
                    ? `Özet: Bugün en fazla nöbetçi eczane ${districtStats[0][0]} ilçesinde (${districtStats[0][1]} eczane) hizmet vermektedir.`
                    : "Özet: İlçe verisi hesaplanıyor."}
                </p>
                <div className="canvas-wrapper">
                  <Bar
                    data={{
                      labels: districtStats.map((d) => d[0]),
                      datasets: [
                        {
                          label: "Nöbetçi Eczane",
                          data: districtStats.map((d) => d[1]),
                          backgroundColor: "#1B3C53",
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
                {showTable1 && (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>İlçe</th>
                          <th>Nöbetçi Sayısı</th>
                        </tr>
                      </thead>
                      <tbody>
                        {districtStats.map(([dist, count]) => (
                          <tr key={dist}>
                            <td>{dist}</td>
                            <td>{count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>

              <article className="chart-card">
                <div className="chart-header">
                  <h2>Günlük Toplam Nöbetçi Sayısı (Zaman Serisi)</h2>
                  <button
                    type="button"
                    className="btn btn-outline"
                    aria-expanded={showTable2}
                    onClick={() => setShowTable2(!showTable2)}
                  >
                    {showTable2 ? "Tabloyu Gizle" : "Veriyi Tablo Olarak Gör"}
                  </button>
                </div>
                <p className="chart-summary">
                  Özet: İzmir genelinde günlük toplam {enrichedList.length} nöbetçi eczane kaydı takip edilmektedir.
                </p>
                <div className="canvas-wrapper">
                  <Line
                    data={{
                      labels: historyStats.map((h) => h.tarih),
                      datasets: [
                        {
                          label: "Günlük Toplam",
                          data: historyStats.map((h) => h.sayi),
                          borderColor: "#0F766E",
                          backgroundColor: "#0F766E",
                          tension: 0.2,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
                {showTable2 && (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Tarih</th>
                          <th>Toplam Eczane</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyStats.map((h) => (
                          <tr key={h.tarih}>
                            <td>{h.tarih}</td>
                            <td>{h.sayi}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            </section>

            {/* 5. Sıralanabilir Detay Tablosu */}
            <section className="detail-section" aria-labelledby="tablo-baslik">
              <div className="chart-header">
                <h2 id="tablo-baslik">Tüm Nöbetçi Eczaneler Detay Tablosu</h2>
                <div className="select-group">
                  <label htmlFor="sort-select">Sırala:</label>
                  <select
                    id="sort-select"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value)}
                  >
                    <option value="distance">Mesafeye Göre (En Yakın)</option>
                    <option value="name">Eczane Adına Göre (A-Z)</option>
                    <option value="district">İlçeye Göre (A-Z)</option>
                  </select>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Eczane Adı</th>
                      <th>İlçe</th>
                      <th>Adres</th>
                      <th>Mesafe</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTableList.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.name}</strong>
                        </td>
                        <td>{p.district}</td>
                        <td>{p.address}</td>
                        <td>
                          {p.distance !== null ? `${p.distance.toFixed(1)} km` : "-"}
                        </td>
                        <td>
                          <a className="btn btn-outline" href={`tel:${p.phoneHref}`}>
                            📞 Ara
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container">
          <p>
            <strong>Önemli Uyarı:</strong> Bu uygulama yalnızca bilgilendirme amaçlıdır, tıbbi tavsiye değildir. Acil durumlarda <strong>112</strong>&apos;yi arayınız.
          </p>
          <p>
            Kurgusal Müşteri Senaryosu: İzmir Yaşlı Dayanışma Derneği · Veri Kaynağı:{" "}
            <a
              href="https://acikveri.bizizmir.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              İzmir Büyükşehir Belediyesi Açık Veri Portalı
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}