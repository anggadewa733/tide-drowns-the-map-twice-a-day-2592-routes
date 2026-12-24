// quest-chain.js — 18 linked errands across Vesskar. Every quest names a giver
// landmark, a destination landmark, and sometimes the tide state it must be
// finished in: the same road is a walk at LOW, a boat ride at HIGH, a trap RISING.
'use strict';

// from/to are landmark ids (district order in district-atlas.js).
// tide: null = any state; otherwise delivery only counts in that state.
TB.QUEST_DEFS = [
  { from: 4, to: 5, item: 'a crate of salt cod', tide: null, text: 'Saltmarket floods first. Row the cod to Lantern Row before the stalls go under.' },
  { from: 5, to: 6, item: 'the waterproofed atlas', tide: 'LOW', text: 'The Library dome only opens its door at LOW tide. Walk the atlas in on dry mud.' },
  { from: 6, to: 9, item: 'a page of pearl charts', tide: null, text: 'Pearldiver Quay pays for charts of the basins. Cross however the sea allows.' },
  { from: 9, to: 8, item: 'a coil of stilt-rope', tide: 'HIGH', text: 'Mudlark chapel is an island at HIGH tide. Sail the rope straight to its steps.' },
  { from: 8, to: 4, item: 'a basket of mudlark oysters', tide: null, text: 'Oysters for Saltmarket, while the flats are whatever they are.' },
  { from: 4, to: 1, item: 'the market bell clapper', tide: null, text: 'Bellweather rings the flood warning. Carry the clapper up before RISING peaks.' },
  { from: 1, to: 0, item: 'lamp oil for Gullspire', tide: null, text: 'The lighthouse burns brightest when the map is drowned. Top it up.' },
  { from: 0, to: 2, item: 'a gull-feather kite spar', tide: null, text: 'Kitewright will trade a spar for a lesson: mount the Roof-Kite with F.' },
  { from: 2, to: 3, item: 'a sack of kite silk', tide: null, text: 'Emberfall windmill grinds only when the terraces catch the sea breeze.' },
  { from: 3, to: 7, item: 'a jar of ember jam', tide: null, text: 'Down the Orchard Steps, past the shrine, before the jam sets.' },
  { from: 7, to: 11, item: 'a crate of orchard crabs', tide: 'FALLING', text: 'Crabking Cove counts crabs as the water FALLS and the rocks appear.' },
  { from: 11, to: 10, item: 'the Crabking’s tide-table', tide: null, text: 'Reedmarsh plans its whole day around that table. Do not get it wet. Much.' },
  { from: 10, to: 6, item: 'a bundle of dry reeds', tide: 'LOW', text: 'The Library re-thatches its reading room with reeds, at LOW tide only.' },
  { from: 6, to: 4, item: 'the drowned register', tide: 'HIGH', text: 'At HIGH tide the register floats out of the dome. Catch it by skiff for Saltmarket.' },
  { from: 4, to: 9, item: 'a string of tide-pearls', tide: null, text: 'Pearldiver Quay grades pearls by the depth they were found at.' },
  { from: 9, to: 5, item: 'lantern oil, second pressing', tide: 'RISING', text: 'Lantern Row lights its lamps as the water RISES. Arrive with the flood.' },
  { from: 5, to: 1, item: 'a choir of paper boats', tide: null, text: 'Bellweather launches paper boats from the tower steps, flood or no flood.' },
  { from: 1, to: 0, item: 'the Twice-Drowned Crown', tide: 'HIGH', text: 'Final errand: crown the Gullspire light at HIGH tide, when Vesskar is half sea.' },
];

TB.quest = {
  index: 0,          // current quest in the chain
  stage: 'fetch',    // fetch (go to giver) -> deliver (go to destination) -> done
  completed: 0,
  banner: '',
  bannerUntil: 0,
};

TB.currentQuest = function currentQuest() {
  if (TB.quest.index >= TB.QUEST_DEFS.length) return null;
  return TB.QUEST_DEFS[TB.quest.index];
};
TB.questTarget = function questTarget() {
  const q = TB.currentQuest();
  if (!q) return null;
  return TB.LANDMARKS[TB.quest.stage === 'fetch' ? q.from : q.to];
};
TB.questTitle = function questTitle() {
  const q = TB.currentQuest();
  if (!q) return 'Vesskar is yours — free roam';
  const dest = TB.LANDMARKS[q.to].name;
  if (TB.quest.stage === 'fetch') return 'Collect ' + q.item + ' at ' + TB.LANDMARKS[q.from].name;
  return 'Deliver ' + q.item + ' to ' + dest + (q.tide ? ' — at ' + q.tide + ' tide' : '');
};

// E near the target: fetch flips to deliver; deliver checks the tide gate.
TB.tryQuestInteract = function tryQuestInteract(player, now) {
  const q = TB.currentQuest();
  const target = TB.questTarget();
  if (!q || !target) return false;
  const dist = Math.hypot(player.x - target.x, player.y - target.y);
  if (dist > 2.6) return false;
  if (TB.quest.stage === 'fetch') {
    TB.quest.stage = 'deliver';
    TB.quest.banner = 'Carrying ' + q.item + ' → ' + TB.LANDMARKS[q.to].name;
    TB.quest.bannerUntil = now + 4;
    return true;
  }
  if (q.tide && TB.tide.state !== q.tide) {
    TB.quest.banner = 'Too ' + (TB.tide.state === 'LOW' ? 'dry' : 'wet') + ': this delivery counts at ' + q.tide + ' tide (now ' + TB.tide.state + ')';
    TB.quest.bannerUntil = now + 4;
    return true;
  }
  TB.quest.completed++;
  TB.quest.index++;
  TB.quest.stage = 'fetch';
  TB.quest.banner = 'Quest ' + TB.quest.completed + '/18 complete — ' + q.item + ' delivered';
  TB.quest.bannerUntil = now + 5;
  return true;
};
