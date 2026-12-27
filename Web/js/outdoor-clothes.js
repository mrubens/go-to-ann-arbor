// Compact styles for the shared pedestrian mesh. Keep the lower byte
// of pose.y for the rig's own appearance, campus colours and expression.
export const OUTFIT = { EVERYDAY: 0, TEE: 1, SHORTS: 2, SHELL: 3, COAT: 4, KNIT: 5, COUNTER: 6 };
export const OUTFIT_UNIT = 256;

// Only a fallback for an unavailable reading. A warm February afternoon
// or cold June night should follow the reported temperature instead.
const byMonth = [29, 32, 42, 54, 64, 75, 80, 78, 68, 55, 43, 34];

export function outdoorTemperature(life) {
  return life.tempF ?? ((byMonth[life.month - 1] ?? 55) - (life.hour < 9 || life.hour >= 20 ? 8 : 0));
}

export function outdoorClothes(life, seed) {
  const t = outdoorTemperature(life);
  // A stable preference per person, so a few degrees can bring a mix
  // of outfits without changing them at every intersection.
  const roll = seed * .754877666;
  const feels = t + (roll - Math.floor(roll) - .5) * 15;
  const preference = seed * .37917 % 1;
  if (life.snow || t <= 40 || feels <= 41) {
    const hat = feels < (life.snow ? 44 : 36) && (preference > .15 || t < 15);
    return hat ? OUTFIT.KNIT : OUTFIT.COAT;
  }
  if (life.rain) return OUTFIT.SHELL;
  if (feels >= 76 && preference < .72) return OUTFIT.SHORTS;
  if (feels >= 66) return OUTFIT.TEE;
  return OUTFIT.EVERYDAY;
}

// Keep a helmet clear of a knit hat. Motorcycle riders keep a riding
// jacket and long trousers even when pedal traffic is in short sleeves.
export function riderClothes(life, seed, helmet, motor) {
  const outfit = outdoorClothes(life, seed);
  if (helmet && outfit === OUTFIT.KNIT) return OUTFIT.COAT;
  if (motor && (outfit === OUTFIT.TEE || outfit === OUTFIT.SHORTS)) return OUTFIT.SHELL;
  return outfit;
}
