// <reference path="../pb_data/types.d.ts" />

// 1. VALIDASI & PENOMORAN KWITANSI OTOMATIS SAAT INPUT TRANSAKSI ZIS
onRecordCreateRequest((e) => {
    const authRecord = e.httpContext.get("authRecord");

    // Jika diinput langsung oleh Muzakki (bukan Amil/Admin), paksa status = pending
    if (!authRecord || authRecord.getString("role") === "muzakki") {
        e.record.set("status", "pending");
        e.record.set("verified_by", "");
    }

    // Generate nomor kwitansi unik anti-bentrok (Format: ZIS-TAHUNBULAN-RANDOM)
    const now = new Date();
    const ym = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, "0");
    const rand = $security.randomStringWithAlphabet(6, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
    e.record.set("receipt_no", `ZIS-${ym}-${rand}`);

    e.next();
}, "transactions");

// 2. KIRIM NOTIFIKASI WHATSAPP VIA FLOWKIRIM SAAT TRANSAKSI DIVERIFIKASI AMIL
onRecordAfterUpdateSuccess((e) => {
    const status = e.record.getString("status");
    const waSent = e.record.getBool("wa_notified");

    // Kirim WA hanya jika status berubah jadi 'verified' dan belum pernah dikirimi WA
    if (status === "verified" && !waSent) {
        const phone = e.record.getString("muzakki_phone");
        const name = e.record.getString("muzakki_name") || "Muzakki";
        const amount = e.record.getInt("total_amount");
        const receiptNo = e.record.getString("receipt_no");

        const apiUrl = $os.getenv("FLOWKIRIM_API_URL");
        const apiKey = $os.getenv("FLOWKIRIM_API_KEY");

        if (phone && apiUrl && apiKey) {
            const formattedAmount = "Rp " + amount.toLocaleString("id-ID");
            const message =
                `Assalamu'alaikum ${name},\n\n` +
                `Alhamdulillah, titipan ZIS Anda telah kami terima dan verifikasi.\n` +
                `No. Kwitansi: *${receiptNo}*\n` +
                `Total Nominal: *${formattedAmount}*\n\n` +
                `Semoga Allah memberikan keberkahan pada harta yang ditunaikan dan menyucikan harta yang tersisa. Aamiin.\n` +
                `— DKM / UPZ SIZISNUR`;

            try {
                const res = $http.send({
                    url: apiUrl,
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        phone: phone,
                        message: message
                    }),
                    timeout: 10
                });

                if (res.statusCode >= 200 && res.statusCode < 300) {
                    e.record.set("wa_notified", true);
                    $app.save(e.record);
                }
            } catch (err) {
                $app.logger().error("Gagal kirim WA FlowKirim", "error", err, "receipt", receiptNo);
            }
        }
    }
}, "transactions");

// 3. ENDPOINT PUBLIK AMAN UNTUK PORTAL TRANSPARANSI (HANYA TOTAL AGREGAT, TANPA DATA PRIBADI)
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
