// <reference path="../pb_data/types.d.ts" />

// ============================================================================
// MODUL A: GENERATOR 30 VARIASI PESAN & FOOTER SIMPAN KONTAK
// ============================================================================
const FOOTER_VARIATIONS = [
    "Simpan nomor resmi SiZisNur ini agar kartu & bukti zakat dapat langsung diunduh.",
    "Mohon simpan kontak SiZisNur ini untuk memudahkan penerimaan kwitansi digital.",
    "Catat nomor ini sebagai kontak resmi SiZisNur agar informasi zakat tidak terlewat.",
    // ... lengkapi hingga 30 variasi kalimat ajakan
];

function buildVariedMessage(category, payload) {
    const greetings = ["Assalamu'alaikum", "Salam sejahtera", "Halo", /* ... 30 variasi pembuka */];
    const greet = greetings[Math.floor(Math.random() * greetings.length)];
    const footer = FOOTER_VARIATIONS[Math.floor(Math.random() * FOOTER_VARIATIONS.length)];

    let body = "";
    if (category === "transaksi") {
        body = `${greet} ${payload.name},\nTitipan ZIS (${payload.receiptNo}) sebesar *${payload.amount}* telah diverifikasi.`;
    } else if (category === "mustahik_confirm") {
        body = `${greet} Bapak/Ibu ${payload.name},\nApakah benar Anda terdaftar sebagai Mustahik di SiZisNur? Balas *YA* untuk lanjut menerbitkan Kartu Mustahik.`;
    } else if (category === "ramadhan_15") {
        body = `${greet} ${payload.name},\nMemasuki pertengahan Ramadhan, kami mengingatkan kewajiban Zakat Fitrah dapat ditunaikan melalui SiZisNur.`;
    }

    return `${body}\n\n_${footer}_`;
}

// ============================================================================
// MODUL B: WEBHOOK PENERIMA PESAN MASUK DARI GOWA (ALUR TERBALIK)
// ============================================================================
routerAdd("POST", "/api/wa-webhook", (e) => {
    // 1. Validasi Keamanan: Pastikan hanya dari localhost & cocokkan Webhook Secret
    const secretHeader = e.request.header.get("X-Webhook-Secret");
    if (secretHeader !== $os.getenv("GOWA_WEBHOOK_SECRET")) {
        return e.json(401, { error: "Unauthorized webhook" });
    }

    const payload = new DynamicModel({ sender: "", message: "" });
    e.bindBody(payload);

    const senderPhone = normalizePhone(payload.sender.split("@")[0]);
    const text = String(payload.message || "").trim().toUpperCase();

    // KASUS 1: VERIFIKASI OTP REGISTRASI / LOGIN MUZAKKI (User kirim: "VERIF-XXXXXX")
    if (text.startsWith("VERIF-")) {
        const code = text.replace("VERIF-", "");
        // Cocokkan 'phone == senderPhone && token == code && used == false && expires_at > now' di wa_tokens
        // Jika valid -> tandai used = true, verifikasi user, lalu BALAS INSTAN via sendGowaMessage()
        return e.json(200, { status: "otp_verified" });
    }

    // KASUS 2: PERMINTAAN KARTU MUZAKKI ON-DEMAND (User kirim: "KARTU MUZAKKI")
    if (text === "KARTU MUZAKKI") {
        // Cek apakah senderPhone terdaftar & terverifikasi di collection 'users'
        // Jika valid -> BALAS INSTAN dengan URL/gambar Kartu Muzakki via GOWA (/send/image)
        return e.json(200, { status: "card_sent" });
    }

    // KASUS 3: KONFIRMASI MUSTAHIK (Mustahik membalas: "YA")
    if (text === "YA") {
        // Cari record di 'mustahik_verifications' dengan phone == senderPhone && step == 'waiting_wa_reply'
        // Ubah step menjadi 'waiting_pin_input'
        // BALAS INSTAN dengan link: `${APP_URL}/#/mustahik-verify?t=${record.url_token}`
        return e.json(200, { status: "mustahik_link_sent" });
    }

    return e.json(200, { status: "ignored" });
});

// ============================================================================
// MODUL C: ALUR MUSTAHIK (ADMIN TRIGGER & INPUT PIN LAYAR ADMIN)
// ============================================================================
// 1. Endpoint dipanggil Admin saat klik "Verifikasi / Kirim Kartu Mustahik"
routerAdd("POST", "/api/admin/mustahik/trigger-card", (e) => {
    // Pastikan authRecord adalah Admin/Amil tenant
    // Cek nomor WA terdaftar via GOWA: GET http://127.0.0...
    // Jika tidak terdaftar WA -> return error ke UI Admin agar cetak kartu fisik
    // Jika terdaftar -> buat record di 'mustahik_verifications' (admin_pin: 6 digit acak)
    // Masukkan pesan konfirmasi pertama ke 'wa_outbox' (jeda acak 3-5 menit)
    // Kembalikan 'admin_pin' ke layar Admin untuk ditampilkan ke Mustahik
});

// 2. Endpoint publik saat Mustahik membuka link & memasukkan PIN layar Admin
routerAdd("POST", "/api/public/mustahik/confirm-pin", (e) => {
    // Cocokkan url_token + admin_pin di 'mustahik_verifications'
    // Jika cocok -> ubah step = 'completed', kirim file Kartu Mustahik ke WA (instan karena sesi aktif)
});

// ============================================================================
// MODUL D: WORKER ANTREAN WA (JEDA 3-5 MENIT, JEDA 30 MENIT RAMADHAN, LIMIT 50/HARI)
// ============================================================================
cronAdd("wa_outbox_worker", "* * * * *", () => {
    // 1. Hitung jumlah pesan 'sent' hari ini. Jika >= 50, hentikan eksekusi hari ini.
    // 2. Cek waktu pengiriman terakhir (last_sent_at) untuk menjaga aturan jeda:
    //    - Kategori transaksi/mustahik_confirm: minimal selisih 3-5 menit dari pesan terakhir
    //    - Kategori ramadhan_15: minimal selisih 30 menit dari pesan ramadhan terakhir
    // 3. Ambil 1 pesan 'pending' yang scheduled_at <= now, kirim via GOWA, update status = 'sent'.
});

// ============================================================================
// MODUL E: PEMICU PENGINGAT 15 RAMADHAN (MANUAL 1X KLIK & OTOMATIS TANGGAL)
// ============================================================================
function enqueueRamadhanReminder(triggeredBy) {
    const currentHijriYear = "1448H"; // Gunakan helper konversi kalender Hijriah
    // Cek di 'ramadhan_campaigns' apakah hijri_year sudah ada. Jika ada -> batalkan (mencegah kirim 2x).
    // Jika belum -> simpan ke 'ramadhan_campaigns'
    // Loop semua Muzakki aktif:
    //   - Kirim Email langsung (standar)
    //   - Masukkan ke 'wa_outbox' (category: 'ramadhan_15') dengan scheduled_at bertahap +30 menit per user
}

// Endpoint tombol 1x klik Admin
routerAdd("POST", "/api/admin/ramadhan/trigger", (e) => {
    enqueueRamadhanReminder("admin_manual");
});

// Cron harian jam 08:00 pagi mengecek apakah hari ini tepat 15 Ramadhan
cronAdd("check_15_ramadhan", "0 8 * * *", () => {
    // Jika konversi tanggal hari ini == 15 Ramadhan -> panggil enqueueRamadhanReminder("system_auto_15")
});
