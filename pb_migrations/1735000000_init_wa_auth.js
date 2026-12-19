// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
    // 1. BUAT COLLECTION 'wa_tokens' UNTUK MAGIC LINK & RATE LIMITER
    try {
        app.findCollectionByNameOrId("wa_tokens");
    } catch (_) {
        const waTokens = new Collection({
            name: "wa_tokens",
            type: "base",
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new TextField({ name: "flowId", required: false, max: 64 }),
                new SelectField({
                    name: "purpose",
                    required: false,
                    maxSelect: 1,
                    values: ["register-muzakki", "login", "reset-password", "verify-contact"]
                }),
                new TextField({ name: "phone", required: true, min: 9, max: 25 }),
                new TextField({ name: "token", required: true, min: 16, max: 64 }),
                new BoolField({ name: "used" }),
                new NumberField({ name: "attempts", min: 0, max: 10 }),
                new DateField({ name: "expires_at", required: true }),
                new DateField({ name: "verified_at", required: false }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false })
            ],
            indexes: [
                "CREATE UNIQUE INDEX idx_wa_tokens_token ON wa_tokens (token)",
                "CREATE INDEX idx_wa_tokens_phone_created ON wa_tokens (phone, created)"
            ]
        });
        app.save(waTokens);
    }

    // 2. SESUAIKAN FIELD PADA COLLECTION 'users'
    const users = app.findCollectionByNameOrId("users");

    if (!users.fields.getByName("phone")) {
        users.fields.add(new TextField({ name: "phone", required: false, min: 9, max: 25 }));
    }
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
    if (!users.fields.getByName("tenantId")) {
        users.fields.add(new TextField({ name: "tenantId", required: false, max: 64 }));
    }
    if (!users.fields.getByName("callName")) {
        users.fields.add(new TextField({ name: "callName", required: false, max: 100 }));
    }
    if (!users.fields.getByName("address")) {
        users.fields.add(new TextField({ name: "address", required: false, max: 500 }));
    }
    if (!users.fields.getByName("personId")) {
        users.fields.add(new TextField({ name: "personId", required: false, max: 64 }));
    }
    if (!users.fields.getByName("accountId")) {
        users.fields.add(new TextField({ name: "accountId", required: false, max: 64 }));
    }
    if (!users.fields.getByName("photoUrl")) {
        users.fields.add(new URLField({ name: "photoUrl", required: false }));
    }
    if (!users.fields.getByName("phoneVerifiedAt")) {
        users.fields.add(new DateField({ name: "phoneVerifiedAt", required: false }));
    }
    if (!users.fields.getByName("active")) {
        users.fields.add(new BoolField({ name: "active" }));
    }

    const hasPhoneIndex = users.indexes.some((idx) => idx.includes("idx_users_phone_unique"));
    if (!hasPhoneIndex) {
        users.indexes.push(
            "CREATE UNIQUE INDEX idx_users_phone_unique ON users (phone) WHERE phone != ''"
        );
    }
    app.save(users);

    // 3. COLLECTION: wa_outbox
    try {
        app.findCollectionByNameOrId("wa_outbox");
    } catch (_) {
        const waOutbox = new Collection({
            name: "wa_outbox",
            type: "base",
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new TextField({ name: "phone", required: true, min: 9, max: 25 }),
                new SelectField({
                    name: "category",
                    required: true,
                    maxSelect: 1,
                    values: ["transaksi", "kartu_muzakki", "mustahik_confirm", "ramadhan_15"]
                }),
                new TextField({ name: "message", required: true }),
                new URLField({ name: "media_url", required: false }),
                new SelectField({
                    name: "status",
                    required: true,
                    maxSelect: 1,
                    values: ["pending", "sent", "failed"]
                }),
                new DateField({ name: "scheduled_at", required: true }),
                new DateField({ name: "sent_at", required: false }),
                new TextField({ name: "error_log", required: false }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false }),
                new AutodateField({ name: "updated", onCreate: true, onUpdate: true })
            ],
            indexes: [
                "CREATE INDEX idx_wa_outbox_queue ON wa_outbox (status, category, scheduled_at)"
            ]
        });
        app.save(waOutbox);
    }

    // 4. COLLECTION: mustahik_verifications
    try {
        app.findCollectionByNameOrId("mustahik_verifications");
    } catch (_) {
        const mustahikVerif = new Collection({
            name: "mustahik_verifications",
            type: "base",
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new TextField({ name: "mustahik_id", required: true, max: 64 }),
                new TextField({ name: "tenant_id", required: true, max: 64 }),
                new TextField({ name: "phone", required: true, min: 9, max: 25 }),
                new TextField({ name: "admin_pin", required: true, min: 4, max: 12 }),
                new TextField({ name: "url_token", required: true, min: 16, max: 128 }),
                new SelectField({
                    name: "step",
                    required: true,
                    maxSelect: 1,
                    values: ["waiting_wa_reply", "waiting_pin_input", "completed", "expired"]
                }),
                new DateField({ name: "expires_at", required: true }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false }),
                new AutodateField({ name: "updated", onCreate: true, onUpdate: true })
            ],
            indexes: [
                "CREATE UNIQUE INDEX idx_mustahik_verif_token ON mustahik_verifications (url_token)",
                "CREATE INDEX idx_mustahik_verif_phone_step ON mustahik_verifications (phone, step)"
            ]
        });
        app.save(mustahikVerif);
    }

    // 5. COLLECTION: ramadhan_campaigns
    try {
        app.findCollectionByNameOrId("ramadhan_campaigns");
    } catch (_) {
        const ramadhanCamp = new Collection({
            name: "ramadhan_campaigns",
            type: "base",
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new TextField({ name: "hijri_year", required: true, max: 16 }),
                new SelectField({
                    name: "triggered_by",
                    required: true,
                    maxSelect: 1,
                    values: ["admin_manual", "system_auto_15"]
                }),
                new NumberField({ name: "total_queued", min: 0 }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false })
            ],
            indexes: [
                "CREATE UNIQUE INDEX idx_ramadhan_year ON ramadhan_campaigns (hijri_year)"
            ]
        });
        app.save(ramadhanCamp);
    }
}, (app) => {
    for (const colName of ["ramadhan_campaigns", "mustahik_verifications", "wa_outbox", "wa_tokens"]) {
        try {
            const col = app.findCollectionByNameOrId(colName);
            app.delete(col);
        } catch (_) {}
    }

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