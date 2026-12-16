import { TERRAINS, RESOURCE_TERRAINS } from '../engine/specs.js';

export default function Stats({ map, t }) {
  const { stats } = map;
  const mode = map.pieces;
  const landCount = Object.entries(mode.terrain).reduce((a, [k, n]) => a + (k === 'sea' ? 0 : n), 0);
  const maxAvg = 5;
  const harborList = Object.entries(mode.harbors).map(
    ([k, n]) => `${n} × ${k === 'any' ? '3:1' : `2:1 ${t('r.' + k).toLowerCase()}`}`,
  );
  return (
    <section className="stats">
      <div className="statcol">
        <h2>{t('prodTitle')}</h2>
        <p className="hint">{t('prodHint', { avg: stats.avgPips.toFixed(1) })}</p>
        <div className="bars">
          {RESOURCE_TERRAINS.map((k) => {
            const p = stats.perResource[k];
            const avg = p.hexes ? p.pips / p.hexes : 0;
            return (
              <div className="bar" key={k}>
                <span className="bname">{t('r.' + k)}</span>
                <span className="btrack">
                  <span className="bfill" style={{ width: `${(avg / maxAvg) * 100}%`, background: TERRAINS[k].color }} />
                  <span className="bavg" style={{ left: `${(stats.avgPips / maxAvg) * 100}%` }} />
                </span>
                <span className="bnums">
                  {p.numbers.map((n, i) => (
                    <b key={i} className={n === 6 || n === 8 ? 'red' : ''}>
                      {n}
                    </b>
                  ))}
                </span>
                <span className="bval">{t('pips', { n: p.pips })}</span>
              </div>
            );
          })}
        </div>
        <p className="hint">
          {t('richest', { n: stats.maxCorner })}
          {stats.gold.length > 0 && ' ' + t('goldNums', { list: stats.gold.join(` ${t('and')} `) })}
          {stats.islands && ' ' + t('islands', { n: stats.islands.length, list: stats.islands.join(', ') })}{' '}
          {map.attempts === 1 ? t('try1') : t('tries', { n: map.attempts })}
        </p>
      </div>
      <div className="statcol">
        <h2>{t('piecesTitle')}</h2>
        <table className="pieces">
          <tbody>
            {Object.entries(mode.terrain).map(([k, n]) => (
              <tr key={k}>
                <td>
                  <i style={{ background: TERRAINS[k].color }} /> {t('t.' + k)}
                </td>
                <td>{n}</td>
              </tr>
            ))}
            <tr>
              <td>{t('landAll')}</td>
              <td>{landCount}</td>
            </tr>
            <tr>
              <td>{t('numTokens')}</td>
              <td>{mode.tokens.length}</td>
            </tr>
            {mode.regions && (
              <tr>
                <td>{t('hiddenTitle')}</td>
                <td>{t('hiddenRow', { n: Object.values(mode.regions)[0].hexes.length })}</td>
              </tr>
            )}
            <tr>
              <td>{t('harbors')}</td>
              <td>{harborList.join(', ')}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
