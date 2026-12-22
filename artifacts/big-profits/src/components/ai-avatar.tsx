import type { CSSProperties } from "react";

type AIAvatarProps = { index: number; className?: string };

export function AIAvatar({ index, className = "" }: AIAvatarProps) {
  const face = ((Math.floor(index) % 16) + 16) % 16;
  const column = face % 4;
  const row = Math.floor(face / 4);
  const style: CSSProperties = {
    backgroundImage: "url('/ai-faces/ai-humanoid-sprite.webp')",
    backgroundSize: "400% 400%",
    backgroundPosition: `${column * 100 / 3}% ${row * 100 / 3}%`,
  };
  return (
    <div
      role="img"
      aria-label={`Futuristic humanoid AI avatar ${face + 1}`}
      className={`relative overflow-hidden border border-white/10 bg-[#11131a] shadow-[0_0_18px_rgba(239,45,66,0.16)] ${className}`}
      style={style}
    >
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/5" />
    </div>
  );
}
