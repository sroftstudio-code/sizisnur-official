// <reference path="../pb_data/types.d.ts" />

// Create a collection from plain field schema objects, persist it first, then
// add indexes in a second save. This follows PocketBase's collection creation
// contract and makes missing-field failures explicit before SQLite index SQL.
function sizisnurEnsureBaseCollection(app, config) {
    let collection;
    try {
        collection = app.findCollectionByNameOrId(config.name);
    } catch (_) {
        collection = new Collection({
            name: config.name,
            type: "base",
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: config.fields,
            indexes: []
        });
        app.save(collection);
        collection = app.findCollectionByNameOrId(config.name);
    }

    const missingFields = config.fields
        .map((field) => field.name)
        .filter((fieldName) => !collection.fields.getByName(fieldName));

    if (missingFields.length) {
        throw new Error(
            'Collection "' + config.name + '" exists but is missing required fields: ' +
            missingFields.join(", ") + ". Manual schema review is required."
        );
    }

    const existingIndexes = collection.indexes || [];
    let indexesChanged = false;
    for (const indexSql of config.indexes || []) {
        const indexName = indexSql.match(/INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s]+)/i);
        const name = indexName ? indexName[1] : "";
        if (!name || !existingIndexes.some((existing) => existing.includes(name))) {
            existingIndexes.push(indexSql);
            indexesChanged = true;
        }
    }

    if (indexesChanged) {
        collection.indexes = existingIndexes;
        app.save(collection);
    }

    return collection;
}

migrate((app) => {
    // 1. COLLECTION 'wa_tokens' UNTUK MAGIC LINK & RATE LIMITER.
    // Fields are declared as PocketBase schema objects; indexes are added only
    // after the collection and its columns have been persisted.
    sizisnurEnsureBaseCollection(app, {
        name: "wa_tokens",
        fields: [
            { type: "text", name: "flowId", required: false, max: 64 },
            {
                type: "select",
                name: "purpose",
                required: false,
                maxSelect: 1,
                values: ["register-muzakki", "login", "reset-password", "verify-contact"]
            },
            { type: "text", name: "phone", required: true, min: 9, max: 25 },
            { type: "text", name: "token", required: true, min: 16, max: 64 },
            { type: "bool", name: "used" },
            { type: "number", name: "attempts", min: 0, max: 10 },
            { type: "date", name: "expires_at", required: true },
            { type: "date", name: "verified_at", required: false },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false }
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_wa_tokens_token ON wa_tokens (token)",
            "CREATE INDEX idx_wa_tokens_phone_created ON wa_tokens (phone, created)"
        ]
    });

    // 2. SESUAIKAN FIELD PADA COLLECTION 'users'. These fields are added to an
    // existing Auth collection, so PocketBase's typed Field constructors are
    // intentionally used with FieldsList.add().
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
    sizisnurEnsureBaseCollection(app, {
        name: "wa_outbox",
        fields: [
            { type: "text", name: "phone", required: true, min: 9, max: 25 },
            {
                type: "select",
                name: "category",
                required: true,
                maxSelect: 1,
                values: ["transaksi", "kartu_muzakki", "mustahik_confirm", "ramadhan_15"]
            },
            { type: "text", name: "message", required: true },
            { type: "url", name: "media_url", required: false },
            {
                type: "select",
                name: "status",
                required: true,
                maxSelect: 1,
                values: ["pending", "sent", "failed"]
            },
            { type: "date", name: "scheduled_at", required: true },
            { type: "date", name: "sent_at", required: false },
            { type: "text", name: "error_log", required: false },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true }
        ],
        indexes: [
            "CREATE INDEX idx_wa_outbox_queue ON wa_outbox (status, category, scheduled_at)"
        ]
    });

    // 4. COLLECTION: mustahik_verifications
    sizisnurEnsureBaseCollection(app, {
        name: "mustahik_verifications",
        fields: [
            { type: "text", name: "mustahik_id", required: true, max: 64 },
            { type: "text", name: "tenant_id", required: true, max: 64 },
            { type: "text", name: "phone", required: true, min: 9, max: 25 },
            { type: "text", name: "admin_pin", required: true, min: 4, max: 12 },
            { type: "text", name: "url_token", required: true, min: 16, max: 128 },
            {
                type: "select",
                name: "step",
                required: true,
                maxSelect: 1,
                values: ["waiting_wa_reply", "waiting_pin_input", "completed", "expired"]
            },
            { type: "date", name: "expires_at", required: true },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true }
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_mustahik_verif_token ON mustahik_verifications (url_token)",
            "CREATE INDEX idx_mustahik_verif_phone_step ON mustahik_verifications (phone, step)"
        ]
    });

    // 5. COLLECTION: ramadhan_campaigns
    sizisnurEnsureBaseCollection(app, {
        name: "ramadhan_campaigns",
        fields: [
            { type: "text", name: "hijri_year", required: true, max: 16 },
            {
                type: "select",
                name: "triggered_by",
                required: true,
                maxSelect: 1,
                values: ["admin_manual", "system_auto_15"]
            },
            { type: "number", name: "total_queued", min: 0 },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false }
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_ramadhan_year ON ramadhan_campaigns (hijri_year)"
        ]
    });
}, (app) => {
    // Use only on disposable development databases. This rollback removes the
    // collections managed by this migration, not the Auth users collection.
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
