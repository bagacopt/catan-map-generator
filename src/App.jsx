import { useEffect, useMemo, useState } from 'react';
import Board from './components/Board.jsx';
import Stats from './components/Stats.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import { generateMap, DEFAULT_RULES } from './engine/generate.js';
import { encodeMap, decodeMap } from './engine/code.js';
import { randomSeed } from './engine/random.js';
import { LANGS, makeT, defaultLang } from './i18n.js';

const STORE = 'hexmap.v1';
// Older saves held a player count; 5 or 6 meant the extension board.
const extOf = (o) => (o?.ext56 != null ? !!o.ext56 : o?.players >= 5);
const boardOf = (o) => ({ ext56: extOf(o), seafarers: !!o?.seafarers, explorers: !!o?.explorers });
const hot = typeof window !== 'undefined' ? window.claude?.hot : undefined;

function initialState(saved) {
  if (saved?.seed) return { lang: defaultLang(), ...saved, ...boardOf(saved) };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORE) || 'null');
  } catch {}
  return {
    ...boardOf(stored),
    rules: { ...DEFAULT_RULES, ...(stored?.rules || {}) },
    ck: stored?.ck ?? false,
    showBest: stored?.showBest ?? true,
    showNames: stored?.showNames ?? false,
    reveal: stored?.reveal ?? false,
    lang: stored?.lang ?? defaultLang(),
    seed: randomSeed(),
    history: [],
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
  const t = useMemo(() => makeT(s.lang), [s.lang]);
  const map = useMemo(
    () => generateMap({ ext56: s.ext56, seafarers: s.seafarers, explorers: s.explorers, seed: s.seed, rules: s.rules }),
    [s.ext56, s.seafarers, s.explorers, s.seed, s.rules],
  );
  const code = encodeMap({ ext56: s.ext56, seafarers: s.seafarers, explorers: s.explorers, seed: s.seed, rules: map.rules });

  useEffect(() => {
    hot?.snapshot?.(() => s);
    try {
      const { ext56, seafarers, explorers, rules, ck, showBest, showNames, reveal, lang } = s;
      localStorage.setItem(STORE, JSON.stringify({ ext56, seafarers, explorers, rules, ck, showBest, showNames, reveal, lang }));
    } catch {}
    document.documentElement.lang = s.lang === 'pt' ? 'pt-PT' : 'en';
    document.title = t('title');
    // The map code is shown on the page, not kept in the address bar; clear any old one.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }, [s, t]);

  const update = (patch) => setS((p) => ({ ...p, ...patch }));
  const setRule = (k, v) => setS((p) => ({ ...p, rules: { ...p.rules, [k]: v } }));
  const remember = (p) => [...p.history, code].slice(-30);
  const newMap = () => setS((p) => ({ ...p, seed: randomSeed(), history: remember(p) }));
  const back = () =>
    setS((p) => {
      const h = [...p.history];
      const d = decodeMap(h.pop());
      return d ? { ...p, ...d, history: h } : p;
    });
  const load = (e) => {
    e.preventDefault();
    const d = decodeMap(codeInput);
    if (!d) return setMsg(t('badCode'));
    setS((p) => ({ ...p, ...d, history: remember(p) }));
    setCodeInput('');
    setMsg(t('loaded'));
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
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
          <Board map={map} showBest={s.showBest} showNames={s.showNames} reveal={s.reveal} t={t} />
          <p className="hint">{t('zoomHint')}</p>
          <div className="stagebar">
            <button className="primary" onClick={newMap}>
              {t('newMap')}
            </button>
            <button onClick={back} disabled={!s.history.length}>
              {t('prevMap')}
            </button>
            <span className="code" title={t('mapCode')}>
              {code}
            </span>
            <button onClick={copy}>{t('copyCode')}</button>
          </div>
          {msg && (
            <p className="msg" role="status">
              {msg}
            </p>
          )}
          {map.violations.length > 0 && (
            <p className="warn">{t('tooStrict', { list: map.violations.map((v) => t('v.' + v)).join(', ') })}</p>
          )}
        </section>

        <aside className="panel">
          <fieldset>
            <legend>{t('yourPieces')}</legend>
            <div className="seg two">
              <button aria-pressed={!s.ext56} onClick={() => update({ ext56: false })}>
                {t('baseGame')}
              </button>
              <button aria-pressed={s.ext56} onClick={() => update({ ext56: true })}>
                {t('withExt')}
              </button>
            </div>
            <p className="hint">{piecesHint}</p>
          </fieldset>

          <fieldset>
            <legend>{t('otherExp')}</legend>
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
          </fieldset>

          <fieldset>
            <legend>{t('rulesTitle')}</legend>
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
          </fieldset>

          <fieldset>
            <legend>{t('loadView')}</legend>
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
            <Check id="best" checked={s.showBest} onChange={(v) => update({ showBest: v })}>
              {t('showBest')}
            </Check>
            <Check id="names" checked={s.showNames} onChange={(v) => update({ showNames: v })}>
              {t('showNames')}
            </Check>
          </fieldset>
        </aside>
      </main>

      <Stats map={map} t={t} />
      <HowItWorks t={t} />
      <footer>{t('footer')}</footer>
    </>
  );
}
