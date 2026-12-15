async function confirmWhatsAppLogin(tokenFromUrl) {
    const res = await fetch("/api/wa-auth/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenFromUrl })
    });

    const result = await res.json();
    if (!res.ok) {
        throw new Error(result.error || "Verifikasi gagal");
    }

    // Jika memakai PocketBase JS SDK:
    // pb.authStore.save(result.token, result.record);

    // Atau jika memakai fetch manual di Vanilla JS:
    localStorage.setItem("pocketbase_auth", JSON.stringify({
        token: result.token,
        model: result.record
    }));

    window.location.hash = "#/dashboard";
}
