routerAdd("POST", "/api/wa-verify/request", (e) => {
    const data = new DynamicModel({ phone: "" });
    e.bindBody(data);

    // Format nomor ke standar 628xxx
    let phone = data.phone.replace(/\D/g, "");
    if (phone.startsWith("0")) phone = "62" + phone.slice(1);

    // Buat token acak 32 karakter
    const token = $security.randomString(32);

    // Simpan ke collection 'wa_tokens' (buat collection ini di Admin UI PocketBase)
    const collection = $app.findCollectionByNameOrId("wa_tokens");
    const record = new Record(collection);
    record.set("phone", phone);
    record.set("token", token);
    record.set("used", false);
    $app.save(record);

    const verifyUrl = `https://domainkamu.com{token}`;
    const authHeader = "Basic " + btoa("admin:PasswordKuat123");

    const res = $http.send({
        url: "http://127.0.0",
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": authHeader
        },
        body: JSON.stringify({
            phone: phone + "@s.whatsapp.net",
            message: `Klik link berikut untuk verifikasi akun Anda (berlaku 5 menit):\n${verifyUrl}`
        })
    });

    if (res.statusCode !== 200) {
        return e.json(500, { error: "Gagal mengirim pesan WhatsApp" });
    }

    return e.json(200, { message: "Link verifikasi terkirim" });
});
