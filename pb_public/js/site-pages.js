/* Dedicated public information pages for SiZisNur.
 * This module only changes public-page presentation and navigation; it does not
 * change account, transaction, support-ticket, or financial business rules.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  const footer = () => `<footer class="lp-footer"><div class="lp-container lp-footer-layout">
    <div class="lp-footer-brand"><div class="lp-brand lp-brand-footer"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><span>SiZis<span class="lp-brand-accent">Nur</span><small>Sistem Informasi Zakat, Infak & Sedekah</small></span></div>
      <p>SiZisNur merupakan platform pengelolaan zakat, infak, dan sedekah yang dirancang untuk mendukung masjid dan komunitas dalam menjalankan amanah secara tertata.</p></div>
    <div class="lp-footer-links"><strong>Jelajahi</strong><button type="button" data-site-page="landing">Beranda</button><button type="button" data-action="public">Portal publik</button></div>
    <div class="lp-footer-links"><strong>Informasi</strong><button type="button" data-site-page="site-contact">Tentang &amp; Hubungi Kami</button><button type="button" data-site-page="privacy-policy">Kebijakan Privasi</button><a href="/changelog">Riwayat pembaruan</a></div>
    <div class="lp-footer-links"><strong>Prototype</strong><button type="button" data-action="go-login">Masuk / Coba Demo</button></div>
  </div><div class="lp-container lp-footer-bottom"><span>© 2026 SiZisNur · Prototype dalam pengembangan</span><span>Dikembangkan oleh <a href=https://sroftstudio.com rel="noopener noreferrer" target=_blank>SroftStudio</a> bersama <a href=https://www.masjidannur.or.id/ rel="noopener noreferrer" target=_blank>Yayasan Masjid An-Nur</a>. Belum menerima ZIS atau transaksi nyata.</span></div></footer>`

  const header = () => `<header class="lp-nav lp-subpage-nav"><div class="lp-container lp-nav-inner">
    <a class="lp-brand" href="#beranda" data-site-page="landing" aria-label="SiZisNur — kembali ke beranda"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><span>SiZis<span class="lp-brand-accent">Nur</span><small>Platform Zakat, Infak &amp; Sedekah</small></span></a>
    <div class="lp-nav-actions"><button type="button" class="lp-link-button" data-site-page="landing">Kembali ke beranda</button><button type="button" class="lp-btn lp-btn-small" data-action="go-login">Masuk / Coba Demo <span aria-hidden="true">↗</span></button></div>
  </div></header>`

  function siteContactPage() {
    return `<div class="landing-page lp-information-page">
      ${header()}
      <main>
        <section class="lp-page-hero lp-information-hero"><div class="lp-container lp-information-hero-inner">
          <div class="lp-information-hero-copy"><span class="lp-section-kicker">INFORMASI SiZisNur</span><h1>Tentang platform &amp; hubungi kami.</h1><p>Kenali konteks pengembangan SiZisNur, pihak yang terlibat dalam kolaborasi, dan jalur komunikasi yang sesuai untuk kebutuhan Anda.</p></div>
          <div class="lp-information-hero-art"><img src="assets/sizisnur-banner.avif" alt="SiZisNur — Sistem Informasi Pengelolaan Zakat, Infak dan Sedekah untuk Masjid dan Komunitas Perumahan" width="2128" height="704" fetchpriority="high" decoding="async"></div>
        </div></section>
        <section class="lp-section lp-about" id="tentang"><div class="lp-container">
          <div class="lp-section-intro"><span class="lp-section-kicker">Tentang SiZisNur</span><h2>Berangkat dari kebutuhan masjid, dikembangkan bersama mitra.</h2><p>SiZisNur adalah nama platform digital yang sedang dikembangkan untuk membantu administrasi zakat tingkat masjid, perumahan, dan komunitas. Gagasan awalnya dibahas bersama SroftStudio dan Yayasan Masjid An-Nur Villa Pesona Asri &amp; Marbella 2 Batam.</p></div>
          <div class="lp-partner-grid">
            <article class="lp-partner-card"><span class="lp-partner-type">Technology Partner</span><h3>SroftStudio</h3><p>Mitra teknologi yang mengerjakan perancangan, pengembangan prototype, dan dukungan teknis platform SiZisNur.</p><a href="https://sroftstudio.com" target="_blank" rel="noopener noreferrer">Kunjungi SroftStudio ↗</a></article>
            <article class="lp-partner-card"><span class="lp-partner-type">Stakeholder &amp; Mitra Domain</span><h3>Yayasan Masjid An-Nur</h3><p>Stakeholder yang membawa konteks kebutuhan masjid dan komunitas serta memberi masukan domain untuk arah layanan dan evaluasi prototype.</p><a href="https://www.masjidannur.or.id" target="_blank" rel="noopener noreferrer">Kunjungi situs Masjid An-Nur ↗</a></article>
            <article class="lp-partner-card"><span class="lp-partner-type">Status saat ini</span><h3>Prototype dalam pengembangan</h3><p>Kolaborasi dan struktur pengelolaan masih dalam proses pembahasan. Penyebutan mitra di halaman ini bukan pernyataan pendirian badan hukum baru atau pengesahan status Founder/Co-Founder.</p><span class="lp-partner-status">Tahap pengembangan &amp; penjajakan</span></article>
          </div>
          <div class="lp-collab-note"><strong>Catatan tata kelola dan hak cipta</strong><p>Penetapan Founder/Co-Founder, kepemilikan merek dan hak cipta kode/desain, pengelolaan data, tanggung jawab operasional, serta penggunaan legalitas lembaga perlu disepakati tertulis melalui MoU/PKS dan ditinjau sesuai kebutuhan hukum. Sampai keputusan tersebut ditetapkan, SiZisNur ditampilkan sebagai nama platform/prototype kolaboratif, bukan sebagai badan hukum tersendiri. Prototype ini tidak menerima atau mengelola ZIS nyata.</p></div>
        </div></section>

        <section class="lp-section lp-contact" id="kontak"><div class="lp-container">
          <div class="lp-section-intro"><span class="lp-section-kicker">Contact &amp; About Us</span><h2>Hubungi pihak yang tepat.</h2><p>Jalur kontak dipisahkan antara urusan operasional kelembagaan, pengembangan teknologi, dan pertanyaan umum mengenai platform.</p></div>
          <div class="lp-contact-grid">
            <article class="lp-contact-card"><div class="lp-contact-logo-box" role="group" aria-label="Identitas Yayasan dan Masjid An-Nur">
                <div class="lp-contact-logo-item"><img src="assets/yayasan-annur.avif" alt="Logo Yayasan An-Nur Villa Pesona Asri Batam" width="500" height="500" loading="lazy" decoding="async"><span>Yayasan An-Nur</span></div>
                <div class="lp-contact-logo-item"><img src="assets/masjid-annur.avif" alt="Logo Masjid An-Nur Villa Pesona Asri" width="600" height="600" loading="lazy" decoding="async"><span>Masjid An-Nur</span></div>
              </div><span class="lp-contact-kicker">Operasional &amp; kelembagaan</span><h3>Yayasan Masjid An-Nur Villa Pesona Asri &amp; Marbella 2 Batam</h3>
              <dl><dt>Email resmi</dt><dd><a href="mailto:admin@masjidannur.or.id">admin@masjidannur.or.id</a><br><a href="mailto:masjidannurvpamarbel2@gmail.com">masjidannurvpamarbel2@gmail.com</a><br><a href="mailto:info@masjidannur.or.id">info@masjidannur.or.id</a></dd>
              <dt>Telepon</dt><dd>+62 … <span class="lp-contact-muted">(nomor resmi menunggu konfirmasi)</span></dd>
              <dt>Jam operasional</dt><dd>24 jam · Senin–Minggu <span class="lp-contact-muted">(sesuai informasi kontak yang diberikan)</span></dd>
              <dt>Alamat</dt><dd>Villa Pesona Asri – Marbella 2, RW 10, Kelurahan Belian, Kecamatan Batam Kota, Kota Batam, Kepulauan Riau, Indonesia</dd></dl>
              <div class="lp-social-links"><a href="https://www.masjidannur.or.id" target="_blank" rel="noopener noreferrer">Website</a><a href="https://www.youtube.com/@MasjidAnnurVPAMarbella2" target="_blank" rel="noopener noreferrer">YouTube</a><a href="https://www.facebook.com/masjid_annur.villapesonaasri/" target="_blank" rel="noopener noreferrer">Facebook</a></div>
            </article>
            <article class="lp-contact-card"><div class="lp-contact-logo-box lp-contact-logo-box-single"><div class="lp-contact-logo-item"><img src="assets/sroftstudio.avif" alt="Logo SroftStudio" width="800" height="800" loading="lazy" decoding="async"><span>SroftStudio</span></div></div>
              <span class="lp-contact-kicker">Pengembangan &amp; dukungan teknis</span><h3>SroftStudio</h3>
              <dl><dt>Email</dt><dd><a href="mailto:sroftstudio@sroft.my.id">sroftstudio@sroft.my.id</a><br><a href="mailto:sroftstudio@gmail.com">sroftstudio@gmail.com</a></dd>
              <dt>Telepon / WhatsApp</dt><dd><a href="tel:082172437617">0821 7243 7617</a></dd>
              <dt>Website</dt><dd><a href="https://sroftstudio.com" target="_blank" rel="noopener noreferrer">sroftstudio.com ↗</a></dd></dl>
              <div class="lp-social-links" aria-label="Media sosial SroftStudio"><a href="https://www.instagram.com/sroftstudio/" target="_blank" rel="noopener noreferrer" aria-label="Instagram SroftStudio">Instagram</a><a href="https://x.com/sroftstudio" target="_blank" rel="noopener noreferrer" aria-label="X SroftStudio">X</a></div>
              <p class="lp-contact-muted">Untuk pertanyaan pengembangan, kendala teknis, atau pembahasan kerja sama teknologi.</p>
            </article>
            <article class="lp-contact-card lp-contact-official"><div class="lp-contact-logo-box lp-contact-logo-box-single"><div class="lp-contact-logo-item"><img src="assets/sizisnur-brand.avif" alt="Logo brand SiZisNur" width="894" height="894" loading="lazy" decoding="async"><span>SiZisNur</span></div></div>
              <span class="lp-contact-kicker">Kanal resmi platform</span><h3>SiZisNur</h3>
              <dl><dt>Email</dt><dd><a href="mailto:sizisnur.official@gmail.com">sizisnur.official@gmail.com</a></dd>
              <dt>Telepon</dt><dd>Belum ditetapkan</dd>
              <dt>YouTube · Instagram · Facebook</dt><dd>Segera diumumkan</dd>
              <dt>Discord · X · TikTok · LinkedIn</dt><dd>Segera diumumkan</dd></dl>
              <p class="lp-contact-muted">Kanal sosial dan nomor telepon SiZisNur akan ditampilkan setelah akun resminya tersedia dan diverifikasi.</p>
            </article>
            <section class="lp-contact-form-card"><span class="lp-contact-kicker">Pesan langsung ke Admin SiZisNur</span><h3>Formulir kontak</h3><p>Pesan akan dicatat sebagai tiket baru pada menu <b>Konsol Platform → Tiket Bantuan</b> untuk ditinjau Admin SiZisNur.</p>
              <form data-site-contact-form novalidate>
                <div class="lp-form-grid"><div class="field"><label for="site-contact-name">Nama lengkap *</label><input id="site-contact-name" name="name" autocomplete="name" maxlength="100" required></div>
                  <div class="field"><label for="site-contact-email">Email aktif *</label><input id="site-contact-email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="160" data-contact-type="email" required></div>
                  <div class="field"><label for="site-contact-organization">Organisasi / masjid (opsional)</label><input id="site-contact-organization" name="organization" maxlength="140"></div>
                  <div class="field"><label for="site-contact-phone">Nomor HP (opsional)</label><input id="site-contact-phone" name="phone" type="tel" inputmode="tel" pattern="[+]?[0-9][0-9\s().-]{7,22}" data-contact-type="phone" autocomplete="tel" maxlength="24"></div>
                  <div class="field full"><label for="site-contact-topic">Topik pesan *</label><select id="site-contact-topic" name="topic" required><option value="umum">Pertanyaan umum</option><option value="kerja_sama">Kemitraan / pendaftaran lembaga</option><option value="teknis">Dukungan teknis</option><option value="saran">Saran dan masukan</option><option value="keamanan">Laporan keamanan</option></select></div>
                  <div class="field full"><label for="site-contact-subject">Subjek *</label><input id="site-contact-subject" name="subject" maxlength="120" required></div>
                  <div class="field full"><label for="site-contact-message">Pesan *</label><textarea id="site-contact-message" name="message" rows="5" maxlength="5000" required></textarea></div>
                </div>
                <div class="lp-honeypot" aria-hidden="true"><label for="site-contact-website">Website</label><input id="site-contact-website" name="website" tabindex="-1" autocomplete="off"></div>
                <label class="check lp-contact-consent"><input type="checkbox" name="consent" value="yes" required> Saya setuju data kontak ini digunakan untuk menindaklanjuti pesan yang saya kirim.</label>
                <div class="lp-contact-privacy">Jangan kirim password, kode OTP, NIK, data pribadi Muzakki/Mustahik, atau informasi rekening melalui formulir ini. Baca <button type="button" class="lp-inline-link" data-site-page="privacy-policy">Kebijakan Privasi</button>.</div>
                <div class="form-actions"><button class="lp-btn lp-btn-small" type="submit">Kirim pesan ke Admin SiZisNur ↗</button></div>
                <div class="lp-contact-feedback" data-site-contact-feedback role="status" aria-live="polite"></div>
              </form>
              <p class="lp-contact-footnote">Prototype lokal: tiket tersimpan pada browser yang sama. Pengiriman lintas perangkat dan notifikasi email memerlukan backend serta integrasi email sebelum produksi.</p>
            </section>
          </div>
        </div></section>
      </main>
      ${footer()}
      <div id="modal-root"></div>
    </div>`
  }

  function privacyPolicyPage() {
    return `<div class="landing-page lp-information-page">
      ${header()}
      <main>
        <section class="lp-page-hero"><div class="lp-container"><span class="lp-section-kicker">PRIVASI &amp; PELINDUNGAN DATA</span><h1>Kebijakan Privasi SiZisNur.</h1><p>Pemberitahuan ini menjelaskan bagaimana data diperlakukan pada prototype SiZisNur yang saat ini berjalan di browser. Versi ini bukan pengganti kebijakan final untuk layanan produksi.</p><div class="lp-privacy-meta">Pembaruan: 29 November 2026 <span>·</span> Cakupan: prototype web SiZisNur</div></div></section>
        <section class="lp-section lp-privacy-section"><div class="lp-container lp-privacy-layout">
          <aside class="lp-privacy-aside"><strong>Perlu diketahui</strong><p>Project ini masih berupa prototype front-end. Gunakan hanya data sintetis dan jangan memasukkan data Muzakki, Mustahik, keluarga, rekening, atau transaksi yang sebenarnya.</p><a href="docs/LEGAL_READINESS.md" target="_blank" rel="noopener noreferrer">Lihat checklist kesiapan hukum &amp; keamanan ↗</a></aside>
          <article class="lp-privacy-card">
            <section><span class="lp-privacy-number">01</span><h2>Ruang lingkup dan status prototype</h2><p>Kebijakan ini berlaku untuk halaman publik, formulir kontak, dan aplikasi demonstrasi yang disertakan dalam project SiZisNur. Prototype belum menjadi layanan pengelolaan ZIS produksi. Penetapan badan/pihak pengelola, pengendali dan prosesor data, serta tanggung jawab operasional masih memerlukan kesepakatan dan telaah yang sesuai.</p></section>
            <section><span class="lp-privacy-number">02</span><h2>Data yang dapat dimasukkan</h2><p>Bergantung pada fitur yang dicoba, browser dapat menyimpan data demonstrasi seperti nama, alamat email, informasi profil dan akun demo, pengaturan lembaga, catatan transaksi ilustratif, data simulasi Muzakki/Mustahik, status proses, sesi, dan jejak audit lokal. Jangan gunakan informasi pribadi atau transaksi nyata.</p><p>Formulir kontak meminta nama, email, topik, subjek, dan isi pesan. Nama organisasi serta nomor telepon bersifat opsional. Pengiriman mensyaratkan kotak persetujuan dicentang; pada versi ini persetujuan tersebut belum dicatat sebagai bukti persetujuan terpisah pada record tiket.</p></section>
            <section><span class="lp-privacy-number">03</span><h2>Tujuan penggunaan data</h2><p>Data demonstrasi digunakan untuk menjalankan dan mengevaluasi alur prototype, menampilkan hasil simulasi, dan menguji fungsi aplikasi. Informasi pada formulir kontak digunakan untuk mencatat permintaan atau masukan agar dapat ditinjau melalui inbox Tiket Bantuan pada prototype.</p><p>Jangan mengirim password, kode OTP, NIK, data identitas Muzakki/Mustahik, informasi rekening, atau dokumen transaksi rahasia melalui formulir kontak.</p></section>
            <section><span class="lp-privacy-number">04</span><h2>Penyimpanan dan pengiriman data</h2><p>Secara default, database prototype disimpan pada <code>localStorage</code> di browser dan origin yang digunakan. Informasi sesi dapat berada di <code>sessionStorage</code> atau <code>localStorage</code>, bergantung pada pilihan ingat sesi. Data tidak otomatis tersedia di perangkat atau domain lain. Tiket formulir kontak juga disimpan pada database lokal browser yang sama; formulir tidak mengirim email atau notifikasi ke alamat SiZisNur.</p><p>Service worker menyimpan berkas shell aplikasi untuk membantu pemuatan. Cache tersebut bukan backup data pengguna. Project menyediakan titik konfigurasi sinkronisasi, tetapi secara default tidak ada backend yang dikonfigurasi. Jika pihak yang menerapkan project mengaktifkan endpoint API, data antrean tertentu dapat dikirim ke endpoint tersebut; pengelola deployment harus memberikan pemberitahuan, dasar pemrosesan, dan ketentuan server yang terpisah sebelum mengaktifkannya.</p></section>
            <section><span class="lp-privacy-number">05</span><h2>Pihak ketiga dan layanan eksternal</h2><p>Prototype ini tidak menyertakan backend/provider aktif. Email dan verifikasi WhatsApp tetap simulasi lokal; menu Notifikasi dapat meneruskan pesan WhatsApp ke backend SiZisNur/GOWA hanya bila deployment mengonfigurasi backend dan Admin memberi persetujuan komunikasi penerima. PWA tidak pernah memanggil GOWA langsung dan tidak menyimpan kredensial gateway. Halaman informasi memuat tautan ke situs pihak lain, antara lain situs mitra yang dicantumkan. Saat Anda membuka situs tersebut, pemrosesan data mengikuti kebijakan dan pengaturan penyedia situs tujuan.</p></section>
            <section><span class="lp-privacy-number">06</span><h2>Keamanan dan batasan</h2><p>Data pada localStorage dapat diakses atau diubah oleh orang yang menguasai browser/perangkat. Pembatasan menu, sesi, dan hash audit yang berjalan di sisi klien bukan pengamanan produksi, bukan enkripsi data-at-rest, dan bukan bukti audit yang immutable. Jangan mengunggah, menyalin, atau mengisikan data pribadi asli ke versi prototype ini.</p></section>
            <section><span class="lp-privacy-number">07</span><h2>Retensi dan penghapusan data lokal</h2><p>Data demonstrasi tetap berada di browser sampai dihapus melalui fungsi reset prototype atau penghapusan data situs pada pengaturan browser. Menghapus data situs dapat menghilangkan akun demo, tiket kontak, dan seluruh data simulasi pada origin tersebut. Project ini belum menetapkan jadwal retensi otomatis.</p><p>Jika suatu deployment menggunakan backend tambahan, penghapusan data browser tidak menghapus salinan yang mungkin sudah diterima server. Pengelola deployment harus menjelaskan retensi dan prosedur penghapusan server secara terpisah.</p></section>
            <section><span class="lp-privacy-number">08</span><h2>Hak dan permintaan terkait data</h2><p>Prototype belum menyediakan layanan terpusat untuk verifikasi identitas pemohon, koreksi, ekspor, pembatasan, atau penghapusan data pada server. Peran pengendali/prosesor dan prosedur penanganan permintaan subjek data perlu ditetapkan sebelum penggunaan operasional. Untuk pertanyaan mengenai prototype, Anda dapat menghubungi <a href="mailto:sizisnur.official@gmail.com">sizisnur.official@gmail.com</a>; alamat ini adalah kanal kontak yang dicantumkan pada materi project, bukan pernyataan bahwa penetapan pengendali data telah selesai.</p></section>
            <section><span class="lp-privacy-number">09</span><h2>Perubahan pemberitahuan</h2><p>Pemberitahuan dapat diperbarui seiring perubahan fitur dan arsitektur. Sebelum layanan digunakan dengan data nyata, pengelola wajib meninjau kembali tujuan dan dasar pemrosesan, identitas pengendali/prosesor, retensi, hak subjek data, transfer, keamanan, dan penanganan insiden bersama pihak yang berwenang.</p><p>Dokumen ini adalah pemberitahuan untuk prototype, bukan pendapat hukum, sertifikasi keamanan, atau jaminan kepatuhan.</p></section>
          </article>
        </div></section>
      </main>
      ${footer()}
      <div id="modal-root"></div>
    </div>`
  }

  function renderSitePages() {
    const page = A.state.page
    if (page !== 'site-contact' && page !== 'privacy-policy') return false
    document.body.classList.toggle('dark', window.localStorage?.getItem(A.THEMEKEY) === 'dark')
    document.getElementById('app').innerHTML = page === 'site-contact' ? siteContactPage() : privacyPolicyPage()
    return true
  }

  const baseRender = A.render
  A.set('render', function renderWithSitePages() {
    if (renderSitePages()) return
    baseRender()
    if (A.state.page === 'landing') updateActiveLandingNav()
  })

  function updateActiveLandingNav() {
    const landing = document.querySelector('.landing-page:not(.lp-information-page)')
    if (!landing) return
    const links = Array.from(landing.querySelectorAll('.lp-menu a[href^="#"]'))
    if (!links.length) return
    let active = links[0]
    const threshold = 155
    for (const link of links) {
      const target = document.getElementById(link.getAttribute('href').slice(1))
      if (target && target.getBoundingClientRect().top <= threshold) active = link
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80) active = links[links.length - 1]
    links.forEach((link) => {
      const isActive = link === active
      link.classList.toggle('active', isActive)
      if (isActive) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }

  document.addEventListener('click', (event) => {
    const pageLink = event.target.closest?.('[data-site-page]')
    if (pageLink) {
      event.preventDefault()
      const destination = pageLink.dataset.sitePage
      if (!['landing', 'site-contact', 'privacy-policy'].includes(destination)) return
      A.state.page = destination
      A.state.modal = null
      A.render()
      window.scrollTo?.(0, 0)
      return
    }

    const toggle = event.target.closest?.('[data-mobile-nav-toggle]')
    if (toggle) {
      const headerEl = toggle.closest('.lp-nav')
      const isOpen = headerEl?.classList.toggle('is-menu-open') || false
      toggle.setAttribute('aria-expanded', String(isOpen))
      toggle.setAttribute('aria-label', isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi')
      toggle.querySelector('[data-menu-icon]')?.setAttribute('icon', isOpen ? 'mdi:close' : 'mdi:menu')
      return
    }

    const navLink = event.target.closest?.('.lp-menu a[href^="#"]')
    if (navLink) {
      const headerEl = navLink.closest('.lp-nav')
      headerEl?.classList.remove('is-menu-open')
      const toggleButton = headerEl?.querySelector('[data-mobile-nav-toggle]')
      toggleButton?.setAttribute('aria-expanded', 'false')
      toggleButton?.setAttribute('aria-label', 'Buka menu navigasi')
      toggleButton?.querySelector('[data-menu-icon]')?.setAttribute('icon', 'mdi:menu')
      updateActiveLandingNav()
    }
  })

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const headerEl = document.querySelector('.lp-nav.is-menu-open')
    if (!headerEl) return
    headerEl.classList.remove('is-menu-open')
    const toggleButton = headerEl.querySelector('[data-mobile-nav-toggle]')
    toggleButton?.setAttribute('aria-expanded', 'false')
    toggleButton?.setAttribute('aria-label', 'Buka menu navigasi')
    toggleButton?.querySelector('[data-menu-icon]')?.setAttribute('icon', 'mdi:menu')
  })

  window.addEventListener('scroll', updateActiveLandingNav, { passive: true })
  window.addEventListener('resize', updateActiveLandingNav)
  window.addEventListener('hashchange', updateActiveLandingNav)

  window.__SIZISNUR_SITE_PAGES = { siteContactPage, privacyPolicyPage, updateActiveLandingNav }
})()
