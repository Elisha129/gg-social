/** Steam header art by Steam app id (public CDN). */
export const steamCover = (appid: number | null | undefined) =>
  appid ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg` : null;

/** Starter catalogue app ids, so every screen that only knows a game's name still shows real art. */
const STARTER: Record<string, number> = {
  "Counter-Strike 2": 730,
  "Dota 2": 570,
  "Apex Legends": 1172470,
  "Rocket League": 252950,
  "Elden Ring": 1245620,
  "Baldur's Gate 3": 1086940,
  "Cyberpunk 2077": 1091500,
  "Stardew Valley": 413150,
  Terraria: 105600,
  "Hollow Knight": 367520,
  Celeste: 504230,
  "Rainbow Six Siege": 359550,
  "PUBG: Battlegrounds": 578080,
  "Team Fortress 2": 440,
  "Grand Theft Auto V": 271590,
  "Helldivers 2": 553850,
  "Overwatch 2": 2357570,
};

export const coverFor = (name: string) => steamCover(STARTER[name]);
