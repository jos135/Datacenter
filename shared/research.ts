// Choices that make every company different: research, and one perk for each location.
import { PLACES } from './catalog.ts';
import type { World } from './types.ts';

export interface Topic { id: string; branch: string; name: string; about: string; cost: number; level: number; needs?: string }
const t = (id: string, branch: string, name: string, about: string, cost: number, level: number, needs?: string): Topic => ({ id, branch, name, about, cost, level, ...(needs && { needs }) });
export const TOPICS: Topic[] = [
  t('airflow', 'Hardware', 'Tidy airflow', 'Chillers cool 15% more.', 6, 2), t('fuses', 'Hardware', 'Smart fuses', 'Generators give 15% more power.', 12, 3, 'airflow'),
  t('clock', 'Hardware', 'Overclocking', 'Racks give 8% more compute.', 25, 5, 'fuses'), t('clips', 'Hardware', 'Quick connectors', 'Cables cost half as much and reach 45 meters.', 40, 7, 'clock'), t('liquid', 'Hardware', 'Liquid cores', 'Racks give another 10% compute.', 70, 9, 'clips'),
  t('testers', 'Products', 'User testing', 'Products score 3 points higher.', 6, 2), t('reuse', 'Products', 'Reusable code', 'Development goes 10% faster.', 12, 3, 'testers'),
  t('patch', 'Products', 'Patch party', 'Updates take 40% less work.', 25, 5, 'reuse'), t('fans', 'Products', 'Fan club', 'Income fades 15% slower.', 40, 7, 'patch'), t('mouth', 'Products', 'Word of mouth', 'Going viral lasts twice as long.', 70, 9, 'fans'),
  t('shoes', 'Team', 'Good shoes', 'Everyone walks 12% faster.', 6, 2), t('tools', 'Team', 'Good tools', 'Repairs take one step less.', 12, 3, 'shoes'),
  t('rituals', 'Team', 'Friday cake', 'Team spirit fades half as fast.', 25, 5, 'tools'), t('wages', 'Team', 'Free lunch', 'Employees ask 30% less.', 40, 7, 'rituals'), t('shift', 'Team', 'Night shift', 'Technicians and drones start at once and work twice as fast.', 70, 9, 'wages'),
];
export interface Perk { id: string; place: number; name: string; about: string }
const p = (id: string, place: number, name: string, about: string): Perk => ({ id, place, name, about });
export const PERKS: Perk[] = [
  p('owls', 0, 'Night owls', 'Development goes 8% faster.'), p('penny', 0, 'Penny pinchers', 'Machines cost 8% less.'), p('tinker', 0, 'Tinkerers', 'Rack parts cost 8% less.'),
  p('open', 1, 'Open door', 'Big customers pay 30% more.'), p('green', 1, 'Green power', 'Electricity costs half as much.'), p('quality', 1, 'Quality first', 'Products score 3 points higher.'),
  p('hype', 2, 'Hype machine', 'Every launch starts viral for 30 seconds.'), p('calm', 2, 'Keep calm', 'Crises and heat waves are half as strong.'), p('think', 2, 'Big thinkers', 'Racks give 8% more compute.'),
  p('legend', 3, 'Living legends', 'Products earn 10% more.'), p('robots', 3, 'Robot friends', 'Drones and technicians move twice as fast.'), p('giant', 3, 'Dream big', 'Huge and colossal products take 15% less work.'),
];
export const knows = (w: World, id: string) => w.research.done.includes(id) || w.perks.includes(id);
/** 1, or `v` if the company has this topic or perk. */
export const fx = (w: World, id: string, v: number) => (knows(w, id) ? v : 1);
export const perkChoice = (w: World) => PLACES.findIndex((_, i) => i <= w.location && !PERKS.some(q => q.place === i && w.perks.includes(q.id)));

export function study(w: World, id: string) {
  const q = TOPICS.find(x => x.id === id);
  if (!q) return 'Unknown topic.';
  if (knows(w, id)) return 'You already know this.';
  if (w.level < q.level) return `Unlocks at level ${q.level}.`;
  if (q.needs && !knows(w, q.needs)) return `First study ${TOPICS.find(x => x.id === q.needs)!.name}.`;
  if (w.research.points < q.cost) return `You need ${q.cost} ideas.`;
  w.research.points -= q.cost; w.research.done.push(id); return '';
}
export function choosePerk(w: World, id: string) {
  const q = PERKS.find(x => x.id === id);
  if (!q || q.place !== perkChoice(w)) return 'You can\'t choose this now.';
  w.perks.push(id); return '';
}
/** Ideas come from launches, big customers and solving things together. */
export const ideas = (w: World, n: number) => { w.research.points += Math.max(1, Math.round(n)); };
