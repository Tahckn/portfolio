import type { Content } from './types';
import { en } from './en';

export const tr: Content = {
  meta: {
    title: 'Taha Çeken — problemden sisteme',
    description:
      'Problem analizi, UX/UI ve sistem mimarisinin tamamında çalışan full-stack mühendis ve Tech Lead. Operasyonel süreçleri güvenli, ölçeklenebilir ve sürdürülebilir sistemlere çeviriyorum.',
  },
  nav: { work: 'İşler', approach: 'Yaklaşım', about: 'Hakkımda', contact: 'İletişim', switchTo: 'EN' },
  hero: {
    kicker: 'Taha Çeken — Tech Lead, full-stack mühendis',
    titleLines: ['Problemden', 'sisteme.'],
    lede:
      'Asıl problemi bulur, insanların çözümü nasıl kullanacağını tasarlar, onu güvenli, ölçeklenebilir ve ayakta tutacak mimariyi kurarım.',
    disciplines: ['Problem analizi', 'UX / UI', 'Sistem mimarisi', 'Mühendislik'],
    hud: { place: 'Kayseri, TR', coords: en.hero.hud.coords, timeLabel: 'Yerel', now: 'Tech Lead' },
  },
  approach: {
    heading: 'Yaklaşım',
    intro:
      'Başarısız yazılımların çoğu yanlış problemi iyi çözer. Ben yolun tamamında çalışırım; böylece başta sorulan soru, sonda cevaplanan soruyla aynı kalır.',
    steps: [
      {
        name: 'Keşif',
        question: 'Gerçekte bozuk olan ne?',
        body: 'Gereksinim dokümanından değil, işi yapan insanlardan başlarım: adımlar, istisnalar, tıkandığı yerler.',
      },
      {
        name: 'Analiz',
        question: 'Veri ne söylüyor?',
        body: 'Önce mevcut süreci ölçerim; böylece her çözümün geçmesi gereken somut bir çıta olur.',
      },
      {
        name: 'Tasarım',
        question: 'İnsanlar ne yapacak?',
        body: 'Pikselden önce akışlar, durumlar ve kelimeler. Arayüz yalnızca insanların gerçekten verebileceği kararları sorar.',
      },
      {
        name: 'Mimari',
        question: 'Ne ayakta kalmalı?',
        body: 'Sınırlar, yetkiler, çok kiracılılık ve hata senaryoları: ölçeklenip güvenli kalıp kalmayacağını belirleyen kısımlar.',
      },
      {
        name: 'Sürdürme',
        question: 'Bir yıl sonra da çalışacak mı?',
        body: 'Araçlara gömülü standartlar, yazıya dökülmüş kararlar, yerinde izleme. Sistem projeden uzun yaşar.',
      },
    ],
  },
  work: {
    heading: 'Seçili işler',
    intro: 'Dört problem, her birinin gerektirdiği bakış açıları ve sonucunda ne değiştiği.',
    open: 'Vakayı oku',
    labels: {
      problem: 'Problem',
      analysis: 'Analiz',
      design: 'Tasarım',
      architecture: 'Mimari',
      outcome: 'Sonuç',
    },
    cases: [
      {
        id: 'self-service',
        title: 'Karmaşık operasyonu müşteriye devretmek',
        summary: 'Herkesin “müşteri yapamaz” dediği süreç. Artık çoğunu müşteri yürütüyor.',
        disciplines: ['Analiz', 'UX / UI', 'Mimari'],
        problem:
          'Temel bir rezervasyon süreci tamamen iç operasyon ekibi üzerinden yürüyordu. Ortak varsayım, sürecin müşterinin kendisinin yönetemeyeceği kadar karmaşık olduğuydu.',
        analysis:
          'Her adımı işi yapan kişilerle birlikte çıkardım: hangi girdiler önemliydi, hangi kararlar uzmanlık gerektiriyordu, talepler gerçekte nerede takılıyordu.',
        design:
          'İşi, müşterinin verebileceği kararlar ve sistemin uygulaması gereken kurallar olarak ikiye ayırdım. Müşteri portalı yalnızca ilkini soruyor.',
        architecture:
          'Kurallar backend’de yaşıyor ve şirketin mevcut sistemleriyle uyumlu kalıyor. Arayüz sade kalırken uç durumlar doğru kalıyor.',
        outcome: [{ value: '~¾', label: 'operasyon ekibinin işinin müşteri self-servisine geçen kısmı' }],
      },
      {
        id: 'early-warning',
        title: 'Maliyetli hataları gerçekleşmeden öngörmek',
        summary: 'Cezalar eskiden olaydan sonra fark ediliyordu. Şimdi çoğu, müdahale için hâlâ zaman varken işaretleniyor.',
        disciplines: ['Analiz', 'Veri', 'Backend'],
        problem:
          'Mevzuat cezasıyla sonuçlanan sevkiyatlar ancak ceza kesildikten sonra fark ediliyordu; artık değiştirilebilecek bir şey kalmıyordu.',
        analysis: 'Bir yıllık geçmiş veriyi inceleyip cezadan önce ortaya çıkan sinyalleri buldum.',
        design: 'Uyarılar operasyon ekibine erken ulaşıyor ve nedenini de taşıyor; böylece görmezden gelinmek yerine üzerine işlem yapılıyor.',
        architecture:
          'Yapılandırılabilir bir kural motoru. Her kural canlıya alınmadan önce geçmiş veriyle test ediliyor; yalnızca mevcut yöntemi geçenler tutuluyor.',
        outcome: [
          { value: '~%90', label: 'ceza vakalarının en güçlü kural tarafından önceden işaretlenen kısmı' },
          { value: '~2 hf', label: 'en erken uyarıların sağladığı süre' },
        ],
      },
      {
        id: 'ai-standards',
        title: 'Yapay zekayla ölçeklenirken çıtayı düşürmemek',
        summary: 'Birkaç kat daha fazla çıktı, aynı standartlarla.',
        disciplines: ['Süreç tasarımı', 'Araçlar', 'Liderlik'],
        problem:
          'Yapay zeka ajanları herkesi hızlandırdı, ama her ajanın kod tabanımızda iyi kodun neye benzediğine dair kendi fikri vardı.',
        analysis:
          'Kod incelemelerinin sürekli neyi yakaladığına baktım: isimlendirme, yapı, yetkiler, eksik UI durumları. Ajanların bilmediği kurallar tam olarak bunlardı.',
        design:
          'Talepten merge edilmiş değişikliğe uzanan spec odaklı bir akış: planla, yap, doğrula. Her görevi bir ajan yapıyor, bağımsız bir başkası kontrol ediyor.',
        architecture:
          'Her geliştiricinin yapay zeka araçlarının okuduğu, sürümlenen ortak bir mühendislik standartları kütüphanesi ve her makinede branch, commit ve inceleme düzenini koruyan korkuluklar.',
        outcome: [
          { value: '~4×', label: 'aylık teslim edilen değişiklik' },
          { value: '<%5', label: 'incelenen değişikliklerden geri gönderilenler' },
        ],
      },
      {
        id: 'platform',
        title: 'Tek platform, tek tasarım dili, tek giriş',
        summary: 'Dağınık uygulamalar, yetkiler ve girişler tek bir sistemde toplandı.',
        disciplines: ['UX / UI', 'Frontend', 'Güvenlik'],
        problem:
          'Her birinin ayrı girişi ve ayrı görünümü olan birkaç web uygulaması; yetki kontrolleri ise servislere dağılmış durumdaydı.',
        analysis: 'Birine karar vermeden önce alternatif mimarileri bir PoC’de karşılaştırdım.',
        design: 'İç paneller, müşteri portalları ve iş ortağı markalı uygulamaların paylaştığı, çoklu marka destekli ortak bir tasarım sistemi.',
        architecture:
          'Tüm web uygulamaları için tek kod tabanı, aralarında tek oturum açma ve dağınık kontroller yerine tek bir yetki modeli. Her önemli karar yazıya dökülmüş durumda.',
        outcome: [{ value: '5 → 1', label: 'ayrı uygulama tek platformda toplandı' }],
      },
    ],
  },
  about: {
    heading: 'Hakkımda',
    paragraphs: [
      'Ben Taha. Bir sürecin neden tıkandığını, arkasındaki kodun nasıl kurulduğu kadar önemsiyorum. Analiz, arayüz ve mimari benim için üç ayrı iş değil, tek iş.',
      'Son birkaç yılda bu; self-servis portallar, erken uyarı sistemleri, tasarım sistemleri, canlı haritalar ve bir ekibin yapay zeka ajanlarıyla çıtayı düşürmeden üretmesini sağlayan araçlar oldu.',
    ],
    timelineHeading: 'Şimdiye kadarki yol',
    timeline: [
      {
        period: '2024 — şimdi',
        title: 'Tech Lead · Full-stack',
        place: 'ABC Lojistik, Kayseri',
        note: 'Çok kiracılı bir SaaS platformunda mimari, mühendislik standartları ve yapay zeka destekli geliştirme.',
        kind: 'work',
      },
      {
        period: '2023 — 2024',
        title: 'Freelance full-stack geliştirici',
        place: 'Uzaktan',
        note: 'Yönetim panelli e-ticaret kataloğu; içerik yönetimli kurumsal web sitesi.',
        kind: 'work',
      },
      {
        period: '2023 — 2024',
        title: 'Front-end geliştirici',
        place: 'Ünlem Bilişim, Kayseri',
        note: 'Monorepo içinde responsive uygulamalar ve ortak paketler.',
        kind: 'work',
      },
      {
        period: '2021 — 2023',
        title: 'Lisans, Yönetim Bilişim Sistemleri',
        place: 'Anadolu Üniversitesi',
        kind: 'education',
      },
      {
        period: '2019 — 2021',
        title: 'Ön lisans, Bilgisayar Programcılığı',
        place: 'Kayseri Üniversitesi',
        kind: 'education',
      },
    ],
    skills: {
      label: 'Çalıştığım alanlar',
      value: 'TypeScript, React, Node.js, Python, ilişkisel ve bellek içi veritabanları, mesaj kuyrukları, bulut altyapısı, CI/CD, yapay zeka destekli mühendislik',
    },
  },
  contact: {
    heading: 'Arkasında sistem olması gereken bir süreciniz mi var?',
    body: 'Ya da bir rol, ya da henüz adını koyamadığınız bir problem. En hızlı e-postayla ulaşırsınız.',
    email: en.contact.email,
    links: en.contact.links,
  },
  footer: 'Astro ve Three.js ile yapıldı.',
};
