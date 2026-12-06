interface AvatarDisplayProps {
  name?: string;
  avatarUrl?: string;
  sizeClass?: string;
  textSizeClass?: string;
  roundedClass?: string;
  className?: string;
}

export function AvatarDisplay({
  name = "Player",
  avatarUrl,
  sizeClass = "h-10 w-10",
  textSizeClass = "text-sm",
  roundedClass = "rounded-xl",
  className = ""
}: AvatarDisplayProps) {
  const initial = (name || "A").trim().charAt(0).toUpperCase() || "A";
  const hasImage = Boolean(avatarUrl && avatarUrl.trim().length > 0);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#7C83FF] to-[#A855F7] flex items-center justify-center shrink-0 select-none ${sizeClass} ${roundedClass} ${className}`}
    >
      {hasImage ? (
        <img
          src={avatarUrl}
          alt={`${name} avatar`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <span className={`font-display font-bold text-white ${textSizeClass}`}>
          {initial}
        </span>
      )}
    </div>
  );
}
