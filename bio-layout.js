"use strict";

const BioLayout = (() => {
  const columns = 12;
  const rows = 36;
  const minW = 3;
  const minH = 2;
  const keys = ["perfil", "orientacao", "ofertas"];
  const defaults = {
    loja: {
      perfil: { x: 0, y: 0, w: 5, h: 8 },
      orientacao: { x: 5, y: 0, w: 7, h: 3 },
      ofertas: { x: 5, y: 3, w: 7, h: 5 }
    },
    fotografia: {
      perfil: { x: 0, y: 0, w: 12, h: 5 },
      orientacao: { x: 0, y: 5, w: 5, h: 3 },
      ofertas: { x: 5, y: 5, w: 7, h: 5 }
    },
    consultoria: {
      perfil: { x: 0, y: 0, w: 4, h: 7 },
      orientacao: { x: 4, y: 0, w: 4, h: 4 },
      ofertas: { x: 8, y: 0, w: 4, h: 6 }
    }
  };

  function intersects(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w &&
      a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function valid(layout) {
    if (!layout || typeof layout !== "object") return false;
    const blocks = keys.map(key => layout[key]);
    return blocks.every(block =>
      block && [block.x, block.y, block.w, block.h].every(Number.isInteger) &&
      block.x >= 0 && block.y >= 0 && block.w >= minW && block.h >= minH &&
      block.x + block.w <= columns && block.y + block.h <= rows
    ) && !blocks.some((block, index) =>
      blocks.slice(index + 1).some(other => intersects(block, other))
    );
  }

  function storageKey(profile) {
    return "vinculo:layout:" + profile;
  }

  function read(profile) {
    if (!Object.hasOwn(defaults, profile)) return null;
    try {
      const layout = JSON.parse(localStorage.getItem(storageKey(profile)));
      return valid(layout) ? layout : null;
    } catch {
      return null;
    }
  }

  function isOriginal(profile, layout) {
    return keys.every(key => ["x", "y", "w", "h"].every(field =>
      layout[key][field] === defaults[profile][key][field]));
  }

  function save(profile, layout) {
    if (!Object.hasOwn(defaults, profile) || !valid(layout)) return false;
    try {
      if (isOriginal(profile, layout)) localStorage.removeItem(storageKey(profile));
      else localStorage.setItem(storageKey(profile), JSON.stringify(layout));
      return true;
    } catch {
      return false;
    }
  }

  return Object.freeze({
    columns, rows, minW, minH, keys: Object.freeze(keys),
    initial: profile => structuredClone(defaults[profile]),
    valid, read, save, isOriginal,
    order: layout => [...keys].sort((a, b) => layout[a].y - layout[b].y || layout[a].x - layout[b].x)
  });
})();

window.BioLayout = BioLayout;
