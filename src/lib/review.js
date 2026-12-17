import { canCut } from './drops.js';

export function reviewReasons(event) {
  const reasons = [];
  if (event.isNew) reasons.push('New');
  if (!event.original && !event.cut) {
    if (canCut(event)) reasons.push('Made Top Cut?');
    if (event.rounds.join('').endsWith('LL')) reasons.push('Check last round played');
  }
  return reasons;
}
