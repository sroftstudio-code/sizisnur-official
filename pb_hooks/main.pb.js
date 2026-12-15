// <reference path="../pb_data/types.d.ts" />

// HELPER: FORMAT NOMOR HP KE 628XXX
function normalizePhone(raw) {
    let phone = String(raw || "").replace(/\D/g, "");
    if (phone.startsWith("0")) phone = "62" + phone.slice(1);
    return phone;
}

// HELPER: KIRIM PESAN VIA GOWA LOKAL
function sendGowaMessage(phone, message) {
    const apiUrl = $os.getenv("GOWA_API_URL") || "http://127.0.0.1:3000";
    const user = $os.getenv("GOWA_BASIC_USER");
    const pass = $os.getenv("GOWA_BASIC_PASS");

    if (!phone || !user || !pass) {
        throw new Error("Konfigurasi GOWA atau nomor tujuan tidak lengkap");
    }

    const res = $http.send({
        url: `${apiUrl}/send/message`,
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Basic " + btoa(`${user}:${pass}`)
        },
        body: JSON.stringify({
            phone: normalizePhone(phone) + "@s.whatsapp.net",
            message: message
        }),
        timeout: 10
    });

    if (res.statusCode < 200 || res.statusCode >= 300) {
        throw new Error(`GOWA error HTTP ${res.statusCode}: ${res.raw}`);
    }
    return res;
}

// 1. VALIDASI & PENOMORAN KWITANSI OTOMATIS SAAT INPUT TRANSAKSI ZIS
onRecordCreateRequest((e) => {
    const authRecord = e.httpContext.get("authRecord");

    if (!authRecord || authRecord.getString("role") === "muzakki") {
        e.record.set("status", "pending");
        e.record.set("verified_by", "");
    }

    const now = new Date();
    const ym = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, "0");
    const rand = $security.randomStringWithAlphabet(6, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
    e.record.set("receipt_no", `ZIS-${ym}-${rand}`);

    e.next();
}, "transactions");

// 2. KIRIM NOTIFIKASI WHATSAPP VIA GOWA SAAT TRANSAKSI DIVERIFIKASI AMIL
onRecordAfterUpdateSuccess((e) => {
    const status = e.record.getString("status");
    const waSent = e.record.getBool("wa_notified");

    if (status === "verified" && !waSent) {
        const phone = e.record.getString("muzakki_phone");
        const name = e.record.getString("muzakki_name") || "Muzakki";
        const amount = e.record.getInt("total_amount");
        const receiptNo = e.record.getString("receipt_no");

        if (phone) {
            const formattedAmount = "Rp " + amount.toLocaleString("id-ID");
            const message =
                `Assalamu'alaikum ${name},\n\n` +
                `Alhamdulillah, titipan ZIS Anda telah kami terima dan verifikasi.\n` +
                `No. Kwitansi: *${receiptNo}*\n` +
                `Total Nominal: *${formattedAmount}*\n\n` +
                `Semoga Allah memberikan keberkahan pada harta yang ditunaikan dan menyucikan harta yang tersisa. Aamiin.\n` +
                `— DKM / UPZ SIZISNUR`;

            try {
                sendGowaMessage(phone, message);
                e.record.set("wa_notified", true);
                $app.save(e.record);
            } catch (err) {
                $app.logger().error("Gagal kirim WA GOWA", "error", err, "receipt", receiptNo);
            }
        }
    }
}, "transactions");

// 3. ENDPOINT PUBLIK AMAN UNTUK PORTAL TRANSPARANSI
routerAdd("GET", "/api/public/summary", (e) => {
    const result = new DynamicModel({
        total_amount: 0,
        total_transactions: 0
    });

    $app.db()
        .newQuery("SELECT COALESCE(SUM(total_amount), 0) as total_amount, COUNT(id) as total_transactions FROM transactions WHERE status = 'verified'")
        .one(result);

    return e.json(200, {
        status: "ok",
        verified_total_idr: result.total_amount,
        verified_count: result.total_transactions,
        updated_at: new Date().toISOString()
    });
});

// 4. LOGIN PASSWORDLESS WA - TAHAP 1: REQUEST MAGIC LINK (DENGAN ANTI-SPAM)
routerAdd("POST", "/api/wa-auth/request", (e) => {
    const data = new DynamicModel({ phone: "" });
    e.bindBody(data);

    const phone = normalizePhone(data.phone);
    if (phone.length < 10 || phone.length > 15) {
        return e.json(400, { error: "Format nomor WhatsApp tidak valid" });
    }

    // --- ANTI-SPAM 1: COOLDOWN 60 DETIK PER NOMOR ---
    // Pastikan collection 'wa_tokens' memiliki field 'created' (Autodate bawaan PocketBase)
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000)
        .toISOString()
        .replace("T", " ");

    const recentTokens = $app.findRecordsByFilter(
        "wa_tokens",
        "phone = {:phone} && created >= {:since}",
        "-created",
        1,
        0,
        { phone: phone, since: oneMinuteAgo }
    );

    if (recentTokens.length > 0) {
        // Hitung sisa detik tunggu untuk ditampilkan ke pengguna
        const lastCreated = new Date(recentTokens[0].getString("created")).getTime();
        const waitSeconds = Math.max(1, Math.ceil((lastCreated + 60000 - Date.now()) / 1000));

        return e.json(429, {
            error: `Terlalu banyak permintaan. Silakan tunggu ${waitSeconds} detik lagi.`,
            retry_after: waitSeconds
        });
    }

    // --- ANTI-SPAM 2: MAKSIMAL 5 PERMINTAAN PER JAM PER NOMOR ---
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
        .toISOString()
        .replace("T", " ");

    const hourlyTokens = $app.findRecordsByFilter(
        "wa_tokens",
        "phone = {:phone} && created >= {:since}",
        "-created",
        5,
        0,
        { phone: phone, since: oneHourAgo }
    );

    if (hourlyTokens.length >= 5) {
        return e.json(429, {
            error: "Batas permintaan verifikasi per jam tercapai. Coba lagi dalam 1 jam.",
            retry_after: 3600
        });
    }

    // --- PROSES BUAT & KIRIM TOKEN ---
    const token = $security.randomString(32);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const collection = $app.findCollectionByNameOrId("wa_tokens");
    const record = new Record(collection);
    record.set("phone", phone);
    record.set("token", token);
    record.set("used", false);
    record.set("expires_at", expiresAt);
    $app.save(record);

    const appUrl = $os.getenv("APP_URL") || "https://domain.ext";
    const verifyUrl = `${appUrl}/#/verify-wa?token=${token}`;

    try {
        sendGowaMessage(
            phone,
            `Assalamu'alaikum,\n\nKetuk tautan berikut untuk masuk ke akun *SIZISNUR* Anda (berlaku 5 menit):\n${verifyUrl}\n\nAbaikan pesan ini jika Anda tidak meminta akses masuk.`
        );
        return e.json(200, {
            message: "Tautan masuk telah dikirim ke WhatsApp Anda",
            retry_after: 60
        });
    } catch (err) {
        // Hapus token jika gagal terkirim agar user tidak terkunci selama 60 detik
        $app.delete(record);
        $app.logger().error("Gagal kirim Magic Link WA", "error", err, "phone", phone);
        return e.json(500, { error: "Gagal mengirim pesan WhatsApp" });
    }
});

// 5. LOGIN PASSWORDLESS WA - TAHAP 2: KONFIRMASI TOMBOL & TERBITKAN JWT POCKETBASE
routerAdd("POST", "/api/wa-auth/confirm", (e) => {
    const data = new DynamicModel({ token: "", name: "" });
    e.bindBody(data);

    if (!data.token) {
        return e.json(400, { error: "Token tidak ditemukan" });
    }

    let tokenRecord;
    try {
        tokenRecord = $app.findFirstRecordByFilter(
            "wa_tokens",
            "token = {:token} && used = false",
            { token: data.token }
        );
    } catch (_) {
        return e.json(400, { error: "Tautan tidak valid atau sudah digunakan" });
    }

    // Cek masa berlaku token (5 menit)
    const expiresAt = new Date(tokenRecord.getString("expires_at")).getTime();
    if (Date.now() > expiresAt) {
        return e.json(400, { error: "Tautan sudah kedaluwarsa, silakan minta ulang" });
    }

    // Tandai token sudah terpakai
    tokenRecord.set("used", true);
    $app.save(tokenRecord);

    const phone = tokenRecord.getString("phone");
    const usersCol = $app.findCollectionByNameOrId("users");

    // Cari user berdasarkan nomor WA, atau buat akun baru otomatis jika belum terdaftar
    let userRecord;
    try {
        userRecord = $app.findFirstRecordByFilter("users", "phone = {:phone}", { phone: phone });
    } catch (_) {
        userRecord = new Record(usersCol);
        userRecord.set("phone", phone);
        userRecord.set("name", data.name || "Muzakki " + phone.slice(-4));
        userRecord.set("role", "muzakki");
        // PocketBase Auth collection wajib memiliki password acak internal meski login passwordless
        userRecord.setPassword($security.randomString(32));
        userRecord.setVerified(true);
        $app.save(userRecord);
    }

    // Buat JWT Auth Token resmi PocketBase agar langsung dikenali SDK / localStorage SPA
    const authToken = userRecord.newAuthToken();

    return e.json(200, {
        token: authToken,
        record: userRecord
    });
});

// 6. CRON JOB PEMBERSIH OTOMATIS TOKEN WA (> 24 JAM)
// Berjalan setiap hari pukul 03:00 (waktu server)
cronAdd("cleanup_wa_tokens", "0 3 * * *", () => {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
        .toISOString()
        .replace("T", " ");

    try {
        const res = $app.db()
            .newQuery("DELETE FROM wa_tokens WHERE created < {:cutoff}")
            .bind({ cutoff: cutoff })
            .execute();

        $app.logger().info("Pembersihan wa_tokens selesai", "deleted_rows", res.rowsAffected());
    } catch (err) {
        $app.logger().error("Gagal membersihkan wa_tokens lama", "error", err);
    }
});
