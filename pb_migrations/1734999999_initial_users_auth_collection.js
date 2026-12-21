// Bootstrap the PocketBase auth collection expected by the existing
// 1735000000_init_wa_auth migration. Existing users collections are preserved.
// This migration intentionally keeps the collection on rollback to avoid
// deleting user identities or credentials during schema rollback.

migrate((app) => {
    let existing = null;
    try {
        existing = app.findCollectionByNameOrId("users");
    } catch (_) {
        // Fresh PocketBase installations do not have an application users collection.
    }

    if (existing) {
        if (existing.type !== "auth") {
            throw new Error('Collection "users" exists but is not an Auth collection. Manual schema review is required.');
        }
        return;
    }

    const users = new Collection({
        type: "auth",
        name: "users",
        // Users can view only their own safe record. User creation and mutation
        // are server-controlled until explicit onboarding/account APIs exist.
        listRule: "id = @request.auth.id",
        viewRule: "id = @request.auth.id",
        createRule: null,
        updateRule: null,
        deleteRule: null,
        manageRule: null,
        passwordAuth: {
            enabled: false,
            identityFields: ["email"]
        },
        oauth2: {
            enabled: false,
            providers: []
        }
    });

    app.save(users);
}, (app) => {
    // Deliberately non-destructive: users may have been created after migration,
    // and a previously-existing users collection is never owned by this migration.
});
