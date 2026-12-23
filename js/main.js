// ==========================================
// 8. ТОЧКА ВХОДУ: ЗАВАНТАЖЕННЯ СПРАЙТІВ ТА СТАРТ
// ==========================================
function preloadSprites() {
  SPRITE_FILES.forEach((name) => {
    const img = new Image();
    img.onerror = () => {
      if (SPRITES[name] === img) SPRITES[name] = null;
    };
    img.src = `assets/${name}.png`;
    SPRITES[name] = img;
  });
  ["coffee_machine", "leaderboard_stand"].forEach((name) => {
    if (SPRITES[name]) return;
    fetch(`assets/${name}.png`)
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (!blob) return;
        const img = new Image();
        img.onload = () => { SPRITES[name] = img; };
        img.onerror = () => {};
        img.src = URL.createObjectURL(blob);
      })
      .catch(() => {});
  });
}

document.addEventListener("DOMContentLoaded", () => {
  document.addEventListener("pointerdown", primeAudioContext);
  document.addEventListener("keydown", primeAudioContext);
  document.addEventListener("keydown", handleGlobalKeyDown);
  document.addEventListener("keydown", handleHubKeyDown);
  document.addEventListener("keyup", handleHubKeyUp);
  window.addEventListener("blur", () => {
    hub.keys.clear();
    game.keys.clear();
  });
  preloadSprites();
  applySettings();
  renderProfile();
  renderLoadout();
  renderLeaderboard();
  renderEnemyGuide();
  drawGame();

  updateNavAccess();
  if (state.profile) {
    const legacySteps = { "step-loadout": "step-hub" };
    if (legacySteps[state.activeStep]) state.activeStep = legacySteps[state.activeStep];
    const validSteps = ["step-mode", "step-hub", "step-level", "step-arena"];
    if (!validSteps.includes(state.activeStep)) state.activeStep = "step-mode";
    goToStep(state.activeStep);
    if (state.activeStep === "step-arena") document.getElementById("btn-restart-level")?.classList.remove("hidden");
  }
  renderFlow();

  bindUIEvents();

  document.addEventListener("keydown", (e) => {
    if (typeof isAdminMenuOpen === "function" && isAdminMenuOpen()) return;
    if (game.isRunning || ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    if (e.shiftKey && e.code === "KeyE" && state.profile) {
      buyCoffee();
    }

    const loadoutModal = document.getElementById("loadout-modal");
    if (e.code === "KeyX" && hub.modalOpen && loadoutModal && !loadoutModal.classList.contains("hidden")) {
      clearActiveLoadout();
      showToast("Слоти очищено (KeyX)");
    }
  });
});
