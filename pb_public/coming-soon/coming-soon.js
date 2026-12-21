(() => {
  "use strict";
  const THEME_KEY = "sizisnur_theme";
  const button = document.getElementById("theme-toggle");
  function updateThemeButton() {
    if (!button) return;
    const isDark = document.body.classList.contains("dark");
    button.textContent = isDark ? "☼ Tema terang" : "◐ Tema gelap";
    button.setAttribute("aria-label", isDark ? "Gunakan tema terang" : "Gunakan tema gelap");
    button.setAttribute("aria-pressed", String(isDark));
  }
  try {
    document.body.classList.toggle("dark", window.localStorage.getItem(THEME_KEY) === "dark");
  } catch (_error) {}
  updateThemeButton();
  button?.addEventListener("click", () => {
    const isDark = !document.body.classList.contains("dark");
    document.body.classList.toggle("dark", isDark);
    try { window.localStorage.setItem(THEME_KEY, isDark ? "dark" : "light"); } catch (_error) {}
    updateThemeButton();
  });
})();
