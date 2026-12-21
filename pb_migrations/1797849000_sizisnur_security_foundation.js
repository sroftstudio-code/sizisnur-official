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

migrate((app) => {
    const users = app.findCollectionByNameOrId("users");

    let tenants;
    try {
        tenants = app.findCollectionByNameOrId("tenants");
    } catch (_) {
        tenants = new Collection({
            type: "base",
            name: "tenants",
            // Tenant records are read through allowlisted custom API responses.
            // Direct client CRUD is intentionally locked.
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new TextField({ name: "slug", required: true, min: 2, max: 80 }),
                new TextField({ name: "name", required: true, min: 2, max: 160 }),
                new SelectField({
                    name: "status",
                    required: true,
                    maxSelect: 1,
                    values: ["active", "suspended", "archived"]
                }),
                new TextField({ name: "timezone", required: false, max: 64 }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false }),
                new AutodateField({ name: "updated", onCreate: true, onUpdate: true })
            ],
            indexes: [
                "CREATE UNIQUE INDEX idx_sizisnur_tenants_slug ON tenants (slug)",
                "CREATE INDEX idx_sizisnur_tenants_status ON tenants (status)"
            ]
        });
        app.save(tenants);
    }

    let memberships;
    try {
        memberships = app.findCollectionByNameOrId("tenant_memberships");
    } catch (_) {
        memberships = new Collection({
            type: "base",
            name: "tenant_memberships",
            // Users can inspect only their active memberships. All membership
            // writes remain server/superuser-only until dedicated admin flows exist.
            listRule: 'user = @request.auth.id && status = "active"',
            viewRule: 'user = @request.auth.id && status = "active"',
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new RelationField({
                    name: "user",
                    required: true,
                    maxSelect: 1,
                    collectionId: users.id,
                    cascadeDelete: false
                }),
                new RelationField({
                    name: "tenant",
                    required: true,
                    maxSelect: 1,
                    collectionId: tenants.id,
                    cascadeDelete: false
                }),
                new SelectField({
                    name: "role",
                    required: true,
                    maxSelect: 1,
                    values: SIZISNUR_TENANT_ROLES
                }),
                new SelectField({
                    name: "status",
                    required: true,
                    maxSelect: 1,
                    values: ["active", "invited", "suspended", "revoked"]
                }),
                new RelationField({
                    name: "invitedBy",
                    required: false,
                    maxSelect: 1,
                    collectionId: users.id,
                    cascadeDelete: false
                }),
                new DateField({ name: "activatedAt", required: false }),
                new DateField({ name: "revokedAt", required: false }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false }),
                new AutodateField({ name: "updated", onCreate: true, onUpdate: true })
            ],
            indexes: [
                'CREATE UNIQUE INDEX idx_sizisnur_membership_user_tenant ON tenant_memberships ("user", "tenant")',
                'CREATE INDEX idx_sizisnur_membership_user_status ON tenant_memberships ("user", status)',
                'CREATE INDEX idx_sizisnur_membership_tenant_status ON tenant_memberships ("tenant", status)'
            ]
        });
        app.save(memberships);
    }

    try {
        app.findCollectionByNameOrId("security_audit_events");
    } catch (_) {
        const auditEvents = new Collection({
            type: "base",
            name: "security_audit_events",
            // Append-only from the application perspective. No public CRUD API.
            listRule: null,
            viewRule: null,
            createRule: null,
            updateRule: null,
            deleteRule: null,
            fields: [
                new RelationField({
                    name: "actor",
                    required: false,
                    maxSelect: 1,
                    collectionId: users.id,
                    cascadeDelete: false
                }),
                new RelationField({
                    name: "tenant",
                    required: false,
                    maxSelect: 1,
                    collectionId: tenants.id,
                    cascadeDelete: false
                }),
                new TextField({ name: "eventName", required: true, min: 2, max: 120 }),
                new SelectField({
                    name: "outcome",
                    required: true,
                    maxSelect: 1,
                    values: ["success", "denied", "failure"]
                }),
                new TextField({ name: "resourceType", required: false, max: 80 }),
                new TextField({ name: "resourceId", required: false, max: 128 }),
                new TextField({ name: "requestId", required: false, max: 128 }),
                new JSONField({ name: "metadata", required: false }),
                new AutodateField({ name: "created", onCreate: true, onUpdate: false })
            ],
            indexes: [
                "CREATE INDEX idx_sizisnur_security_audit_created ON security_audit_events (created)",
                "CREATE INDEX idx_sizisnur_security_audit_event ON security_audit_events (eventName, outcome)"
            ]
        });
        app.save(auditEvents);
    }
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
