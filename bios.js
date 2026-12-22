"use strict";

const profiles = window.BioProfiles;

const bio = document.getElementById("bio");
const intents = document.getElementById("intentions");
const cards = document.getElementById("result-cards");
const status = document.getElementById("update-status");
const profileLinks = document.querySelectorAll("[data-profile-link]");
const skipLink = document.querySelector(".skip-link");
const comparison = document.getElementById("comparison");
const detail = document.getElementById("detail");
const layout = document.getElementById("desktop-layout");
const customLayout = layout.querySelector('[value="personalizado"]');
const editBio = document.getElementById("edit-bio");
const guideToggle = document.getElementById("guide-toggle");
const visitor = bio.querySelector(".visitor");
const blocks = Object.fromEntries([...bio.querySelectorAll("[data-bio-block]")]
  .map(block => [block.dataset.bioBlock, block]));
const mobilePreview = window.parent !== window && new URLSearchParams(location.search).get("preview") === "mobile";
if (mobilePreview) document.body.dataset.preview = "mobile";
const remembered = new Map();
const layouts = new Map();
let currentProfile;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function addChoiceMark(button) {
  const mark = element("span", "choice-mark");
  mark.setAttribute("aria-hidden", "true");
  button.append(mark);
}

function offerPhoto(index) {
  return "media/" + currentProfile + "-" + (index + 1) + ".jpg";
}

function offerCard(offer, index, guided) {
  const card = element("article", guided ? "spotlight" : "offer-preview");
  const intro = guided ? element("div", "offer-preview") : card;
  const image = element("img", "offer-photo");
  image.alt = offer.image;
  image.width = 640;
  image.height = 640;
  image.addEventListener("error", () => { image.hidden = true; }, { once: true });
  image.src = offerPhoto(index);
  const copy = element("div");
  const title = element("div", "offer-title");
  title.append(element("h3", "", offer.name), element("span", "offer-price", offer.price));
  copy.append(title, element("p", "offer-description", guided ? offer.reason : offer.intro));
  const action = element("button", guided ? "primary-button" : "text-button", guided ? offer.guidedAction : offer.action);
  action.type = "button";
  action.dataset.detail = String(index);
  action.setAttribute("aria-haspopup", "dialog");
  intro.append(image, copy);

  if (guided) {
    const example = element("p", "offer-example");
    example.append(element("strong", "", "Exemplo"), offer.example);
    card.append(intro, example, action);
  } else {
    copy.append(action);
  }
  return card;
}

function showSelection(selection, announce) {
  const profile = profiles[currentProfile];
  const index = Number(selection);
  const selected = Number.isInteger(index) && profile.offers[index];
  const showAll = !selected;
  const intention = showAll ? "all" : selection;
  remembered.set(currentProfile, intention);
  history.replaceState({ profile: currentProfile, intention }, "");

  const hero = document.getElementById("profile-photo");
  const originalPhoto = "media/" + currentProfile + ".jpg";
  hero.onerror = selected ? () => {
    hero.onerror = null;
    hero.alt = profile.hero;
    setText("profile-caption", profile.caption);
    hero.src = originalPhoto;
  } : null;
  hero.alt = showAll ? profile.hero : selected.image;
  setText("profile-caption", showAll ? profile.caption : "Exemplo · " + selected.image);
  bio.dataset.view = showAll ? "collection" : "guided";
  hero.src = showAll ? originalPhoto : offerPhoto(index);
  if (selected) guideToggle.setAttribute("aria-expanded", "true");

  for (const button of bio.querySelectorAll("[data-intention]")) {
    const pressed = button.dataset.intention === intention;
    button.setAttribute("aria-pressed", String(pressed));
    const mark = button.querySelector(".choice-mark");
    if (mark) mark.textContent = pressed ? "✓" : "○";
  }

  setText("results-title", showAll ? profile.collection : "A sua sugestão");
  const offers = showAll
    ? profile.offers.map((offer, index) => offerCard(offer, index, false))
    : [offerCard(selected, index, true)];
  cards.replaceChildren(...offers);
  status.textContent = announce
    ? (showAll
      ? profile.collection + ". " + profile.offers.length + " opções disponíveis."
      : "Sugestão atualizada. " + selected.name + ", " + selected.price + ".")
    : "";
}

function renderLayout(name, model) {
  const wasCustom = bio.dataset.layout === "personalizado";
  bio.dataset.layout = name;
  if (name !== "personalizado") {
    if (wasCustom) {
      bio.prepend(blocks.perfil);
      visitor.prepend(blocks.orientacao);
      visitor.append(blocks.ofertas);
    }
    return;
  }

  const order = BioLayout.order(model);
  for (const key of order) {
    const { x, y, w, h } = model[key];
    const block = blocks[key];
    block.style.setProperty("--bio-column", (x + 1) + " / span " + w);
    block.style.setProperty("--bio-row", (y + 1) + " / span " + h);
  }
  const current = [...bio.children].filter(block => block.hasAttribute("data-bio-block"))
    .map(block => block.dataset.bioBlock);
  if (current.join() !== order.join()) {
    for (const key of order) bio.insertBefore(blocks[key], visitor);
  }
}

function useProfileLayout(profile) {
  const model = BioLayout.read(currentProfile);
  customLayout.hidden = !model;
  const preferred = layouts.get(currentProfile) ?? (model ? "personalizado" : profile.layout);
  layout.value = !model && preferred === "personalizado" ? profile.layout : preferred;
  renderLayout(layout.value, model);
}

function syncProfile() {
  const hash = location.hash.slice(1);
  const route = Object.hasOwn(profiles, hash) ? hash : "loja";
  const profile = profiles[route];
  if (route !== currentProfile) {
    currentProfile = route;
    guideToggle.setAttribute("aria-expanded", "false");
    document.body.dataset.profile = route;
    document.title = profile.name + " · Vínculo";
    for (const link of profileLinks) {
      if (link.dataset.profileLink === route) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }

    setText("profile-type", profile.type);
    setText("profile-name", profile.name);
    setText("profile-description", profile.description);
    setText("guide-title", profile.question);
    setText("profile-avatar", profile.initials);
    editBio.href = "editor.html#" + route;
    useProfileLayout(profile);

    const options = profile.offers.map((offer, index) => {
      const choice = element("button", "intent-button");
      choice.type = "button";
      choice.dataset.intention = String(index);
      choice.setAttribute("aria-controls", "results");
      choice.append(element("span", "", offer.intention));
      addChoiceMark(choice);
      return choice;
    });
    intents.replaceChildren(...options);
  }

  const existing = history.state?.profile === route ? history.state.intention : remembered.get(route);
  showSelection(existing, false);
  bio.hidden = false;
}

function openDetail(choice) {
  const profile = profiles[currentProfile];
  const isContact = choice === "contact";
  const offer = isContact ? {
    name: "Falar com " + (currentProfile === "loja" ? "a " : "") + profile.name,
    step: "Contacto simulado",
    detail: profile.contact,
    facts: [["Assunto", "Outro pedido"]],
    note: "Simulação. Nenhuma mensagem foi enviada."
  } : profile.offers[choice];

  setText("detail-title", offer.name);
  setText("detail-kicker", offer.step);
  setText("detail-description", offer.detail);
  setText("detail-note", offer.note);
  const facts = offer.facts.map(([key, value]) => {
    const row = element("div");
    row.append(element("dt", "", key), element("dd", "", value));
    return row;
  });
  document.getElementById("detail-facts").replaceChildren(...facts);
  detail.showModal();
}

bio.addEventListener("click", (event) => {
  const control = event.target.closest("button");
  if (!control) return;
  if (control.hasAttribute("data-intention")) showSelection(control.dataset.intention, true);
  if (control.hasAttribute("data-detail")) openDetail(control.dataset.detail);
});

skipLink.addEventListener("click", (event) => {
  event.preventDefault();
  bio.focus();
  bio.scrollIntoView();
});

document.getElementById("open-comparison").addEventListener("click", () => comparison.showModal());
guideToggle.addEventListener("click", () => {
  guideToggle.setAttribute("aria-expanded", String(guideToggle.getAttribute("aria-expanded") === "false"));
});
layout.addEventListener("change", () => {
  layouts.set(currentProfile, layout.value);
  useProfileLayout(profiles[currentProfile]);
});
for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}

window.addEventListener("hashchange", () => {
  if (detail.open) detail.close();
  syncProfile();
});

if (mobilePreview) {
  const parentOrigin = location.protocol === "file:" ? "null" : location.origin;
  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.origin !== parentOrigin) return;
    const message = event.data;
    if (message?.type !== "vinculo:layout" || message.profile !== currentProfile || !BioLayout.valid(message.layout)) return;
    renderLayout("personalizado", message.layout);
  });
}

syncProfile();
