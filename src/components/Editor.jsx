import { useEffect, useRef, useState } from 'react';
import {
  moveHex, moveToken, placeTerrain, placeToken, removeHex, removeToken, swapHarbors,
} from '../engine/custom.js';

// What a pointer is on: a piece on the board, a piece in the tray, or the tray itself.
function pieceAt(el) {
  if (!el?.closest) return null;
  const tok = el.closest('[data-token]');
  if (tok) return { type: 'token', id: Number(tok.dataset.token) };
  const hex = el.closest('[data-hex]');
  if (hex) return { type: 'hex', id: Number(hex.dataset.hex) };
  const hb = el.closest('[data-harbor]');
  if (hb) return { type: 'harbor', id: Number(hb.dataset.harbor) };
  const tt = el.closest('[data-tray-terrain]');
  if (tt) return { type: 'trayT', id: tt.dataset.trayTerrain };
  const tn = el.closest('[data-tray-token]');
  if (tn) return { type: 'trayN', id: Number(tn.dataset.trayToken) };
  if (el.closest('[data-tray]')) return { type: 'tray' };
  return null;
}

// Apply "this piece goes there". Returns the new custom map or null.
export function applyMove(c, src, dst) {
  if (!src || !dst) return null;
  const hexId = dst.type === 'hex' || dst.type === 'token' ? dst.id : null;
  switch (src.type) {
    case 'hex':
      if (dst.type === 'tray') return removeHex(c, src.id);
      return hexId != null ? moveHex(c, src.id, hexId) : null;
    case 'token':
      if (dst.type === 'tray') return removeToken(c, src.id);
      return hexId != null ? moveToken(c, src.id, hexId) : null;
    case 'harbor':
      return dst.type === 'harbor' ? swapHarbors(c, src.id, dst.id) : null;
    case 'trayT':
      return hexId != null ? placeTerrain(c, hexId, src.id) : null;
    case 'trayN':
      return hexId != null ? placeToken(c, hexId, src.id) : null;
    default:
      return null;
  }
}

// Drag and drop, or tap one piece then tap where it goes. Works with mouse and touch.
export function useEditing(active, custom, commit, t) {
  const [selected, setSelected] = useState(null);
  const [ghost, setGhost] = useState(null);
  const state = useRef({});
  state.current = { custom, selected, commit };

  useEffect(() => {
    if (!active) {
      setSelected(null);
      setGhost(null);
      return;
    }
    let drag = null;
    const label = (src) => {
      const c = state.current.custom;
      if (src.type === 'hex') return t('t.' + c.terrain[src.id]);
      if (src.type === 'token') return String(c.tokens[src.id]);
      if (src.type === 'trayT') return t('t.' + src.id);
      if (src.type === 'trayN') return String(src.id);
      return t('harbors');
    };
    const down = (e) => {
      const src = pieceAt(e.target);
      if (!src || src.type === 'tray') return;
      if (src.type === 'hex' && state.current.custom.terrain[src.id] == null) {
        // An empty spot can't be picked up, but it can be the target of a tap.
        drag = { src: null, x: e.clientX, y: e.clientY, moved: false, tapTarget: src };
        return;
      }
      e.preventDefault();
      drag = { src, x: e.clientX, y: e.clientY, moved: false, tapTarget: src };
    };
    const move = (e) => {
      if (!drag?.src) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
      if (drag.moved) setGhost({ x: e.clientX, y: e.clientY, label: label(drag.src) });
    };
    const up = (e) => {
      if (!drag) return;
      const { custom: c, selected: sel, commit: done } = state.current;
      if (drag.moved) {
        const dst = pieceAt(document.elementFromPoint(e.clientX, e.clientY));
        const next = applyMove(c, drag.src, dst);
        if (next) done(next);
        setSelected(null);
      } else {
        // A tap: first tap picks a piece, second tap puts it there.
        const tap = drag.tapTarget;
        if (sel) {
          const next = applyMove(c, sel, tap);
          if (next) {
            done(next);
            setSelected(null);
          } else setSelected(tap.type === 'hex' && c.terrain[tap.id] == null ? null : drag.src);
        } else if (drag.src) setSelected(drag.src);
      }
      drag = null;
      setGhost(null);
    };
    // Tapping the tray with a board piece selected puts it back in the box.
    const trayTap = (e) => {
      const { selected: sel, custom: c, commit: done } = state.current;
      const at = pieceAt(e.target);
      if (sel && at?.type === 'tray') {
        const next = applyMove(c, sel, at);
        if (next) done(next);
        setSelected(null);
      }
    };
    const esc = (e) => e.key === 'Escape' && setSelected(null);
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('click', trayTap);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('click', trayTap);
      document.removeEventListener('keydown', esc);
    };
  }, [active, t]);

  return { selected, ghost };
}

export function Tray({ left, selected, t }) {
  const terrains = Object.entries(left.terrain);
  const counts = {};
  left.tokens.forEach((n) => (counts[n] = (counts[n] || 0) + 1));
  const isSel = (type, id) => selected?.type === type && selected.id === id;
  return (
    <div className="tray" data-tray>
      <h3>{t('trayTitle')}</h3>
      {terrains.length === 0 && left.tokens.length === 0 && <p className="hint">{t('trayEmpty')}</p>}
      {terrains.length > 0 && (
        <div className="trayrow">
          {terrains.map(([k, n]) => (
            <div key={k} className={isSel('trayT', k) ? 'trayitem sel' : 'trayitem'} data-tray-terrain={k} title={t('t.' + k)}>
              <svg viewBox="-50 -50 100 100" aria-hidden="true">
                <use href={`#tile-${k}`} />
              </svg>
              <b>{n}</b>
            </div>
          ))}
        </div>
      )}
      {left.tokens.length > 0 && (
        <div className="trayrow">
          {Object.entries(counts).map(([n, k]) => (
            <div
              key={n}
              className={`traytoken${n === '6' || n === '8' ? ' red' : ''}${isSel('trayN', Number(n)) ? ' sel' : ''}`}
              data-tray-token={n}
              title={`${n} × ${k}`}
            >
              {n}
              {k > 1 && <sub>×{k}</sub>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Ghost({ ghost }) {
  if (!ghost) return null;
  return (
    <div className="ghost" style={{ left: ghost.x, top: ghost.y }}>
      {ghost.label}
    </div>
  );
}
