// Sprint 1 security boundary.
// These endpoints expose only server-derived identity and tenant membership.
// Do not accept role, userId, or tenant ownership from a request body.
//
// Keep route dependencies inside each callback. The handlers must not rely on
// file-level lexical bindings when executed by the PocketBase route runtime.

// GET /api/sizisnur/v1/context
// Returns the authenticated user identifier and active tenant memberships only.
routerAdd("GET", "/api/sizisnur/v1/context", (e) => {
    e.response.header().set("Cache-Control", "no-store, private");
    e.response.header().set("Vary", "Authorization");

    const authRecord = e.auth;
    if (!authRecord || authRecord.isSuperuser()) {
        return e.json(401, { error: "authentication_required" });
    }

    try {
        if (authRecord.collection().name !== "users") {
            return e.json(401, { error: "authentication_required" });
        }
    } catch (_) {
        return e.json(401, { error: "authentication_required" });
    }

    const allowedRoles = [
        "Admin", "Pengurus", "Operator", "Amil", "Bendahara", "Relawan", "Muzakki"
    ];
    const records = $app.findRecordsByFilter(
        "tenant_memberships",
        'user = {:userId} && status = "active"',
        "created",
        101,
        0,
        { userId: authRecord.id }
    );

    const memberships = [];
    for (let i = 0; i < records.length && memberships.length < 100; i += 1) {
        const membership = records[i];
        if (membership.getString("status") !== "active") continue;

        const role = membership.getString("role");
        const tenantId = membership.getString("tenant");
        if (allowedRoles.indexOf(role) === -1 || !tenantId) continue;

        let tenant;
        try {
            tenant = $app.findRecordById("tenants", tenantId);
        } catch (_) {
            continue;
        }
        if (tenant.getString("status") !== "active") continue;

        memberships.push({
            membershipId: membership.id,
            tenant: {
                id: tenant.id,
                slug: tenant.getString("slug"),
                name: tenant.getString("name")
            },
            role: role,
            status: "active"
        });
    }

    return e.json(200, {
        user: { id: authRecord.id },
        memberships: memberships,
        truncated: records.length > 100
    });
}, $apis.requireAuth("users"));

// GET /api/sizisnur/v1/tenants/{tenantId}/membership
// Resolves a selected tenant against the authenticated user's active membership.
routerAdd("GET", "/api/sizisnur/v1/tenants/{tenantId}/membership", (e) => {
    e.response.header().set("Cache-Control", "no-store, private");
    e.response.header().set("Vary", "Authorization");

    const authRecord = e.auth;
    if (!authRecord || authRecord.isSuperuser()) {
        return e.json(401, { error: "authentication_required" });
    }

    try {
        if (authRecord.collection().name !== "users") {
            return e.json(401, { error: "authentication_required" });
        }
    } catch (_) {
        return e.json(401, { error: "authentication_required" });
    }

    const tenantId = String(e.request.pathValue("tenantId") || "");
    if (!tenantId || tenantId.length > 64) {
        return e.json(404, { error: "membership_not_found" });
    }

    let membership;
    try {
        membership = $app.findFirstRecordByFilter(
            "tenant_memberships",
            'user = {:userId} && tenant = {:tenantId} && status = "active"',
            { userId: authRecord.id, tenantId: tenantId }
        );
    } catch (_) {
        return e.json(404, { error: "membership_not_found" });
    }

    const role = membership.getString("role");
    const tenantRecordId = membership.getString("tenant");
    const allowedRoles = [
        "Admin", "Pengurus", "Operator", "Amil", "Bendahara", "Relawan", "Muzakki"
    ];
    if (allowedRoles.indexOf(role) === -1 || tenantRecordId !== tenantId) {
        return e.json(404, { error: "membership_not_found" });
    }

    let tenant;
    try {
        tenant = $app.findRecordById("tenants", tenantRecordId);
    } catch (_) {
        return e.json(404, { error: "membership_not_found" });
    }
    if (tenant.getString("status") !== "active") {
        return e.json(404, { error: "membership_not_found" });
    }

    return e.json(200, {
        user: { id: authRecord.id },
        membership: {
            membershipId: membership.id,
            tenant: {
                id: tenant.id,
                slug: tenant.getString("slug"),
                name: tenant.getString("name")
            },
            role: role,
            status: "active"
        }
    });
}, $apis.requireAuth("users"));
