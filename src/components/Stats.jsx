import { TERRAINS, RESOURCE_TERRAINS } from '../engine/specs.js';

// Production by resource: shown only in Cheating mode.
export default function Stats({ map, t }) {
  const { stats } = map;
  const maxAvg = 5;
  return (
    <section className="stats solo">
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
    </section>
  );
}
