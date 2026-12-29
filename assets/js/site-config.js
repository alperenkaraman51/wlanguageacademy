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
  instagram: {
    username: "wlanguageacademy",
    widgetUrl: ""
  },

  // Öğrencilerimizin Gerçek Sertifikaları (48 adet profesyonel çerçeveli resmî Cambridge sertifikası)
  certificateCategories: [
    { id: "all", label: "Tümü" },
    { id: "fce", label: "B2 First (FCE)" },
    { id: "pet", label: "B1 Preliminary (PET)" },
    { id: "ket", label: "A2 Key (KET)" },
    { id: "flyers", label: "YLE Flyers" },
    { id: "movers", label: "YLE Movers" },
    { id: "starters", label: "YLE Starters" }
  ],

  certificates: [
    // --- B2 First (FCE) ---
    { src: "assets/pro/img/sertifikalar/cert-08.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-08.jpg", student: "Elif Dila Topal", title: "Cambridge B2 First (FCE)", badge: "B2 First · Grade B", cat: "fce", note: "174 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-06.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-06.jpg", student: "Ayşe Sare Şener", title: "Cambridge B2 First (FCE)", badge: "B2 First", cat: "fce", note: "166 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-04.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-04.jpg", student: "Mert Ege Kevenoğlu", title: "Cambridge B2 First (FCE)", badge: "B2 First", cat: "fce", note: "160 Puan · Mayıs 2026" },

    // --- B1 Preliminary (PET & Council of Europe B1) ---
    { src: "assets/pro/img/sertifikalar/cert-46.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-46.jpg", student: "Ayaz Kadiroğlu", title: "Cambridge B1 Preliminary (PET)", badge: "Grade A · B2 Seviyesi", cat: "pet", note: "160 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-45.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-45.jpg", student: "Beren Göçmengil", title: "Cambridge B1 Preliminary (PET)", badge: "B1 Preliminary · Grade B", cat: "pet", note: "156 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-05.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-05.jpg", student: "Asya Şişman", title: "Cambridge English B1 Certificate", badge: "B1 Seviyesi", cat: "pet", note: "154 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-07.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-07.jpg", student: "Salih Arda Kumova", title: "Cambridge English B1 Certificate", badge: "B1 Seviyesi", cat: "pet", note: "154 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-47.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-47.jpg", student: "Elif Çimen", title: "Cambridge B1 Preliminary (PET)", badge: "B1 Preliminary", cat: "pet", note: "151 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-09.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-09.jpg", student: "Arman Ocak", title: "Cambridge English B1 Certificate", badge: "B1 Seviyesi", cat: "pet", note: "149 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-44.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-44.jpg", student: "Merve Yıldırım", title: "Cambridge B1 Preliminary (PET)", badge: "B1 Preliminary", cat: "pet", note: "147 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-43.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-43.jpg", student: "Zeynep Öztürk", title: "Cambridge B1 Preliminary (PET)", badge: "B1 Preliminary", cat: "pet", note: "146 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-48.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-48.jpg", student: "Güneş Bulut", title: "Cambridge B1 Preliminary (PET)", badge: "B1 Preliminary", cat: "pet", note: "146 Puan · Mayıs 2026" },

    // --- A2 Key (KET) ---
    { src: "assets/pro/img/sertifikalar/cert-39.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-39.jpg", student: "Pamir Hasdemir", title: "Cambridge A2 Key (KET)", badge: "Grade A · B1 Seviyesi", cat: "ket", note: "144 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-35.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-35.jpg", student: "Eren Demir Çömez", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "138 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-41.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-41.jpg", student: "Ali Yaman Köse", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "138 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-36.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-36.jpg", student: "Eymen Soyutürk", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "137 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-38.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-38.jpg", student: "Ezgi Bilkay", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "137 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-40.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-40.jpg", student: "Ali Kaan Aba", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "136 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-31.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-31.jpg", student: "Nehir Keleşoğlu", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "135 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-34.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-34.jpg", student: "Kağan Şengün", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "135 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-37.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-37.jpg", student: "Kerem Aras Afacan", title: "Cambridge A2 Key (KET)", badge: "A2 Key · Grade B", cat: "ket", note: "134 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-32.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-32.jpg", student: "Zeynep Gökçe Şener", title: "Cambridge A2 Key (KET)", badge: "A2 Key", cat: "ket", note: "130 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-33.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-33.jpg", student: "Kerem Efe Kesmez", title: "Cambridge A2 Key (KET)", badge: "A2 Key", cat: "ket", note: "130 Puan · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-01.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-01.jpg", student: "Ulaş Doğu Dülger", title: "Cambridge A2 Key (KET)", badge: "A2 Key", cat: "ket", note: "125 Puan · Mayıs 2025" },
    { src: "assets/pro/img/sertifikalar/cert-42.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-42.jpg", student: "Kağan Balı", title: "Cambridge A2 Key (KET)", badge: "A2 Key", cat: "ket", note: "122 Puan · Mayıs 2026" },

    // --- YLE Flyers ---
    { src: "assets/pro/img/sertifikalar/cert-03.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-03.jpg", student: "Kerem Efe Kesmez", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2025" },
    { src: "assets/pro/img/sertifikalar/cert-23.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-23.jpg", student: "Yağız Efe Çorluluoğlu", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-24.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-24.jpg", student: "Fatih Burak Topdağı", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-25.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-25.jpg", student: "Kuzey Gültekin", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-26.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-26.jpg", student: "Ali Eymen Öğredik", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-27.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-27.jpg", student: "Zeynep Beyza Şahin", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-28.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-28.jpg", student: "Kartal Budak", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-29.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-29.jpg", student: "Yağmur Ece Zengin", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-30.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-30.jpg", student: "Mehmet Poyraz Aygül", title: "Cambridge YLE Flyers", badge: "YLE Flyers", cat: "flyers", note: "Young Learners · Mayıs 2026" },

    // --- YLE Movers ---
    { src: "assets/pro/img/sertifikalar/cert-19.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-19.jpg", student: "Melis Alkan", title: "Cambridge YLE Movers", badge: "YLE Movers", cat: "movers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-20.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-20.jpg", student: "Eylül Bakır", title: "Cambridge YLE Movers", badge: "YLE Movers", cat: "movers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-21.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-21.jpg", student: "Duru Abiç", title: "Cambridge YLE Movers", badge: "YLE Movers", cat: "movers", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-22.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-22.jpg", student: "Yasef Erhan Gezer", title: "Cambridge YLE Movers", badge: "YLE Movers", cat: "movers", note: "Young Learners · Mayıs 2026" },

    // --- YLE Starters ---
    { src: "assets/pro/img/sertifikalar/cert-02.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-02.jpg", student: "Tuana Eron", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2024" },
    { src: "assets/pro/img/sertifikalar/cert-10.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-10.jpg", student: "Yusuf Erdem Gümüş", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-11.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-11.jpg", student: "Nevra Arvasi", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-12.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-12.jpg", student: "Sıla Yıldırım", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-13.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-13.jpg", student: "Reyyan Müberra Şenkaya", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-14.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-14.jpg", student: "Ayşe Okumuş", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-15.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-15.jpg", student: "Elif Ece Şahin", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-16.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-16.jpg", student: "Kaan Abiç", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-17.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-17.jpg", student: "Elis Arabacı", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" },
    { src: "assets/pro/img/sertifikalar/cert-18.jpg", thumb: "assets/pro/img/sertifikalar/thumb/cert-18.jpg", student: "Kıvanç Evren", title: "Cambridge YLE Starters", badge: "YLE Starters", cat: "starters", note: "Young Learners · Mayıs 2026" }
  ],

  // "We Teach Languages" slogan yazı tipi
  sloganFont: '"Playfair Display", Georgia, serif',

  // Formlar (ön kayıt) bu adrese e-posta olarak iletilir.
  formEndpoint: "https://formsubmit.co/ajax/wlanguageacademy@gmail.com",

  // Deneyim / Yorum E-posta Onay & Otomatik Yayınlama Servisi (Google Apps Script Web App URL)
  reviewsApiUrl: "https://script.google.com/macros/s/AKfycbzoBAOeTb7Bszl0BTW7rSOo-9EN3Q19KaI2KFzYS9kHbIt_ZT-b8buXoN6zlDeJCvQl/exec",

  // İsteğe bağlı manuel onaylı yorum listesi
  approvedReviews: [],

  whatsapp: "905444737693"
};
