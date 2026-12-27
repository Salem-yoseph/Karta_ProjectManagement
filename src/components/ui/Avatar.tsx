interface AvatarProps {
  initials: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const PALETTE = [
  'bg-teal-700 text-white',
  'bg-amber-700 text-white',
  'bg-indigo-700 text-white',
  'bg-rose-700 text-white',
  'bg-emerald-700 text-white',
  'bg-sky-700 text-white',
];

function colorFor(initials: string): string {
  let sum = 0;
  for (let i = 0; i < initials.length; i += 1) {
    sum += initials.charCodeAt(i);
  }
  return PALETTE[sum % PALETTE.length];
}

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-xs',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export function Avatar({ initials, name, size = 'sm', className = '' }: AvatarProps) {
  return (
    <span
      title={name || initials}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight ring-2 ring-white ${colorFor(
        initials
      )} ${SIZES[size]} ${className}`}
    >
      {initials}
    </span>
  );
}
