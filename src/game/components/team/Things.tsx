const pictures = import.meta.glob<string>("@/assets/things/*.png", {
  eager: true,
  import: "default",
});

/**
 * The things a scene is about, for the eye only: the words always name them, too. All pictures
 * are 64 pixels high and stand on their lower edge, so that things keep their size next to each
 * other.
 */
export function Things({ things }: { things: string[] | undefined }) {
  if (!things?.length) return null;
  return (
    <span className="dp-things" data-count={things.length} aria-hidden>
      {things.map((id) => (
        <img key={id} data-thing={id} src={pictures[`/src/assets/things/${id}.png`]} alt="" />
      ))}
    </span>
  );
}
