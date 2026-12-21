interface IconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

export function Icon({ name, className = '', filled = false }: IconProps) {
  return (
    <span
      className={`material-symbols-outlined select-none ${filled ? 'material-symbols-filled' : ''} ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
