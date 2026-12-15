# AI Studio Promptu — Ajan Hafızası, İlişki Gelişimi, Ruh Hali ve Gece-Gündüz Döngüsü

Aşağıdaki metni olduğu gibi Google AI Studio'ya yapıştır.

## Prompt

Mevcut "Piksel Ofis — Ajan ve İlişki Ağı Stüdyosu" uygulamasını (React + Vite + Tailwind + TypeScript) geliştir. Mevcut yapıyı, tasarım dilini, Türkçe arayüzü ve dışa/içe aktarma özelliklerini bozma. Aşağıdaki özellikleri, birbirine bağlı tek bir sistem olarak ekle.

### 1. Ajan hafızası

Her ajanın bir hafıza listesi olsun. Her etkileşimde (manager talimatı, lider görev dağıtımı, ziyaret diyalogları, ilişki üzerinden veri aktarımı, görev tamamlama, uyarı) küçük bir hafıza kaydı oluşsun.

Kayıt alanları: id, zaman, tür, ilgili ajan id'leri, kısa özet, sonuç (olumlu, nötr, olumsuz), ton (iş birlikçi, nötr, gergin) ve etki puanı.

Kurallar:

- Her ajan için en fazla 50 kayıt tutulsun, eskiler sıkıştırılıp özetlenerek silinsin.
- Hafıza `localStorage` içinde kalıcı olsun. Mevcut veri için sürüm geçişi (migrasyon) yaz, eski kayıtlar bozulmasın.
- Yazımlar debounce edilsin, simülasyon her tikte diske yazmasın.

### 2. İlişki gelişimi

Mevcut `Relationship` kayıtlarındaki `strength` (1-5) artık elle girilen sabit bir değer olmasın, hafızadan türeyen yaşayan bir skor olsun (0-100). Elle girilen değer başlangıç değeri olarak kalsın.

Kurallar:

- İki ajan sık ve olumlu etkileşirse skor yavaşça artsın.
- Uzun süre hiç etkileşmezlerse skor zamanla soğusun (yavaş bir çürüme).
- Gergin ya da olumsuz sonuçlu etkileşim skoru düşürsün.
- Doğrudan ilişkisi olmayan ajanlar arasında da etkileşim olursa otomatik, zayıf bir "önerilen bağ" oluşsun. Kullanıcı bunu onaylayarak kalıcı ilişkiye çevirebilsin.
- Ağ şemasında çizgi kalınlığı ve rengi skora göre değişsin (sıcak, nötr, soğuk, gergin). Bir ilişkinin skor geçmişi küçük bir çizgi grafikte görülebilsin.

### 3. Ruh hali sistemi

Her ajanın dört değeri olsun (0-100): moral, stres, enerji, güven (ekibe ve yöneticiye duyduğu).

Bu değerlerden tek bir görünür ruh hali türesin: mutlu, odaklı, sakin, yorgun, stresli, gergin, küskün.

Etkenler:

- Yoğun kuyruk, tekrarlanan hata ve çözülmemiş anlaşmazlık stresi artırır.
- Başarılı teslim ve iyi iş birliği moral ve güveni artırır.
- Gece saatlerinde ve uzun süre dinlenmeden çalışınca enerji düşer.
- Gergin bir diyalogda (iki ajanın çelişmesi, bir görevin reddedilmesi, manager'ın baskılı talimatı) her iki tarafın ruh hali ve aralarındaki ilişki skoru etkilenir.
- Ruh hali zamanla kendiliğinden dengeye dönsün, uç değerlerde takılı kalmasın.

Diyalog tonunu gerçekten ruh hali belirlesin: stresli ya da küskün bir ajanın cümleleri kısa ve soğuk, mutlu bir ajanın cümleleri sıcak olsun. `visitGenerator.ts` içindeki sabit şablonları ruh haline ve ilişki skoruna göre farklı varyantlar üretecek şekilde genişlet. Bu aşamada dış bir yapay zekâ çağrısı ekleme, kural tabanlı ve yerel çalışsın.

### 4. Ofis görünümünde yansıması

Piksel ofiste ruh hali görünür olsun:

- Sprite'ın yüz ifadesi ve duruşu değişsin (somurtan, gülümseyen, uykulu).
- Ajanın üstünde küçük bir ruh hali ikonu ya da balonu belirsin.
- Stresli ajanın masasında kâğıt/kahve bardağı birikmesi gibi küçük görsel ipuçları olsun.
- Küskün ya da gergin iki ajan birbirinin yanından geçmekten kaçınsın, ilişkisi çok iyi olanlar birbirini daha sık ziyaret etsin. Ziyaret seçimi ilişki skorundan etkilensin.
- Seçili ajanın paneli ruh halini, dört değerini ve son hafıza kayıtlarını göstersin.

### 5. Araştırılabilir hafıza ve duygu geçmişi (ileri düzey)

Yeni bir "Hafıza ve Duygu" sekmesi ekle:

- Ajan, tür, ton ve tarih aralığına göre filtrelenebilen, metin içinde aranabilen hafıza listesi.
- Seçilen ajan için ruh hali zaman çizgisi (moral, stres, enerji grafiği) ve hangi olayın değişime yol açtığını gösteren işaretler.
- İki ajan seçilince aralarındaki ilişkinin geçmişi: skor grafiği, ortak diyaloglar, çatışma anları.
- Ekip bazlı özet: ortalama moral, en gergin ilişkiler, en güçlü ikililer, "risk altındaki ilişkiler" listesi.
- Mevcut geçmiş (History) kaydıyla bağlantılı olsun, bir olaya tıklayınca ilgili diyalog açılsın.
- Hafıza ve ruh hali verisi mevcut tam yedek dosyasına dahil olsun ve içe aktarmada doğrulansın.

### 6. Gece-gündüz döngüsü

Ofis görünümünde simüle edilmiş bir saat olsun:

- Ayarlardan süre seçilebilsin (örneğin 24 saatlik gün gerçek zamanda 12 dakika), hız çarpanı simülasyon hızına bağlansın, döngü kapatılabilsin.
- Gün içinde ışık değişsin: sabah, öğle, akşam, gece tonları. Gece pencereler karanlık, masa lambaları yansın.
- Mesai saatleri olsun: sabah ajanlar gelir, öğlen mola verir, akşam çoğu gider. Gece yalnızca nöbetçi ya da "fazla mesai" yapan ajanlar kalsın. Fazla mesai enerjiyi düşürüp stresi artırsın.
- Saat, ofis görünümünün üst köşesinde küçük bir gösterge olarak görünsün. Olaylar ve hafıza kayıtları simüle saatle de etiketlensin.
- `prefers-reduced-motion` ayarına saygı göster, canlı animasyonlar kapatılabilsin.

### 7. Ayarlar

Ayarlar penceresine ekle: hafıza sistemini aç/kapat, ruh hali etkisinin şiddeti (düşük, orta, yüksek), ilişki çürüme hızı, gece-gündüz döngüsü süresi, "gerilim" olaylarının sıklığı, hafıza ve duygu verisini sıfırlama.

### Teknik beklentiler

- Yeni mantığı ayrı dosyalara ayır: `src/engine/memory.ts`, `src/engine/relationships.ts`, `src/engine/mood.ts`, `src/engine/clock.ts`. Bunları saf fonksiyonlar olarak yaz, arayüzden bağımsız olsunlar ve test edilebilsinler.
- `App.tsx` ve büyük bileşenlere daha fazla yük bindirme. Gerekirse `useSimulation` gibi özel hook'lara ayır.
- Rastgelelik için tohumlanabilir (seeded) bir üreteç kullan ki aynı tohumla aynı ofis hikâyesi tekrar oynatılabilsin.
- İçe aktarılan veriyi şema doğrulamasından geçir (eksik alan, kopya id, var olmayan ajana işaret eden ilişki).
- Mevcut TypeScript tiplerini genişlet, geriye dönük uyumluluğu koru, eski yedekler yüklenebilsin.
- Erişilebilirlik: yeni etkileşimlerde klavye desteği, `aria-label`, modallarda Esc ile kapatma.
- Tüm yeni metinler Türkçe olsun.

### Uygulama sırası

1. Hafıza kaydı ve ruh hali motoru (görsel değişiklik olmadan, önce mantık)
2. İlişki skoru ve ağ şemasında görünürlük
3. Ofis görünümünde ruh hali yansıması
4. Gece-gündüz döngüsü
5. "Hafıza ve Duygu" sekmesi
6. Ayarlar ve yedek/doğrulama

Her adımın sonunda uygulamanın çalışır durumda kaldığını doğrula ve ne değiştirdiğini kısaca özetle.

### Şimdilik kapsam dışı

Paylaşılabilir link, gerçek zamanlı ortak düzenleme ve harici yapay zekâ (Gemini) ile diyalog üretimi bu aşamada yapılmasın. Mimarî, ileride diyalog üretimini Gemini'ye devretmeye uygun kalsın.
