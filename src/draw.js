import { randomInt } from 'node:crypto';

// Shuffle everyone into one random ring; each person gives to the next.
// A ring means nobody can draw themselves and nobody is left out.
export function drawRing(ids) {
  if (ids.length < 3) throw new Error('At least 3 people are needed for a draw.');
  const ring = [...ids];
  for (let i = ring.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [ring[i], ring[j]] = [ring[j], ring[i]];
  }
  return ring.map((giver, i) => [giver, ring[(i + 1) % ring.length]]);
}
