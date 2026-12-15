// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
    // 1. BUAT COLLECTION 'wa_tokens' UNTUK MAGIC LINK & RATE LIMITER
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
                    name: "phone",
                    type: "text",
                    required: true,
                    min: 10,
                    max: 20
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
                    name: "expires_at",
                    type: "date",
                    required: true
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

    // 2. TAMBAHKAN FIELD 'phone' & 'role' PADA COLLECTION 'users'
    const users = app.findCollectionByNameOrId("users");

    if (!users.fields.getByName("phone")) {
        users.fields.add(new TextField({
            name: "phone",
            required: false,
            min: 10,
            max: 20
        }));
    }

    if (!users.fields.getByName("role")) {
        users.fields.add(new SelectField({
            name: "role",
            required: false,
            maxSelect: 1,
            values: ["muzakki", "amil", "mustahik", "pengurus", "admin"]
        }));
    }

    // Tambahkan unique index pada kolom phone di tabel users (mengizinkan kosong/null jika login OAuth2)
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
        users.fields.removeByName("phone");
        users.fields.removeByName("role");
        users.indexes = users.indexes.filter((idx) => !idx.includes("idx_users_phone_unique"));
        app.save(users);
    } catch (_) {}
});
