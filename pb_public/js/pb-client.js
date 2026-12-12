// Pastikan script SDK PocketBase UMD dimuat di index.html sebelum file ini:
// <script src="https://jsdelivr.net"></script>

window.SIZISNUR_PB = (function () {
    // Otomatis mengikuti domain tempat aplikasi di-host (lokal maupun production)
    const pb = new PocketBase(window.location.origin);

    // Matikan auto-cancellation agar request paralel di dashboard tidak saling membatalkan
    pb.autoCancellation(false);

    async function loginWithOAuth(providerName) {
        // providerName: 'google' | 'facebook' | 'microsoft'
        return await pb.collection("users").authWithOAuth2({
            provider: providerName
        });
    }

    async function fetchPublicSummary() {
        const res = await fetch("/api/public/summary");
        return await res.json();
    }

    return {
        client: pb,
        loginWithOAuth,
        fetchPublicSummary
    };
})();
