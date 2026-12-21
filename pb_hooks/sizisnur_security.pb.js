// Sprint 1 security boundary.
// These endpoints expose only server-derived identity and tenant membership.
// Do not accept role, userId, or tenant ownership from a request body.

const SIZISNUR_V5_TENANT_ROLES = [
    "Admin",
    "Pengurus",
    "Operator",
    "Amil",
    "Bendahara",
    "Relawan",
    "Muzakki"
];

function sizisnurIsTrustedUserAuth(authRecord) {
    if (!authRecord || authRecord.isSuperuser()) return false;

    try {
        return authRecord.collection().name === "users";
    } catch (_) {
        return false;
    }
}

function sizisnurTenantContextFromMembership(membership) {
    const role = membership.getString("role");
    const tenantId = membership.getString("tenant");

    if (SIZISNUR_V5_TENANT_ROLES.indexOf(role) === -1 || !tenantId) {
        return null;
    }

    let tenant;
    try {
        tenant = $app.findRecordById("tenants", tenantId);
    } catch (_) {
        return null;
    }

    if (tenant.getString("status") !== "active") {
        return null;
    }

    return {
        membershipId: membership.id,
        tenant: {
            id: tenant.id,
            slug: tenant.getString("slug"),
            name: tenant.getString("name")
        },
        role: role,
        status: "active"
    };
}

function sizisnurSetNoStore(e) {
    e.response.header().set("Cache-Control", "no-store, private");
    e.response.header().set("Vary", "Authorization");
}

// GET /api/sizisnur/v1/context
// Returns the authenticated user identifier and active tenant memberships only.
routerAdd("GET", "/api/sizisnur/v1/context", (e) => {
    sizisnurSetNoStore(e);

    const authRecord = e.auth;
    if (!sizisnurIsTrustedUserAuth(authRecord)) {
        return e.json(401, { error: "authentication_required" });
    }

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
        if (records[i].getString("status") !== "active") continue;
        const item = sizisnurTenantContextFromMembership(records[i]);
        if (item) memberships.push(item);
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
    sizisnurSetNoStore(e);

    const authRecord = e.auth;
    if (!sizisnurIsTrustedUserAuth(authRecord)) {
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

    const context = sizisnurTenantContextFromMembership(membership);
    if (!context) {
        return e.json(404, { error: "membership_not_found" });
    }

    return e.json(200, {
        user: { id: authRecord.id },
        membership: context
    });
}, $apis.requireAuth("users"));
