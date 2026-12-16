export default function HowItWorks({ t }) {
  return (
    <section className="how">
      <h2>{t('howTitle')}</h2>
      <ol className="steps">
        {t('steps').map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
