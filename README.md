# Orhaniyespor Anka Drone Takımları Simülasyonu

Tarayıcıda çalışan online 3B drone futbolu simülasyonu.

**Oyna:** https://leventsanlils-png.github.io/anka-drone-simulasyonu/

- 1'e 1'den 5'e 5'e online maç, botlara karşı maç, 40 görevli akademi, 10 arena
- Oyun kumandası, USB'li RC verici, klavye veya dokunmatik kontrol
- Yönetici, sporcu ve takım girişi; takım seviyeleri ve puan durumu

Kod `js/` klasöründedir, derleme adımı yoktur. Hesaplar ve sonuçlar Firebase'de tutulur; maç trafiği WebRTC ile doğrudan akar, olmazsa Firebase üzerinden aktarılır. Veritabanı güvenlik kuralları Firebase konsolundadır.
