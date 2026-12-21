// <reference path="../pb_data/types.d.ts" />
// Sprint 1: server-authoritative tenant membership and security audit foundation.
// V5 browser records are intentionally NOT imported by this migration.

const SIZISNUR_TENANT_ROLES = [
    "Admin",
    "Pengurus",
    "Operator",
    "Amil",
    "Bendahara",
    "Relawan",
    "Muzakki"
];

// New collections use plain PocketBase field schema objects. Persist the fields
// before adding SQL indexes, then verify that the stored schema contains every
// expected field. This gives fresh-install failures a useful, deterministic error.
function sizisnurEnsureSecurityCollection(app, config) {
    let collection;
    try {
        collection = app.findCollectionByNameOrId(config.name);
    } catch (_) {
        collection = new Collection({
            type: "base",
            name: config.name,
            listRule: config.listRule === undefined ? null : config.listRule,
            viewRule: config.viewRule === undefined ? null : config.viewRule,
            createRule: config.createRule === undefined ? null : config.createRule,
            updateRule: config.updateRule === undefined ? null : config.updateRule,
            deleteRule: config.deleteRule === undefined ? null : config.deleteRule,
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
        const indexMatch = indexSql.match(/INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s]+)/i);
        const indexName = indexMatch ? indexMatch[1] : "";
        if (!indexName || !existingIndexes.some((existing) => existing.includes(indexName))) {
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
    const users = app.findCollectionByNameOrId("users");

    const tenants = sizisnurEnsureSecurityCollection(app, {
        name: "tenants",
        fields: [
            { type: "text", name: "slug", required: true, min: 2, max: 80 },
            { type: "text", name: "name", required: true, min: 2, max: 160 },
            {
                type: "select",
                name: "status",
                required: true,
                maxSelect: 1,
                values: ["active", "suspended", "archived"]
            },
            { type: "text", name: "timezone", required: false, max: 64 },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true }
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_sizisnur_tenants_slug ON tenants (slug)",
            "CREATE INDEX idx_sizisnur_tenants_status ON tenants (status)"
        ]
    });

    const memberships = sizisnurEnsureSecurityCollection(app, {
        name: "tenant_memberships",
        // Users can inspect only their active memberships. All membership
        // writes remain server/superuser-only until dedicated admin flows exist.
        listRule: 'user = @request.auth.id && status = "active"',
        viewRule: 'user = @request.auth.id && status = "active"',
        fields: [
            {
                type: "relation",
                name: "user",
                required: true,
                maxSelect: 1,
                collectionId: users.id,
                cascadeDelete: false
            },
            {
                type: "relation",
                name: "tenant",
                required: true,
                maxSelect: 1,
                collectionId: tenants.id,
                cascadeDelete: false
            },
            { type: "select", name: "role", required: true, maxSelect: 1, values: SIZISNUR_TENANT_ROLES },
            {
                type: "select",
                name: "status",
                required: true,
                maxSelect: 1,
                values: ["active", "invited", "suspended", "revoked"]
            },
            {
                type: "relation",
                name: "invitedBy",
                required: false,
                maxSelect: 1,
                collectionId: users.id,
                cascadeDelete: false
            },
            { type: "date", name: "activatedAt", required: false },
            { type: "date", name: "revokedAt", required: false },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true }
        ],
        indexes: [
            'CREATE UNIQUE INDEX idx_sizisnur_membership_user_tenant ON tenant_memberships ("user", "tenant")',
            'CREATE INDEX idx_sizisnur_membership_user_status ON tenant_memberships ("user", status)',
            'CREATE INDEX idx_sizisnur_membership_tenant_status ON tenant_memberships ("tenant", status)'
        ]
    });

    sizisnurEnsureSecurityCollection(app, {
        name: "security_audit_events",
        fields: [
            {
                type: "relation",
                name: "actor",
                required: false,
                maxSelect: 1,
                collectionId: users.id,
                cascadeDelete: false
            },
            {
                type: "relation",
                name: "tenant",
                required: false,
                maxSelect: 1,
                collectionId: tenants.id,
                cascadeDelete: false
            },
            { type: "text", name: "eventName", required: true, min: 2, max: 120 },
            {
                type: "select",
                name: "outcome",
                required: true,
                maxSelect: 1,
                values: ["success", "denied", "failure"]
            },
            { type: "text", name: "resourceType", required: false, max: 80 },
            { type: "text", name: "resourceId", required: false, max: 128 },
            { type: "text", name: "requestId", required: false, max: 128 },
            { type: "json", name: "metadata", required: false },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false }
        ],
        indexes: [
            "CREATE INDEX idx_sizisnur_security_audit_created ON security_audit_events (created)",
            "CREATE INDEX idx_sizisnur_security_audit_event ON security_audit_events (eventName, outcome)"
        ]
    });
}, (app) => {
    // Reverse dependency order. No existing V5 browser data is touched.
    for (const collectionName of ["security_audit_events", "tenant_memberships", "tenants"]) {
        try {
            const collection = app.findCollectionByNameOrId(collectionName);
            app.delete(collection);
        } catch (_) {
            // Collection was not created by this migration or is already absent.
        }
    }
});
