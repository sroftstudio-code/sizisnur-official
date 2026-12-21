/*
 * Dormant PocketBase client adapter for the incremental V5 migration.
 * This file is intentionally not included by index.html yet. It can be wired
 * into the SPA only after the server-authentication cutover is explicitly tested.
 */
(function (root) {
    'use strict';

    let instance = null;

    function getClient() {
        if (instance) return instance;

        if (typeof root.PocketBase !== 'function') {
            throw new Error('PocketBase SDK belum dimuat.');
        }

        const baseUrl = root.SIZISNUR_PB_URL || root.location.origin;
        instance = new root.PocketBase(baseUrl);
        instance.autoCancellation(false);
        return instance;
    }

    function requireAuthenticatedClient() {
        const client = getClient();
        if (!client.authStore || !client.authStore.isValid) {
            throw new Error('Autentikasi server diperlukan.');
        }
        return client;
    }

    async function getAccessContext() {
        const client = requireAuthenticatedClient();
        return client.send('/api/sizisnur/v1/context', { method: 'GET' });
    }

    async function getTenantMembership(tenantId) {
        const normalizedId = String(tenantId || '').trim();
        if (!normalizedId || normalizedId.length > 64) {
            throw new TypeError('tenantId tidak valid.');
        }

        const client = requireAuthenticatedClient();
        return client.send(
            '/api/sizisnur/v1/tenants/' + encodeURIComponent(normalizedId) + '/membership',
            { method: 'GET' }
        );
    }

    async function loginWithOAuth(providerName) {
        const allowedProviders = ['google', 'facebook', 'microsoft'];
        if (allowedProviders.indexOf(providerName) === -1) {
            throw new TypeError('Provider OAuth tidak didukung.');
        }
        return getClient().collection('users').authWithOAuth2({ provider: providerName });
    }

    root.SIZISNUR_PB = Object.freeze({
        getClient: getClient,
        getAccessContext: getAccessContext,
        getTenantMembership: getTenantMembership,
        loginWithOAuth: loginWithOAuth
    });
})(window);
