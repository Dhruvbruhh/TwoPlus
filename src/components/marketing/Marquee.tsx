/** Endless chip strip. The second row is a visual duplicate, hidden from readers. */
export function Marquee({ items }: { items: string[] }) {
  const row = (duplicate: boolean) => (
    <ul className="mk-marquee-row" aria-hidden={duplicate || undefined}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );

  return (
    <section className="mk-marquee-band" aria-label="What TwoPlus handles">
      <div className="mk-marquee">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}
