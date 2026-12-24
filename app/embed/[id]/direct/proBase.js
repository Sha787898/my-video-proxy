// where the Pro engine files live (read here so the build can put the value in; the player code itself is shipped scrambled)
export const PRO_BASE = (process.env.NEXT_PUBLIC_PRO_BASE || '/player/pro').replace(/\/+$/, '');
