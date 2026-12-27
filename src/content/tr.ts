import type { Content } from './types';

export const tr: Content = {
  locale: 'tr',
  title: 'Taha Çeken: dağınık işlerden yürüyen sistemlere',
  description: 'Yazılım teknik lideriyim. Dağınık işleri, ben başında yokken de yürüyen sistemlere çeviriyorum. Uykusuz bir gece, dört sorun ve göğsüme oturan beyaz bir kedi.',
  opening: ['Saat 23.50.', 'Artık uyumam lazım.'],
  loading: 'Yükleniyor',
  skip: 'İletişime geç',
  chapters: 'Bölümler',
  bar: { work: 'İşler', story: 'Hikâye', sound: 'Ses', switchLabel: 'EN', switchTo: 'English version' },
  stages: [
    { time: '23.50', name: 'Yatak' }, { time: '03.12', name: 'Kafamın içi' }, { time: '03.47', name: 'Alice' }, { time: 'Ertesi gün', name: 'Masa' }, { time: 'Haftalar sonra', name: 'Sistem' }, { time: 'Bir gece', name: 'Uyku' }, { time: '07.30', name: 'İletişim' },
  ],
  hero: {
    name: 'Taha Çeken',
    line: 'Yazılım teknik lideriyim. Dağınık işleri, ben başında yokken de yürüyen sistemlere çeviriyorum.',
    sound: 'Sesli izle',
    hint: 'ya da sessizce kaydırın',
  },
  bed: {
    title: 'Gün bitti. Kafam bitirmedi.',
    body: ['Gözümü kapatıyorum. Gündüz yarım kalan ne varsa sıraya giriyor.'],
  },
  mind: {
    title: 'Önce biri geliyor. Sonra hepsi.',
    body: ['Uzayan bir kuyruk. Üst üste yağan cezalar. Hiçbirine uymayan bir anahtar. Her katı başka yere bakan bir bina.'],
    thoughts: ['acil', 'dün lazımdı', 'çalışıyordu ya', 'son_final_v7', 'kim onayladı?', 'bir şey unuttum', 'yine mi?', 'yetişmez', 'sonra bakarız', 'neden böyle?'],
  },
  crush: {
    title: 'Birini düzeltiyorum, öbürü devriliyor.',
    body: ['Daha hızlı koşuyorum. Daha çok şey devriliyor.'],
  },
  purr: { title: 'Göğsümdeki ağırlık Alice’miş.', sound: 'prrr… prrr…', hint: 'Onu sevebilirsiniz' },
  desk: {
    title: 'Masaya koyunca küçülüyorlar.',
    body: ['Kafamın içinde dev gibiydiler. Masada her birinin bir boyu, bir başı, bir sonu var.', 'Bugün birinden başlıyorum.'],
  },
  cases: [
    {
      tag: 'telefon susmuyor',
      title: '“Müşteri bunu kendi yapamaz.”',
      body: 'Herkes böyle düşünüyor; rezervasyonun her adımı tek masadan geçiyor. İşi yapanlarla bütün adımları yazıyoruz. Müşterinin vereceği kararı müşteriye, kuralı sisteme bırakıyoruz. Çoğunu artık müşteri kendisi yürütüyor.',
      work: {
        name: 'Müşterinin kendi yürüttüğü rezervasyon',
        problem: 'Rezervasyon tamamen iç operasyon ekibinden geçiyordu. Ortak kanı, müşterinin bu işi kendi başına yapamayacağıydı.',
        done: 'Her adımı işi yapanlarla birlikte çıkardım. Müşterinin verebileceği kararları sistemin uygulaması gereken kurallardan ayırdım; portal yalnızca ilkini soruyor.',
        changed: 'İşin çoğunu artık müşteri kendisi yürütüyor. Operasyon ekibine uzmanlık isteyen kısım kaldı.',
      },
    },
    {
      tag: 'yine aynı hata',
      title: 'Ceza hep sonradan fark ediliyor.',
      body: 'Geriye sarıp bakıyorum: işaretler önceden oradaymış. Onları izleyen kurallar yazıyorum, her birini önce geçmişte deniyorum. Artık uyarı çoğu zaman cezadan önce geliyor, nedenini de söylüyor.',
      work: {
        name: 'Cezadan önce gelen uyarı',
        problem: 'Mevzuat cezasıyla sonuçlanan işler ancak ceza kesildikten sonra fark ediliyordu; değiştirecek bir şey kalmıyordu.',
        done: 'Geçmiş kayıtlarda cezadan önce beliren işaretleri buldum ve ayarlanabilir bir kural motoru kurdum. Her kural canlıya çıkmadan geçmiş veriyle sınanıyor, eskisinden iyi değilse alınmıyor.',
        changed: 'Uyarı, müdahale için hâlâ zaman varken geliyor ve nedenini de taşıyor. Ekip bu yüzden onu görmezden gelmiyor.',
      },
    },
    {
      tag: 'hangi sisteme girecektik?',
      title: 'Her kapının anahtarı ayrı.',
      body: 'Her uygulamanın girişi, görünümü, yetkisi başka. Karar vermeden önce seçenekleri yan yana deniyorum. Sonunda tek kapı kalıyor; içeride herkes yalnız izni olan odaya giriyor.',
      work: {
        name: 'Tek platform, tek giriş',
        problem: 'Ayrı girişi ve ayrı görünümü olan birkaç uygulama vardı; yetki kontrolleri de servislere dağılmıştı.',
        done: 'Birine karar vermeden önce seçenekleri küçük bir denemede karşılaştırdım. Sonra iç panelleri, müşteri portallarını ve iş ortağı ekranlarını ortak bir tasarım sisteminde topladım.',
        changed: 'Bir kez giriş yapan, izni olan her yere aynı kapıdan ulaşıyor. Önemli kararların hepsi yazılı duruyor.',
      },
    },
    {
      tag: 'herkes başka türlü yapmış',
      title: 'Hızlandık ama her kat başka yere bakıyor.',
      body: 'Yapay zekâ ekipte herkesi hızlandırıyor, ama her ajan kendi bildiğini yapıyor. Hep yakaladığımız hataları ortak kurala çeviriyoruz. Biri yapıyor, bir başkası denetliyor. Kurallar artık bütün ekibin.',
      work: {
        name: 'Yapay zekâyla hızlanırken ortak ölçü',
        problem: 'Yapay zekâ ajanları herkesi hızlandırdı, ama her birinin iyi kodun neye benzediğine dair kendi fikri vardı.',
        done: 'İncelemelerde tekrar tekrar yakalanan hataları ortak bir kural kitaplığına çevirdim. Talepten teslimata uzanan akışta her görevi bir ajan yapıyor, bağımsız bir başkası denetliyor.',
        changed: 'Ekip daha çok iş çıkarıyor, çıta aynı yerde duruyor. Kurallar tek kişinin aklında değil, bütün geliştiricilerin araçlarında.',
      },
    },
  ],
  system: {
    title: 'Birbirine bağlanınca sistem oluyor.',
    body: ['Hiçbirini bir gecede çözmedim. Hiçbirini tek başıma da çözmedim.', 'Ama artık biri öbürünü devirmiyor.'],
  },
  sleep: {
    title: 'Fırtına geri geliyor. Telefon çalmıyor.',
    body: ['Işıklar bir an titriyor, sonra kendiliğinden toparlıyor.', 'Kimsenin uykusu bölünmediyse işimi yapmışım demektir.'],
  },
  end: {
    title: 'Bir pencerenin ışığı hâlâ açık. Sizinki mi?',
    body: 'Uykunuzu ne kaçırıyorsa onu yazın. Oradan başlarız.',
    write: 'E-posta gönder',
    lit: 'Oradan başlayalım.',
  },
  work: {
    title: 'İşler | Taha Çeken',
    description: 'Şirket içinde çözdüğüm dört sorun, açıp deneyebileceğiniz üç iş ve kısa özgeçmişim.',
    heading: 'İşler',
    intro: 'Hikâyedeki dört sorunun gerçeği, açıp deneyebileceğiniz üç iş ve kısa özgeçmişim.',
    cases: { heading: 'Şirket içinde', intro: 'Hikâyede masaya koyduğum dört sorun.', problem: 'Sorun', done: 'Yaptığım', changed: 'Değişen' },
    own: { heading: 'Açıp deneyin', intro: 'Üç iş, üç karanlık oda. Işığı siz tutuyorsunuz.' },
    cv: {
      heading: 'Kısa özgeçmiş',
      intro: 'Bir sürecin neden tıkandığını, arkasındaki kodun nasıl kurulduğu kadar önemsiyorum. Analiz, arayüz ve mimari benim için tek iş.',
      steps: [
        { when: '2024’ten beri', what: 'Tech Lead, full-stack', where: 'ABC Lojistik, Kayseri', note: 'Çok kiracılı bir platformda mimari, mühendislik standartları ve yapay zekâ destekli geliştirme.' },
        { when: '2023–2024', what: 'Serbest full-stack geliştirici', where: 'Uzaktan', note: 'Yönetim panelli e-ticaret kataloğu, içerik yönetimli kurumsal site.' },
        { when: '2023–2024', what: 'Front-end geliştirici', where: 'Ünlem Bilişim, Kayseri', note: 'Her ekrana uyan uygulamalar ve ortak paketler.' },
        { when: '2021–2023', what: 'Lisans, Yönetim Bilişim Sistemleri', where: 'Anadolu Üniversitesi' },
        { when: '2019–2021', what: 'Ön lisans, Bilgisayar Programcılığı', where: 'Kayseri Üniversitesi' },
      ],
      toolsLabel: 'Çalıştığım araçlar',
      tools: 'TypeScript, React, Node.js, Python, ilişkisel ve bellek içi veritabanları, mesaj kuyrukları, bulut altyapısı, CI/CD, yapay zekâ destekli mühendislik',
    },
    studio: {
      line: 'Bir oyun stüdyosunun sitesi.',
      body: 'Stüdyonun sitesini yaptım. Ekip, oyunlarını ve haberlerini yine benim yaptığım panelden yönetiyor. Vue ve Supabase ile çalışıyor.',
      alt: 'KFA Entertainment sitesi: karanlık bir ormanda ışığıyla aşağı sarkan mor bir karakter',
      links: [{ label: 'Siteyi aç', href: 'https://kfaentertainment.com' }],
    },
    party: {
      line: 'Film gecesi için tek bağlantı.',
      body: 'Herkes filmi kendi bilgisayarında açıyor, tek bağlantı hepsini aynı anda oynatıyor. Hesap açmak ya da ağ ayarı yapmak gerekmiyor. Açık kaynak; Rust ve Tauri ile yazdım.',
      pause: 'Durdur', play: 'Oynat', pauseBoth: 'İki ekranı da durdur', playBoth: 'İki ekranı da oynat', you: 'Siz', friend: 'Arkadaşınız',
      links: [{ label: 'GitHub’da aç', href: 'https://github.com/Tahckn/syncparty' }, { label: 'İndir', href: 'https://github.com/Tahckn/syncparty/releases/latest' }],
    },
    city: {
      name: 'Uykusuz gece',
      line: 'Bu sitenin kendisi.',
      body: 'Oda, dağ, kedi, kâbus ve sesler dahil her şey kodla üretiliyor; içinde hazır model, doku ya da ses dosyası yok. Three.js ve WebGPU ile yazdım.',
      alt: 'Sabah ışığında masasında çalışan biri; önünde küçük maketler, pencerede uyuyan beyaz bir kedi ve arkada karlı Erciyes',
      links: [{ label: 'Kodu incele', href: 'https://github.com/Tahckn/portfolio' }],
    },
    more: 'Aklınızda bir şey mi var?',
  },
};
