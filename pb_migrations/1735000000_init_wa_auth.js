// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
    // 1. BUAT COLLECTION 'wa_tokens' UNTUK MAGIC LINK & RATE LIMITER (Sesuai struktur authOtpChallenges)
    let waTokens;
    try {
        waTokens = app.findCollectionByNameOrId("wa_tokens");
    } catch (_) {
        waTokens = new Collection({
            name: "wa_tokens",
            type: "base",
            // Kunci semua akses API publik (hanya bisa diakses dari pb_hooks server-side)
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                {
                    name: "flowId",
                    type: "text",
                    required: false,
                    max: 64
                },
                {
                    name: "purpose",
                    type: "select",
                    required: false,
                    maxSelect: 1,
                    values: ["register-muzakki", "login", "reset-password", "verify-contact"]
                },
                {
                    name: "phone",
                    type: "text",
                    required: true,
                    min: 9,  // Disesuaikan karena ada nomor 10 digit di persons (misal: 0818283015)
                    max: 25
                },
                {
                    name: "token",
                    type: "text",
                    required: true,
                    min: 16,
                    max: 64
                },
                {
                    name: "used",
                    type: "bool"
                },
                {
                    name: "attempts",
                    type: "number",
                    min: 0,
                    max: 10
                },
                {
                    name: "expires_at",
                    type: "date",
                    required: true
                },
                {
                    name: "verified_at",
                    type: "date",
                    required: false
                },
                {
                    name: "created",
                    type: "autodate",
                    onCreate: true,
                    onUpdate: false
                }
            ],
            indexes: [
                "CREATE UNIQUE INDEX idx_wa_tokens_token ON wa_tokens (token)",
                "CREATE INDEX idx_wa_tokens_phone_created ON wa_tokens (phone, created)"
            ]
        });
        app.save(waTokens);
    }

    // 2. SESUAIKAN FIELD PADA COLLECTION 'users' AGAR COCOK DENGAN SCHEMA SIZISNUR
    const users = app.findCollectionByNameOrId("users");

    // Field 'phone' (min: 9 karena beberapa nomor di data memiliki 10 digit atau berawalan 65...)
    if (!users.fields.getByName("phone")) {
        users.fields.add(new TextField({
            name: "phone",
            required: false,
            min: 9,
            max: 25
        }));
    }

    // Field 'role' (Kapitalisasi & daftar lengkap sesuai data.users di backup.json)
    if (!users.fields.getByName("role")) {
        users.fields.add(new SelectField({
            name: "role",
            required: false,
            maxSelect: 1,
            values: [
                "Admin",
                "Pengurus",
                "Amil",
                "Operator",
                "Bendahara",
                "Relawan",
                "Muzakki",
                "Mustahik"
            ]
        }));
    }

    // Field tambahan dari entitas 'users' di backup.json untuk konsistensi profil & multi-tenant
    if (!users.fields.getByName("tenantId")) {
        users.fields.add(new TextField({
            name: "tenantId",
            required: false,
            max: 64
        }));
    }

    if (!users.fields.getByName("callName")) {
        users.fields.add(new TextField({
            name: "callName",
            required: false,
            max: 100
        }));
    }

    if (!users.fields.getByName("address")) {
        users.fields.add(new TextField({
            name: "address",
            required: false,
            max: 500
        }));
    }

    if (!users.fields.getByName("personId")) {
        users.fields.add(new TextField({
            name: "personId",
            required: false,
            max: 64
        }));
    }

    if (!users.fields.getByName("accountId")) {
        users.fields.add(new TextField({
            name: "accountId",
            required: false,
            max: 64
        }));
    }

    if (!users.fields.getByName("photoUrl")) {
        users.fields.add(new URLField({
            name: "photoUrl",
            required: false
        }));
    }

    if (!users.fields.getByName("phoneVerifiedAt")) {
        users.fields.add(new DateField({
            name: "phoneVerifiedAt",
            required: false
        }));
    }

    if (!users.fields.getByName("active")) {
        users.fields.add(new BoolField({
            name: "active"
        }));
    }

    // Tambahkan unique index pada kolom phone di tabel users (mengizinkan kosong/null jika registrasi via email/OAuth2)
    const hasPhoneIndex = users.indexes.some((idx) => idx.includes("idx_users_phone_unique"));
    if (!hasPhoneIndex) {
        users.indexes.push(
            "CREATE UNIQUE INDEX idx_users_phone_unique ON users (phone) WHERE phone != ''"
        );
    }

    app.save(users);

}, (app) => {
    // ROLLBACK MIGRASI (JIKA DIJALANKAN ./pocketbase migrate down)
    try {
        const waTokens = app.findCollectionByNameOrId("wa_tokens");
        app.delete(waTokens);
    } catch (_) {}

    try {
        const users = app.findCollectionByNameOrId("users");
        const addedFields = [
            "phone",
            "role",
            "tenantId",
            "callName",
            "address",
            "personId",
            "accountId",
            "photoUrl",
            "phoneVerifiedAt",
            "active"
        ];
        addedFields.forEach((fieldName) => {
            if (users.fields.getByName(fieldName)) {
                users.fields.removeByName(fieldName);
            }
        });
        users.indexes = users.indexes.filter((idx) => !idx.includes("idx_users_phone_unique"));
        app.save(users);
    } catch (_) {}
});

migrate((app) => {
    // 1. COLLECTION: wa_outbox (Antrean Pesan Outbound Terkontrol)
    const waOutbox = new Collection({
        name: "wa_outbox",
        type: "base",
        listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
        fields: [
            { name: "phone", type: "text", required: true },
            { name: "category", type: "select", values: ["transaksi", "kartu_muzakki", "mustahik_confirm", "ramadhan_15"], maxSelect: 1 },
            { name: "message", type: "text", required: true },
            { name: "media_url", type: "url", required: false }, // Untuk file kartu/kwitansi
            { name: "status", type: "select", values: ["pending", "sent", "failed"], maxSelect: 1 },
            { name: "scheduled_at", type: "date", required: true },
            { name: "sent_at", type: "date", required: false },
            { name: "error_log", type: "text", required: false }
        ],
        indexes: [
            "CREATE INDEX idx_wa_outbox_queue ON wa_outbox (status, category, scheduled_at)"
        ]
    });
    app.save(waOutbox);

    // 2. COLLECTION: mustahik_verifications (Handshake 2 Tahap Admin <-> Mustahik)
    const mustahikVerif = new Collection({
        name: "mustahik_verifications",
        type: "base",
        listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
        fields: [
            { name: "mustahik_id", type: "text", required: true },
            { name: "tenant_id", type: "text", required: true },
            { name: "phone", type: "text", required: true },
            { name: "admin_pin", type: "text", required: true }, // 6 digit tampil di layar Admin
            { name: "url_token", type: "text", required: true }, // Token unik untuk link web
            { name: "step", type: "select", values: ["waiting_wa_reply", "waiting_pin_input", "completed", "expired"], maxSelect: 1 },
            { name: "expires_at", type: "date", required: true }
        ]
    });
    app.save(mustahikVerif);

    // 3. COLLECTION: ramadhan_campaigns (Pengunci Idempotency 1x Per Periode Ramadhan)
    const ramadhanCamp = new Collection({
        name: "ramadhan_campaigns",
        type: "base",
        listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
        fields: [
            { name: "hijri_year", type: "text", required: true }, // Misal: "1448H"
            { name: "triggered_by", type: "select", values: ["admin_manual", "system_auto_15"], maxSelect: 1 },
            { name: "total_queued", type: "number" }
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_ramadhan_year ON ramadhan_campaigns (hijri_year)"
        ]
    });
    app.save(ramadhanCamp);
});
