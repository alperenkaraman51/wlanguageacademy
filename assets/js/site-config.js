/* =====================================================================
   W Language Academy — Site ayarları (tek yerden güncellenir)
   Hem profesyonel hem de "W Language for Kids" görünümü bu dosyayı kullanır.
   ===================================================================== */
window.W_CONFIG = {
  // Sayaç: Wimble School English — Cambridge sınavı
  exam: {
    title: "Wimble School English — Cambridge Sınavı",
    // Sınav tarihi (Türkiye saati). Sınav saati kesinleşince saati güncelleyin.
    date: "2027-05-29T09:00:00+03:00",
    dateLabel: "29 Mayıs 2027",
    // Son başvuru: Ocak ayının üçüncü haftası (varsayılan: 22 Ocak 2027 Cuma)
    deadline: "2027-01-22T23:59:00+03:00",
    deadlineLabel: "Ocak ayının 3. haftası (22 Ocak 2027)"
  },

  // Instagram duyuru akışı. Profil gömme (embed) otomatik güncellenir.
  // İsteğe bağlı: behold.so / lightwidget gibi bir servisten widget alınırsa
  // "widgetUrl" alanına iframe adresi yazılabilir; boşsa resmi profil gömmesi kullanılır.
  instagram: {
    username: "wlanguageacademy",
    widgetUrl: ""
  },

  // Gerçek sertifikalar geldiğinde: görselleri assets/pro/img/sertifikalar/ klasörüne
  // kopyalayıp aşağıdaki listeye ekleyin. Liste boşken "Yakında" kartları görünür.
  // Örnek: { src: "assets/pro/img/sertifikalar/flyers-2026.jpg", title: "Cambridge A2 Flyers", note: "2026 · E.K." }
  certificates: [],

  // "We Teach Languages" slogan yazı tipi (karar verildiğinde buradan tek satırla değiştirilebilir)
  // Örnek alternatifler: '"Playfair Display", Georgia, serif' | '"Cormorant Garamond", Georgia, serif' | '"Montserrat", sans-serif' | '"Outfit", sans-serif'
  sloganFont: '"Playfair Display", Georgia, serif',

  // Formlar (ön kayıt) bu adrese e-posta olarak iletilir.
  // FormSubmit ilk gönderimde wlanguageacademy@gmail.com adresine bir onay e-postası yollar;
  // o e-postadaki "Activate" butonuna bir kez tıklamak yeterlidir.
  formEndpoint: "https://formsubmit.co/ajax/wlanguageacademy@gmail.com",

  // Deneyim / Yorum E-posta Onay & Otomatik Yayınlama Servisi (Google Apps Script Web App URL)
  // _src/google-apps-script-onay.gs kurulduğunda oluşan "https://script.google.com/macros/s/.../exec"
  // adresini buraya yapıştırın. Gelen her yorum wlanguageacademy@gmail.com adresine "Onayla / Reddet"
  // butonlu mail olarak düşer; maildeki "Onayla" butonuna basıldığı anda sitede otomatik yayınlanır!
  reviewsApiUrl: "https://script.google.com/macros/s/AKfycbzoBAOeTb7Bszl0BTW7rSOo-9EN3Q19KaI2KFzYS9kHbIt_ZT-b8buXoN6zlDeJCvQl/exec",

  // İsteğe bağlı manuel onaylı yorum listesi (reviewsApiUrl dışından eklemek isterseniz)
  approvedReviews: [],

  whatsapp: "905444737693"
};
