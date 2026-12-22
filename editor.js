"use strict";

(() => {
  const { BioLayout, BioProfiles: profiles } = window;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const grid = document.getElementById("editor-grid");
  const select = document.getElementById("editor-profile");
  const preview = document.getElementById("mobile-preview");
  const save = document.getElementById("editor-save");
  const reset = document.getElementById("editor-reset");
  const saveState = document.getElementById("editor-save-state");
  const status = document.getElementById("editor-status");
  const announcement = document.getElementById("editor-announcement");
  const publicLink = document.getElementById("editor-public");
  const blocks = Object.fromEntries(Array.from(grid.querySelectorAll("[data-block]"), el => [el.dataset.block, el]));
  const drafts = new Map();
  const targetOrigin = location.protocol === "file:" ? "*" : location.origin;
  let currentProfile;
  let draft;
  let selected;
  let gesture;

  function sendPreview() {
    if (draft) preview.contentWindow.postMessage({ type: "vinculo:layout", profile: currentProfile, layout: draft.layout }, targetOrigin);
  }

  function dirty() {
    return BioLayout.keys.some(key => {
      const block = draft.layout[key];
      const saved = draft.baseline[key];
      return block.x !== saved.x || block.y !== saved.y || block.w !== saved.w || block.h !== saved.h;
    });
  }

  function updateSaveState() {
    const changed = dirty();
    save.disabled = !changed;
    reset.disabled = BioLayout.isOriginal(currentProfile, draft.layout);
    saveState.dataset.state = changed ? "dirty" : draft.stored ? "saved" : "original";
    const label = changed ? "Alterações por guardar" : draft.stored ? "Guardado neste navegador" : "Layout original";
    if (saveState.textContent !== label) saveState.textContent = label;
  }

  function renderLayout() {
    let bottom = 0;
    for (const key of BioLayout.keys) {
      const tile = blocks[key];
      const { x, y, w, h } = draft.layout[key];
      tile.style.setProperty("--x", x);
      tile.style.setProperty("--y", y);
      tile.style.setProperty("--w", w);
      tile.style.setProperty("--h", h);
      tile.toggleAttribute("data-short", h <= BioLayout.minH);
      bottom = Math.max(bottom, y + h);
    }
    grid.style.setProperty("--shown-rows", Math.min(BioLayout.rows, Math.max(10, bottom + 2)));
    updateSaveState();
  }

  function setFeedback(key, reason = "", speak = false) {
    const tile = blocks[key];
    if (selected !== key) {
      if (selected) blocks[selected].removeAttribute("data-selected");
      selected = key;
      tile.setAttribute("data-selected", "");
    }
    const { x, y, w, h } = draft.layout[key];
    const label = tile.querySelector("h3").textContent;
    const message = reason || `${label} · Coluna ${x + 1}, linha ${y + 1} · ${w} × ${h}`;
    grid.toggleAttribute("data-blocked", Boolean(reason));
    status.toggleAttribute("data-blocked", Boolean(reason));
    if (status.textContent !== message) status.textContent = message;
    if (speak) announcement.textContent = message;
  }

  function change(key, base, mode, horizontal, vertical) {
    const block = mode === "move"
      ? { ...base, x: base.x + horizontal, y: base.y + vertical }
      : { ...base, w: base.w + horizontal, h: base.h + vertical };
    if (block.w < BioLayout.minW || block.h < BioLayout.minH) return "O bloco atingiu o tamanho mínimo.";
    if (block.x < 0 || block.y < 0 || block.x + block.w > BioLayout.columns || block.y + block.h > BioLayout.rows) return "O bloco atingiu o limite da grelha.";

    const layout = { ...draft.layout, [key]: block };
    if (!BioLayout.valid(layout)) return "Já existe um bloco nesta posição.";
    const previous = draft.layout[key];
    if (block.x !== previous.x || block.y !== previous.y || block.w !== previous.w || block.h !== previous.h) {
      draft.layout = layout;
      renderLayout();
      sendPreview();
    }
    return "";
  }

  function openProfile() {
    const hash = location.hash.slice(1);
    const profile = Object.hasOwn(profiles, hash) ? hash : "loja";
    if (profile === currentProfile) return;
    if (gesture) finishGesture();
    currentProfile = profile;
    if (!drafts.has(profile)) {
      const stored = BioLayout.read(profile);
      const baseline = stored || BioLayout.initial(profile);
      drafts.set(profile, { layout: baseline, baseline, stored: Boolean(stored) });
    }
    draft = drafts.get(profile);
    const { name, type, question, offers } = profiles[profile];
    document.body.dataset.profile = profile;
    select.value = profile;
    publicLink.href = "index.html#" + profile;
    document.getElementById("editor-hero").src = "media/" + profile + ".jpg";
    document.getElementById("editor-name").textContent = name;
    document.getElementById("editor-category").textContent = type;
    document.getElementById("editor-question").textContent = question;
    document.getElementById("editor-choice").textContent = offers[0].intention;
    for (const [index, offer] of offers.entries()) {
      const number = index + 1;
      document.getElementById("editor-offer-" + number).src = "media/" + profile + "-" + number + ".jpg";
      document.getElementById("editor-offer-name-" + number).textContent = offer.name;
    }
    if (selected) blocks[selected].removeAttribute("data-selected");
    selected = undefined;
    grid.removeAttribute("data-blocked");
    status.removeAttribute("data-blocked");
    status.textContent = "Selecione um bloco para ver a sua posição.";
    announcement.textContent = "";
    renderLayout();
    preview.src = `index.html?preview=mobile&perfil=${profile}#${profile}`;
  }

  function finishGesture(event) {
    if (!gesture || (event && event.pointerId !== gesture.id)) return;
    if (event?.type === "pointercancel") change(gesture.key, gesture.base, gesture.mode, 0, 0);
    setFeedback(gesture.key, event?.type === "pointercancel" ? "" : gesture.reason, true);
    gesture = undefined;
    delete grid.dataset.gesture;
  }

  grid.addEventListener("focusin", event => {
    const handle = event.target.closest("[data-handle]");
    if (handle) setFeedback(handle.closest("[data-block]").dataset.block);
  });

  grid.addEventListener("keydown", event => {
    const handle = event.target.closest("[data-handle]");
    const direction = directions[event.key];
    if (!handle || !Array.isArray(direction) || event.altKey || event.ctrlKey || event.metaKey || gesture) return;
    event.preventDefault();
    const key = handle.closest("[data-block]").dataset.block;
    const reason = change(key, draft.layout[key], handle.dataset.handle, ...direction);
    setFeedback(key, reason, true);
  });

  grid.addEventListener("pointerdown", event => {
    const handle = event.target.closest("[data-handle]");
    if (!handle || !event.isPrimary || event.button !== 0 || gesture) return;
    const key = handle.closest("[data-block]").dataset.block;
    const board = grid.getBoundingClientRect();
    gesture = {
      id: event.pointerId,
      key,
      mode: handle.dataset.handle,
      base: draft.layout[key],
      startX: event.clientX - board.left,
      startY: event.clientY - board.top,
      col: board.width / BioLayout.columns,
      row: parseFloat(getComputedStyle(grid).getPropertyValue("--row-height")),
      reason: ""
    };
    handle.setPointerCapture(event.pointerId);
    grid.dataset.gesture = gesture.mode;
    setFeedback(key);
  });

  grid.addEventListener("pointermove", event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const board = grid.getBoundingClientRect();
    const horizontal = Math.round((event.clientX - board.left - gesture.startX) / gesture.col);
    const vertical = Math.round((event.clientY - board.top - gesture.startY) / gesture.row);
    gesture.reason = change(gesture.key, gesture.base, gesture.mode, horizontal, vertical);
    setFeedback(gesture.key, gesture.reason);
  });

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) grid.addEventListener(type, finishGesture);
  save.addEventListener("click", () => {
    if (!BioLayout.save(currentProfile, draft.layout)) {
      saveState.dataset.state = "error";
      saveState.textContent = "Não foi possível guardar";
      return;
    }
    draft.baseline = draft.layout;
    draft.stored = !BioLayout.isOriginal(currentProfile, draft.layout);
    updateSaveState();
  });
  reset.addEventListener("click", () => {
    if (gesture) finishGesture();
    draft.layout = BioLayout.initial(currentProfile);
    renderLayout();
    sendPreview();
    grid.removeAttribute("data-blocked");
    status.removeAttribute("data-blocked");
    status.textContent = dirty() ? "Guarde para aplicar o layout original." : "Layout original restaurado.";
    announcement.textContent = status.textContent;
    if (dirty()) save.focus();
    else document.getElementById("editor-board").focus();
  });
  document.querySelector(".skip-link").addEventListener("click", event => {
    event.preventDefault();
    document.getElementById("editor-board").focus();
  });
  select.addEventListener("change", () => {
    location.hash = select.value;
    openProfile();
  });
  preview.addEventListener("load", sendPreview);
  window.addEventListener("hashchange", openProfile);
  openProfile();
})();
