/** Two lists of words for each genre. A name is one word from each. */
const WORDS: Record<string, [string, string]> = {
  weather: ['Cloudy Drizzle Sunny Thunder Misty Breezy Frosty Rainy Puddle Barometer Hailstone Rainbow', 'Buddy Peek Pal Watch Radar Scout Hour Whisper Window Compass Almanac Umbrella'],
  fitness: ['Sweaty Turbo Iron Morning Mighty Bouncy Couch Sprint Plank Burpee Stamina Pulse', 'Steps Coach Club Reps Stretch Streak Hustle Quest Journal Squad Ladder Sneakers'],
  recipes: ['Crispy Hungry Saucy Golden Midnight Spicy Butter Grandma Lazy Noodle Pepper Leftover', 'Spoon Pantry Skillet Supper Kitchen Bites Cookbook Oven Whisk Table Feast Fridge'],
  photo: ['Dreamy Pixel Velvet Vivid Snappy Golden Retro Glossy Blurry Neon Sepia Candid', 'Lens Darkroom Filter Frame Shutter Canvas Glow Retouch Snapshot Tint Album Portrait'],
  study: ['Clever Bright Curious Quiet Brainy Focus Sharp Midnight Wise Owl Inkwell Exam', 'Notes Flashcards Tutor Desk Scholar Library Lesson Bookmark Quiz Pencil Notebook Mentor'],
  chat: ['Chatty Cozy Loud Gossip Friendly Banter Giggle Pigeon Teacup Hello Campfire Babble', 'Circle Lounge Bubble Corner Room Huddle Wire Nest Porch Table Crowd Parade'],
  farm: ['Turnip Clover Muddy Sunny Pumpkin Barnyard Golden Harvest Rusty Honey Meadow Tractor', 'Tales Acres Valley Fields Orchard Homestead Season Ranch Hollow Harvest Hill Pasture'],
  racing: ['Turbo Nitro Asphalt Midnight Rocket Burning Neon Drift Thunder Chrome Hairpin Redline', 'Rally Circuit Drifters Cup Lap Grid Overdrive Speedway Rivals Sprint Throttle Tarmac'],
  puzzle: ['Tangled Tricky Marble Hidden Twisted Clever Paper Crystal Tiny Folded Curious Seven', 'Blocks Maze Tiles Riddle Knots Shapes Logic Boxes Locks Pieces Patterns Cubes'],
  quest: ['Dragon Rune Ember Shadow Silver Forgotten Crown Moonlit Ancient Goblin Raven Storm', 'Saga Quest Legends Chronicles Keep Prophecy Realm Oath Wanderer Throne Tavern Relic'],
  arena: ['Iron Savage Blazing Titan Steel Rogue Thunder Crimson Hammer Brutal Venom Final', 'Clash Arena Gauntlet Brawl Champions Showdown Pit Strike Duel Rumble Uprising Colosseum'],
  pets: ['Fluffy Wiggly Pocket Sleepy Happy Biscuit Fuzzy Waggy Mittens Bubbles Whisker Hamster', 'Paws Pals Shelter Kennel Tails Basket Parade Friends Burrow Playground Garden Treats'],
  planning: ['Tidy Steady Clear Swift Monday Simple Orderly Agile Sticky Nimble Checkbox Roadmap', 'Board Planner Tasks Sprint Backlog Timeline Desk Agenda Milestone Calendar Track Kanban'],
  invoices: ['Paper Prompt Tidy Copper Penny Honest Ledger Exact Silver Friday Receipt Quick', 'Invoice Billing Ledger Books Receipts Payday Cashbox Balance Stamp Tally Counter Till'],
  support: ['Patient Helpful Kind Speedy Calm Friendly Ticket Ready Rescue Answer Gentle Headset', 'Desk Helpline Inbox Tickets Reply Lifeline Lantern Counter Queue Bell Harbor Line'],
  analytics: ['Sharp Deep Lucid Insight Bold Signal Hidden Metric Prism Curious Funnel Chart', 'Metrics Lens Dashboard Charts Numbers Pulse Report Trends Graph Beacon Telescope Pivot'],
  backup: ['Safe Second Iron Sleepy Spare Solid Frozen Double Bunker Trusty Vault Granite', 'Vault Copy Snapshot Archive Locker Safe Mirror Keep Bunker Restore Shelter Attic'],
  booking: ['Open Early Easy Reserved Corner Golden Next Handy Front Weekend Booked Prompt', 'Slot Table Calendar Seat Booking Ticket Visit Reservation Lobby Appointment Desk Spot'],
};

/** A name that fits the genre. `random` gives numbers from 0 to 1. Names in `taken` are avoided. */
export function productName(genre: string, taken: string[], random: () => number): string {
  const [a, b] = WORDS[genre].map(x => x.split(' ')), n = a.length * b.length, start = Math.floor(random() * n), used = new Set(taken);
  for (let i = 0; i < n; i++) {
    const k = (start + i * 5) % n, x = a[Math.floor(k / b.length)], y = b[k % b.length], name = `${x} ${y}`;
    if (x !== y && !used.has(name)) return name;
  }
  return `${a[0]} ${b[0]} ${taken.length + 1}`;
}
