import { useEffect, useMemo, useState } from 'react';
import Board from './components/Board.jsx';
import Stats from './components/Stats.jsx';
import { generateMap, DEFAULT_RULES } from './engine/generate.js';
import { encodeMap, decodeMap } from './engine/code.js';
import { randomSeed } from './engine/random.js';
import { LANGS, makeT, defaultLang } from './i18n.js';
import { customFromMap, blankCustom, evaluateCustom, encodeCustom, decodeCustom, boardSwitches } from './engine/custom.js';
import { useEditing, Tray, Ghost } from './components/Editor.jsx';
import { isShort, shortCodeFor, fullCodeFor } from './online.js';

const SAVED = 'hexmap.saved.v1';
function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED) || '[]');
  } catch {
    return [];
  }
}

const STORE = 'hexmap.v1';
// Older saves held a player count; 5 or 6 meant the extension board.
const extOf = (o) => (o?.ext56 != null ? !!o.ext56 : o?.players >= 5);
const boardOf = (o) => ({ ext56: extOf(o), seafarers: !!o?.seafarers, explorers: !!o?.explorers });
const hot = typeof window !== 'undefined' ? window.claude?.hot : undefined;

function initialState(saved) {
  if (saved?.seed) return { lang: defaultLang(), custom: null, undo: [], ...saved, ...boardOf(saved), editing: false };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORE) || 'null');
  } catch {}
  const c = stored?.customCode ? decodeCustom(stored.customCode) : null;
  return {
    ...boardOf(stored),
    ...(c ? boardSwitches(c.mode) : {}),
    rules: { ...DEFAULT_RULES, ...(stored?.rules || {}) },
    ck: stored?.ck ?? false,
    showBest: stored?.showBest ?? true,
    showNames: stored?.showNames ?? false,
    cheat: stored?.cheat ?? false,
    reveal: stored?.reveal ?? false,
    lang: stored?.lang ?? defaultLang(),
    seed: randomSeed(),
    history: [],
    custom: c,
    undo: [],
    editing: false,
  };
}

function Check({ id, checked, onChange, children, disabled }) {
  return (
    <label className="check">
      <input type="checkbox" id={id} checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function Pick({ id, label, value, onChange, options }) {
  return (
    <label className="row">
      <span>{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function App({ saved }) {
  const [s, setS] = useState(() => initialState(saved));
  const [codeInput, setCodeInput] = useState('');
  const [msg, setMsg] = useState('');
  const [savedMaps, setSavedMaps] = useState(readSaved);
  const [saveName, setSaveName] = useState('');
  // Short online code for the open custom map: { full, short } once the server answers.
  const [short, setShort] = useState(null);
  const t = useMemo(() => makeT(s.lang), [s.lang]);
  const generated = useMemo(
    () => generateMap({ ext56: s.ext56, seafarers: s.seafarers, explorers: s.explorers, seed: s.seed, rules: s.rules }),
    [s.ext56, s.seafarers, s.explorers, s.seed, s.rules],
  );
  // A custom map is checked against the current rules as it changes.
  const custom = s.custom ? { ...s.custom, rules: { ...s.custom.rules, ...s.rules } } : null;
  const map = useMemo(() => (custom ? evaluateCustom(custom) : generated), [custom && JSON.stringify(custom), generated]);
  const code = custom
    ? encodeCustom(custom)
    : encodeMap({ ext56: s.ext56, seafarers: s.seafarers, explorers: s.explorers, seed: s.seed, rules: generated.rules });

  // A finished custom map gets a short code from the server; the full code stays as the fallback.
  useEffect(() => {
    if (!custom || s.editing) return;
    let live = true;
    const t0 = setTimeout(() => {
      shortCodeFor(code)
        .then((sc) => live && setShort({ full: code, short: sc }))
        .catch(() => {});
    }, 600);
    return () => {
      live = false;
      clearTimeout(t0);
    };
  }, [custom && code, s.editing]);
  const shown = custom && short?.full === code ? short.short : code;

  // Editing: every change goes through commit, which keeps an undo list.
  const commit = (next) => setS((p) => ({ ...p, custom: next, undo: [...p.undo, p.custom].slice(-60) }));
  const { selected, ghost } = useEditing(s.editing, custom, commit, t);

  useEffect(() => {
    hot?.snapshot?.(() => s);
    try {
      const { ext56, seafarers, explorers, rules, ck, showBest, showNames, cheat, reveal, lang } = s;
      // An open custom map is kept too, so a reload doesn't lose it.
      localStorage.setItem(
        STORE,
        JSON.stringify({ ext56, seafarers, explorers, rules, ck, showBest, showNames, cheat, reveal, lang, customCode: s.custom ? encodeCustom(s.custom) : null }),
      );
    } catch {}
    document.documentElement.lang = s.lang === 'pt' ? 'pt-PT' : 'en';
    document.title = t('title');
    // The map code is shown on the page, not kept in the address bar; clear any old one.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }, [s, t]);

  const noCustom = { custom: null, undo: [], editing: false };
  // Changing which pieces are used starts a fresh map.
  const update = (patch) =>
    setS((p) => ({ ...p, ...patch, ...(['ext56', 'seafarers', 'explorers'].some((k) => k in patch) ? noCustom : {}) }));
  const setRule = (k, v) =>
    setS((p) => ({ ...p, rules: { ...p.rules, [k]: v }, ...(k === 'tb' || k === 'gold' ? noCustom : {}) }));
  const remember = (p) => [...p.history, code].slice(-30);
  const newMap = () => setS((p) => ({ ...p, ...noCustom, seed: randomSeed(), history: remember(p) }));
  // Any code: a custom map or a generated one.
  const fromCode = (str) => {
    const c = decodeCustom(str);
    if (c) return { ...boardSwitches(c.mode), rules: { ...DEFAULT_RULES, ...c.rules }, custom: c, undo: [], editing: false };
    const d = decodeMap(str);
    return d ? { ...d, ...noCustom } : null;
  };
  const back = () =>
    setS((p) => {
      const h = [...p.history];
      const d = fromCode(h.pop());
      return d ? { ...p, ...d, history: h } : p;
    });
  const loadCode = (str) => {
    if (isShort(str)) {
      setMsg(t('looking'));
      fullCodeFor(str)
        .then((full) => {
          if (!full) return setMsg(t('noMap'));
          const d = fromCode(full);
          if (!d) return setMsg(t('badCode'));
          setShort({ full, short: str.trim() });
          setS((p) => ({ ...p, ...d, history: remember(p) }));
          setMsg(t('loaded'));
        })
        .catch(() => setMsg(t('offline')));
      return true;
    }
    const d = fromCode(str);
    if (!d) return setMsg(t('badCode'));
    setS((p) => ({ ...p, ...d, history: remember(p) }));
    setMsg(t('loaded'));
    return true;
  };
  const load = (e) => {
    e.preventDefault();
    if (loadCode(codeInput)) setCodeInput('');
  };
  const startEdit = () =>
    setS((p) => ({ ...p, custom: p.custom || customFromMap(generated), editing: true }));
  const undo = () =>
    setS((p) => (p.undo.length ? { ...p, custom: p.undo[p.undo.length - 1], undo: p.undo.slice(0, -1) } : p));
  const emptyBoard = () => commit(blankCustom(custom || customFromMap(generated)));
  const discard = () => setS((p) => ({ ...p, ...noCustom }));
  const saveMap = (e) => {
    e.preventDefault();
    const name = saveName.trim() || `${t('mapWord')} ${savedMaps.length + 1}`;
    const list = [{ name, code, when: Date.now() }, ...savedMaps.filter((m) => m.code !== code)].slice(0, 100);
    setSavedMaps(list);
    try {
      localStorage.setItem(SAVED, JSON.stringify(list));
      setMsg(t('savedMsg', { name }));
    } catch {
      setMsg(t('saveFail'));
    }
    setSaveName('');
  };
  const deleteSaved = (c) => {
    const list = savedMaps.filter((m) => m.code !== c);
    setSavedMaps(list);
    try {
      localStorage.setItem(SAVED, JSON.stringify(list));
    } catch {}
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown);
      setMsg(t('copied'));
    } catch {
      setMsg(t('copyBlocked'));
    }
  };

  const r = s.rules;
  const piecesHint = s.explorers ? t('epOff') : s.seafarers ? t(s.ext56 ? 'hintSea56' : 'hintSea') : t(s.ext56 ? 'hintExt' : 'hintBase');

  return (
    <>
      <header>
        <div className="topline">
          <h1>{t('title')}</h1>
          <div className="seg lang" role="group" aria-label={t('language')}>
            {Object.entries(LANGS).map(([k, name]) => (
              <button key={k} aria-pressed={s.lang === k} onClick={() => update({ lang: k })} lang={k}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <p>{t('intro')}</p>
      </header>

      <main className="layout">
        <section className="stage">
          <Board
            map={map}
            showBest={s.cheat && s.showBest && !s.editing}
            showNames={s.showNames}
            reveal={s.reveal}
            editing={s.editing}
            selected={selected}
            t={t}
          />
          <p className="hint">{t(s.editing ? 'editHint' : 'zoomHint')}</p>
          {s.editing ? (
            <>
              <div className="editbar">
                <strong>{t('editing')}</strong>
                <button onClick={undo} disabled={!s.undo.length}>
                  {t('undo')}
                </button>
                <button onClick={emptyBoard}>{t('emptyBoard')}</button>
                <button onClick={discard}>{t('discard')}</button>
                <button className="primary" onClick={() => update({ editing: false })}>
                  {t('doneEditing')}
                </button>
              </div>
              <Tray left={map.left} selected={selected} t={t} />
            </>
          ) : (
            <div className="stagebar">
              <button onClick={startEdit}>{t(custom ? 'editAgain' : 'editMap')}</button>
              {custom && <span className="badge">{t('customBadge')}</span>}
            </div>
          )}
          <Ghost ghost={ghost} />
          <div className="stagebar">
            <button className="primary" onClick={newMap}>
              {t('newMap')}
            </button>
            <button onClick={back} disabled={!s.history.length}>
              {t('prevMap')}
            </button>
            <span className="code" title={t('mapCode')}>
              {shown}
            </span>
            <button onClick={copy}>{t('copyCode')}</button>
          </div>
          {msg && (
            <p className="msg" role="status">
              {msg}
            </p>
          )}
          {map.violations.length > 0 && (
            <p className="warn">
              {t(map.custom ? 'customBreaks' : 'tooStrict', { list: map.violations.map((v) => t('v.' + v)).join(', ') })}
            </p>
          )}
          {map.custom && map.violations.length === 0 && <p className="msg">{t('customOk')}</p>}
        </section>

        <aside className="panel">
          <Section id="yourPieces" title={t('yourPieces')} t={t}>
            <div className="seg two">
              <button aria-pressed={!s.ext56} onClick={() => update({ ext56: false })}>
                {t('baseGame')}
              </button>
              <button aria-pressed={s.ext56} onClick={() => update({ ext56: true })}>
                {t('withExt')}
              </button>
            </div>
            <p className="hint">{piecesHint}</p>
          </Section>

          <Section id="otherExp" title={t('otherExp')} t={t}>
            <Check id="xck" checked={s.ck} onChange={(v) => update({ ck: v })}>
              {t('ck')}
            </Check>
            {s.ck && <p className="hint">{t('ckNote')}</p>}
            <Pick
              id="xtb"
              label={t('tb')}
              value={s.seafarers || s.explorers ? 0 : r.tb}
              onChange={(v) => setRule('tb', v)}
              options={[[0, t('tbNone')], [1, t('tbFishing')], [2, t('tbMerchant')]]}
            />
            {s.explorers ? null : s.seafarers ? (
              <p className="hint">{t('tbOff')}</p>
            ) : r.tb ? (
              <p className="hint">
                {t(r.tb === 1 ? 'tbFishNote' : 'tbMerchNote')} {t('tbMore')}
              </p>
            ) : null}
            <Check id="xsf" checked={s.seafarers} onChange={(v) => update({ seafarers: v })}>
              {t('sf')}
            </Check>
            {s.seafarers && !s.explorers && <p className="hint">{t('sfNote')}</p>}
            <Check id="xep" checked={s.explorers} onChange={(v) => update({ explorers: v })}>
              {t('ep')}
            </Check>
            {s.explorers && (
              <>
                <p className="hint">{t('epNote')}</p>
                <Check id="reveal" checked={s.reveal} onChange={(v) => update({ reveal: v })}>
                  {t('reveal')}
                </Check>
              </>
            )}
          </Section>

          <Section id="rulesTitle" title={t('rulesTitle')} t={t}>
            <Check id="rRed" checked={r.noAdjacentRed} onChange={(v) => setRule('noAdjacentRed', v)}>
              {t('rRed')}
            </Check>
            <Check id="rSame" checked={r.noAdjacentSame} onChange={(v) => setRule('noAdjacentSame', v)}>
              {t('rSame')}
            </Check>
            <Check id="rSpread" checked={r.spreadRed} onChange={(v) => setRule('spreadRed', v)}>
              {t('rSpread')}
            </Check>
            <Check id="rBal" checked={r.balanceResources} onChange={(v) => setRule('balanceResources', v)}>
              {t('rBal')}
            </Check>
            {s.seafarers && !s.explorers ? (
              <>
                <Check id="rGold" checked={r.gold} onChange={(v) => setRule('gold', v)}>
                  {t('rGold')}
                </Check>
                <Pick
                  id="rIsl"
                  label={t('rIslands')}
                  value={r.minIslands}
                  onChange={(v) => setRule('minIslands', v)}
                  options={[[0, t('any')], [2, 2], [3, 3], [4, 4], [5, 5]]}
                />
                <Pick
                  id="rIslMin"
                  label={t('rIslandMin')}
                  value={r.minIsland}
                  onChange={(v) => setRule('minIsland', v)}
                  options={[[0, t('anySize')], [2, t('nHexes', { n: 2 })], [3, t('nHexes', { n: 3 })]]}
                />
              </>
            ) : (
              <Check id="rDes" checked={r.desertCenter && !s.ext56 && !s.explorers} disabled={s.ext56 || s.explorers} onChange={(v) => setRule('desertCenter', v)}>
                {t(s.ext56 ? 'rDesOnly' : 'rDes')}
              </Check>
            )}
            <Pick
              id="rTerr"
              label={t('rTerrain')}
              value={r.terrainSpread}
              onChange={(v) => setRule('terrainSpread', v)}
              options={[[0, t('tAny')], [1, t('tClumps')], [2, t('tApart')]]}
            />
            <Pick
              id="rPips"
              label={t('rPips')}
              value={r.maxCornerPips}
              onChange={(v) => setRule('maxCornerPips', v)}
              options={[[0, t('noLimit')], [10, 10], [11, 11], [12, 12], [13, 13]]}
            />
            <button className="link" onClick={() => update({ rules: { ...DEFAULT_RULES } })}>
              {t('reset')}
            </button>
          </Section>

          <Section id="myMaps" title={t('myMaps')} t={t}>
            <form onSubmit={saveMap} className="load">
              <input id="saveName" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder={t('mapName')} aria-label={t('mapName')} />
              <button type="submit">{t('save')}</button>
            </form>
            {savedMaps.length === 0 ? (
              <p className="hint">{t('noSaved')}</p>
            ) : (
              <ul className="saved">
                {savedMaps.map((m) => (
                  <li key={m.code}>
                    <button onClick={() => loadCode(m.code)} title={m.code}>
                      {m.name}
                      {m.code.startsWith('C-') && <small>{t('customBadge')}</small>}
                    </button>
                    <button onClick={() => deleteSaved(m.code)} aria-label={t('deleteMap', { name: m.name })}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="hint">{t('savedWhere')}</p>
          </Section>

          <Section id="loadView" title={t('loadView')} t={t}>
            <form onSubmit={load} className="load">
              <input
                id="codeIn"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="B-RSDBT1P12-k3mx9a"
                aria-label={t('codeLabel')}
              />
              <button type="submit">{t('load')}</button>
            </form>
            <Check id="names" checked={s.showNames} onChange={(v) => update({ showNames: v })}>
              {t('showNames')}
            </Check>
            <Check id="cheat" checked={s.cheat} onChange={(v) => update({ cheat: v })}>
              {t('cheat')}
            </Check>
            {s.cheat ? (
              <Check id="best" checked={s.showBest} onChange={(v) => update({ showBest: v })}>
                {t('showBest')}
              </Check>
            ) : (
              <p className="hint">{t('cheatHint')}</p>
            )}
          </Section>
        </aside>
      </main>

      {s.cheat && <Stats map={map} t={t} />}
      <footer>{t('footer')}</footer>
    </>
  );
}

// A right-panel section whose header hides or shows it. Closed by default;
// the ones the user opens are remembered in this browser.
const OPEN_KEY = 'hexmap.open.v1';
const readOpen = () => {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) || '[]');
  } catch {
    return [];
  }
};
function Section({ id, title, t, children }) {
  const [open, setOpen] = useState(() => readOpen().includes(id));
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      const list = readOpen().filter((k) => k !== id);
      localStorage.setItem(OPEN_KEY, JSON.stringify(next ? [...list, id] : list));
    } catch {}
  };
  return (
    <fieldset className={open ? '' : 'closed'}>
      <legend>
        <button type="button" className="sechead" aria-expanded={open} onClick={toggle} title={t(open ? 'hideSection' : 'showSection')}>
          <span>{title}</span>
          <span className="chev" aria-hidden="true">▾</span>
        </button>
      </legend>
      {open && children}
    </fieldset>
  );
}
