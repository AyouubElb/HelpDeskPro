export default function Initials({ name }: { name: string | null }) {
  const letters = name
    ?.split(' ')
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('');

  return (
    <span aria-hidden="true" className={`initials ${name ? '' : 'border-dashed'}`}>
      {letters ?? '?'}
    </span>
  );
}
