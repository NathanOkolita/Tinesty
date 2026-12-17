import type { GameId } from "./gameRegistry.ts";

export type GameGuideSection = Readonly<{
  title: string;
  paragraphs: readonly string[];
}>;

export type GameGuide = Readonly<{
  gameId: GameId;
  name: string;
  gameHref: string;
  sections: readonly GameGuideSection[];
}>;

export const GAME_GUIDES: readonly GameGuide[] = [
  {
    gameId: "word-slide",
    name: "Word Slide",
    gameHref: "/game",
    sections: [
      {
        title: "Goal and movement",
        paragraphs: [
          "Slide letters through open spaces and arrange complete English words across or down. A tile may move only along its open row or column; tiles do not jump over one another.",
          "Valid completed words change to the completed-word color. Explicit words do not score.",
        ],
      },
      {
        title: "Scoring and time",
        paragraphs: [
          "The board shows a running word count and score. In timed games, each milestone at 10, 20, 30, and 40 words currently on the board adds 20 seconds once per milestone.",
          "Using every tile in completed words earns a 5,000-point board bonus. A timed completion also earns 500 points for each remaining second.",
        ],
      },
      {
        title: "Standard boards",
        paragraphs: [
          "Easy, Medium, and Hard use the standard board with progressively fewer empty spaces. Timed play starts with two minutes; Casual play continues without the countdown.",
          "A stopped, resumed, or restarted board is no longer eligible to be posted as a first attempt.",
        ],
      },
      {
        title: "Lightning",
        paragraphs: [
          "Complete one word at each of ten stages, beginning with a 2-letter word and increasing through an 11-letter word. Completing a stage briefly pauses the clock and advances to the next word.",
          "Each completed word receives its normal score plus 1,000 points. Completing all ten stages adds 10,000 points and the standard timed completion bonus when applicable.",
        ],
      },
      {
        title: "Waterfall",
        paragraphs: [
          "Three letters enter the top row every 10 seconds and the board shifts down. The fixed supply contains 72 letters; letters that fall off after the supply is exhausted stay gone.",
          "Each unique word scores once even after its letters leave the board. Every 10 unique words adds 20 seconds. Waterfall is timed only.",
        ],
      },
    ],
  },
  {
    gameId: "investment-dynasty",
    name: "Investment Tinesty",
    gameHref: "/games/investment-dynasty",
    sections: [
      {
        title: "Objective",
        paragraphs: [
          "Finish with the most money. Final money includes cash, shareholder bonuses, and the value of shares in active dynasties. A player in debt cannot win.",
        ],
      },
      {
        title: "Your turn",
        paragraphs: [
          "Play one coordinate tile from your hand. Playing an empty coordinate adds a board tile; playing an occupied coordinate removes it. An unplayable tile may be exchanged and redrawn until it is playable.",
          "After placement and any required dynasty decisions, buy up to three total shares from active dynasties, then finish the turn and draw a replacement tile.",
        ],
      },
      {
        title: "Dynasties",
        paragraphs: [
          "Two or more orthogonally connected tiles form a dynasty; diagonal contact does not connect. A new dynasty uses one of six permanent slots and awards its founder one available share.",
          "A dynasty begins at a $200, $300, or $400 base share price. Each tile beyond the first two raises its share price by $100. A dissolved dynasty retains its slot and original base value for a possible restart.",
        ],
      },
      {
        title: "Mergers and splits",
        paragraphs: [
          "Connecting dynasties merges the smaller into the larger unless both have at least 12 tiles. Majority and minority bonuses use the absorbed dynasty's current share price; shareholders may keep, sell, or exchange absorbed shares two-for-one when shares are available.",
          "Removing a tile may split or dissolve a dynasty. The largest resulting group normally retains the original dynasty, and every additional group of at least two tiles requires an available dynasty slot.",
        ],
      },
      {
        title: "Ending the game",
        paragraphs: [
          "Before placing a tile, the current player may choose to end when a dynasty reaches 40 tiles, or when every active dynasty is safe and no new dynasty can be formed. Final shareholder bonuses and active share values are then awarded.",
        ],
      },
    ],
  },
  {
    gameId: "high-roller",
    name: "Busted",
    gameHref: "/games/high-roller",
    sections: [
      {
        title: "Objective",
        paragraphs: [
          "Be the first player to bank exactly the selected target: 500 points for Fast, 1,000 for Normal, or 1,500 for Extended. Going over the target busts the turn.",
        ],
      },
      {
        title: "Reveal and keep",
        paragraphs: [
          "Reveal the available number tiles, select a valid scoring combination to keep, then continue with the remaining tiles or bank the session. If every tile scores, all six become available again.",
          "A turn with no scoring combination ends with Busted and banks nothing from that session.",
        ],
      },
      {
        title: "Scoring",
        paragraphs: [
          "Each 1 scores 10 and each 5 scores 5. Three 1s score 100; three of another number score ten times that number. Six-tile special combinations use the reduced Busted scoring table shown during play.",
        ],
      },
      {
        title: "Getting on the board",
        paragraphs: [
          "A player's first bank must be at least 60 points earned in one session. After entering the game, that player may bank any positive session score before revealing the last available tile.",
        ],
      },
      {
        title: "Carry over",
        paragraphs: [
          "A player already on the board may continue the previous player's non-busting session with its remaining tiles, but must roll at least once before banking the inherited points. A player who has not yet banked the required 60 points must start fresh.",
        ],
      },
    ],
  },
  {
    gameId: "run-down",
    name: "Run Down",
    gameHref: "/games/run-down",
    sections: [
      {
        title: "Objective and setup",
        paragraphs: [
          "Be the first player to legally eliminate every personal tile. Each player receives three hidden tiles and eight private tiles, privately chooses three to place face up, and keeps the remaining five in hand.",
        ],
      },
      {
        title: "Playing values",
        paragraphs: [
          "Play one or more matching values equal to or higher than the pile's top value. A legal play is mandatory. When no known hand or face-up tile is legal, collect the whole pile into your hand.",
        ],
      },
      {
        title: "Special values and clears",
        paragraphs: [
          "A 2 is always legal, resets the required value, and gives another play. A 10 is always legal, clears the pile, and gives another play. Four consecutive tiles of one value also clear the pile and give another play.",
        ],
      },
      {
        title: "Drawing and reserves",
        paragraphs: [
          "Draw back to five after the complete turn while the draw pile remains. After the draw pile and hand are empty, play face-up tiles. Once those are gone, choose hidden tiles one at a time.",
          "An illegal hidden reveal and the current pile move into the player's hand. Revealed hidden tiles never return face down.",
        ],
      },
      {
        title: "Winning",
        paragraphs: [
          "The first player to legally eliminate all hand, face-up, and hidden tiles wins immediately. Remaining places use the fewest personal tiles, with equal counts sharing a place.",
        ],
      },
    ],
  },
  {
    gameId: "frustration",
    name: "Frustration",
    gameHref: "/games/frustration",
    sections: [
      {
        title: "Objective and stages",
        paragraphs: [
          "Complete stages 1 through 9 in order. Each stage requires its listed sets and runs to be placed simultaneously from the starting hand before drawing.",
          "To win, complete stage 9, go out in that round, and finish settlement with the strictly lowest cumulative score.",
        ],
      },
      {
        title: "Turn sequence",
        paragraphs: [
          "Before drawing, optionally place the complete current stage using only tiles already in hand. Then draw exactly one tile from the concealed stock or the top discard.",
          "After drawing, a stage-qualified player may extend table melds or create an extra set or run of at least three. The round ends when a player legally plays the final hand tile onto the table or discards it.",
        ],
      },
      {
        title: "Sets, runs, and wilds",
        paragraphs: [
          "Sets use one value in any colors. Runs use consecutive values 2 through K in one natural color, without wrapping or duplicate represented values.",
          "During stage 1, aces and jokers are natural values and cannot substitute. During stages 2 through 9 they are wild, but each new meld requires a natural anchor and every wild keeps its assigned value and color.",
        ],
      },
      {
        title: "Rounds and scoring",
        paragraphs: [
          "Going out ends the round immediately. Tiles 2 through 9 are worth 5 points, 10 through K are worth 10, and aces and jokers are worth 20. Only tiles remaining in hand score.",
          "Players who placed their stage advance after settlement; others repeat it. Completing stage 9 without the strict win returns that player to stage 1 with the cumulative score retained.",
        ],
      },
      {
        title: "Teams",
        paragraphs: [
          "Four players may use opposite-seat teams. Either teammate may complete the shared stage from one private hand, after which both can add to table melds on their own turns.",
          "Either teammate going out ends the round. Both hands contribute to the shared team score.",
        ],
      },
    ],
  },
  {
    gameId: "transport-tinesty",
    name: "Transport Tinesty",
    gameHref: "/games/transport-tinesty",
    sections: [
      {
        title: "Phase 1 local game",
        paragraphs: [
          "Transport Tinesty is a local route-building game. Choose two to four players, a Pioneer, Merchant, or Dynasty rules preset, a victory style, map density, and one of the twelve approved Phase 1 maps.",
          "Each saved match pins its map and rules versions. Roads, rail, port shipping, recurring economy, facilities, public trading, acquisitions, scoring, endgame, save/resume, and local computer players are active.",
          "An optional mechanical tutorial appears before the first game. It can be replayed from Rules and how to play inside a game.",
        ],
      },
      {
        title: "Starting villages and turns",
        paragraphs: [
          "Players choose different starting villages in seat order. The first gameplay round then runs in reverse selection order.",
          "Each player starts with five route tiles. A turn may contain up to six road placements: the first three are free and placements four through six cost $500 of fictional game currency each.",
        ],
      },
      {
        title: "Building roads",
        paragraphs: [
          "Begin beside your starting village, then extend orthogonally through highlighted land cells. Ordinary road cells cannot branch. Reaching another town completes the route automatically.",
          "When a cell could extend more than one unfinished route, choose the intended route explicitly. When two eligible unfinished routes meet, you may intentionally join them; the older route identity survives and its history records the absorbed route.",
          "Each player has both a color and a distinct ownership pattern. Tap a built road to inspect its owner, endpoints, status, tile count, and joined-route lineage without opening private player information.",
        ],
      },
      {
        title: "Tiles and draft changes",
        paragraphs: [
          "Buy up to three route tiles from the bank and sell up to three route tiles per turn, subject to cash, bank supply, and the hand limit.",
          "Undo removes only the latest road placement in the current construction draft and restores its tile and any placement fee. Buying, selling, or ending the turn closes that undo boundary.",
        ],
      },
      {
        title: "Port shipping",
        paragraphs: [
          "Switch to Shipping to build through violet-highlighted water cells between accessible ports. Shipping never branches offshore, and every ambiguous route, origin, or destination requires an explicit choice.",
          "Each shipping cell uses one route tile, one construction placement, and $500 fictional cash. Merchant and Dynasty also use two wood and two iron. Minor shipping earns 1.5 times road revenue, doubles resource production, and costs $50 maintenance per cell.",
        ],
      },
      {
        title: "River bridges",
        paragraphs: [
          "Build each land approach as a normal road placement. An affordable declared river span then appears in cyan and is constructed all at once; failure leaves the state unchanged.",
          "Each water cell uses one route tile, two construction placements, and $500 fictional cash. Merchant and Dynasty also require two stone and two iron per water cell; buy stored materials from the bank before confirming the bridge. A bridge may cross a perpendicular shipping lane without an extra fee, and the routes remain independent.",
        ],
      },
      {
        title: "Competitor crossings",
        paragraphs: [
          "When two open ends of your unfinished land routes face each other across a straight competitor route, you may build one perpendicular crossing. The routes pass over and under without joining the two owners' networks.",
          "A crossing uses two route tiles, two construction placements, and $500 fictional cash. Merchant and Dynasty also require two stone and two iron. The complete crossing can be undone while it remains the latest construction draft.",
        ],
      },
      {
        title: "Material bank",
        paragraphs: [
          "Merchant and Dynasty players may buy wood, stone, or iron for $250 each, up to 24 purchased units in one turn and within available storage. Storage begins at 24 and each operational owned route adds 12. Held materials may be sold voluntarily for $125 each.",
          "Pioneer does not use materials. Land resources are assigned from a randomized fixed quota of 30% wood, 30% stone, 15% iron, and 25% food.",
        ],
      },
      {
        title: "Town rewards and turn income",
        paragraphs: [
          "Completing a route awards only the destination's highest new connection milestone. Cash is always paid; bonus route tiles come from the finite bank. A permanent ledger prevents duplicate milestone rewards.",
          "At turn availability, completed roads earn 10% of their endpoint town values and pay $25 maintenance per tile. Merchant and Dynasty also collect endpoint terrain resources. Food becomes cash, and excess stored materials sell automatically at half the normal sale value.",
        ],
      },
      {
        title: "Direct rail construction",
        paragraphs: [
          "Switch to Rail to build a railway directly as a separate land route. Each cell uses one route tile, one construction placement, and $500; Merchant and Dynasty also use two stone and two iron.",
          "Direct rail immediately receives double road revenue, triple resource production, and $75 maintenance per tile. A direct rail bridge adds those rail requirements to the normal atomic bridge requirements.",
        ],
      },
      {
        title: "Progressive rail conversion",
        paragraphs: [
          "Tap a completed owned route to convert one land cell at a time. A declared bridge span converts in one atomic action. Each occupied cell costs $500 and one of six development moves; Merchant and Dynasty also spend two stone and two iron per cell.",
          "A partly converted route continues to operate as a road. When every cell is rail, route revenue doubles, endpoint resource production triples, and maintenance becomes $75 per cell. The latest conversion can be undone before a later committed action.",
        ],
      },
      {
        title: "Distribution centers and development",
        paragraphs: [
          "Each player may construct two distribution centers during a game. A basic center occupies an operational land route, adds storage, and earns facility revenue while remaining separately owned from its supporting route. A center may also support an independent branch to a town.",
          "Dynasty may upgrade a basic center to a terminal and then a hub, and may develop route cells through three infrastructure levels. The lowest level across a complete route controls that route's operational multiplier.",
        ],
      },
      {
        title: "Protection and recovery",
        paragraphs: [
          "Merchant and Dynasty may protect completed route cells using development moves and fictional cash. Declared bridges are protected as one atomic structure, and the complete route must be protected for whole-route takeover immunity.",
          "Owned infrastructure may be recovered using construction placements. Eligible actual cash and material investment returns at 50 percent under the displayed recovery quote; supporting distribution-center cells and crossing layers remain guarded until their dependencies are resolved.",
          "An unfinished open terminal tile may instead be repositioned atomically for two normal construction placements. Inventory stays unchanged, the source gives no refund, and the destination pays its complete road, rail, shipping, material, and placement costs. A declared bridge moves only as one whole span to a legal same-size span.",
        ],
      },
      {
        title: "Action cards",
        paragraphs: [
          "Merchant and Dynasty use one private 45-card deck. Drawing consumes the primary action, cards cannot be used until a later own turn, each hand holds at most three cards, and played cards retire permanently.",
          "Railway Conversion, Route Security, Production Boom, Construction Subsidy, Rapid/Major Construction, Legal Protection, Production Restriction, Cease and Desist, Hostile Takeover, and Corporate Takeover are active. Pending hostile actions resolve after target income and before regular play; one reactive Legal Protection card blocks the full pending batch.",
          "Rapid/Major Construction uses a separate fee-free six- or nine-placement allowance, retains all mode and material costs, and requires a card-funded route completion before the turn can end.",
        ],
      },
      {
        title: "Route and facility acquisitions",
        paragraphs: [
          "Merchant and Dynasty players may initiate one ordinary route acquisition per match from a shared connected town or eligible distribution-center foothold. It consumes the primary action, locks the completed route, and reserves four times the route's current asset value for payment to its owner.",
          "Hostile Takeover may claim an unprotected or partially protected completed route of at most nine occupied cells without compensation. Corporate Takeover has the same route limit but overrides complete route protection, or may claim one distribution center reached by the attacker's completed direct route. A takeover card cannot target a player who already finished their final regular turn.",
          "The owner collects normal turn income before reviewing the pending action. One eligible reactive Legal Protection card blocks the complete pending batch; reserved ordinary cash returns, but the ordinary allowance and attacking cards remain spent. Successful route acquisition strips route protection, preserves the physical investment, and grants three rounds of acquisition immunity.",
        ],
      },
      {
        title: "Public trading",
        paragraphs: [
          "Merchant and Dynasty may publish up to three public offers exchanging only fictional cash, wood, stone, and iron. Both sides must contain value. Publishing moves the offered assets into escrow immediately, and reserved materials still consume storage.",
          "Local offers may be created, changed, withdrawn, or accepted only on the active player's turn. The first valid acceptance settles atomically without consuming a turn allowance; remaining offers release before final scoring.",
        ],
      },
      {
        title: "Scoring and endgame",
        paragraphs: [
          "Connected Towns counts unique towns served by a player's operational network plus the starting village. Gross Wealth combines fictional cash, stored materials, retained route tiles, and standard configured infrastructure value. Exact ties share the victory.",
          "A configured round limit preserves equal turns. The natural endgame begins when the tile bank empties and every town is connected; eligible players may also initiate and second the approved countdown. Unaccepted trades release before the final standings are calculated.",
        ],
      },
      {
        title: "Saving the playtest",
        paragraphs: [
          "The local playtest saves to the active Tinesty profile and can be resumed from Matches. Strict rule versions reject incompatible preview saves instead of silently changing them.",
        ],
      },
    ],
  },
] as const;

function searchableGuideText(guide: GameGuide): string {
  return [
    guide.name,
    ...guide.sections.flatMap((section) => [section.title, ...section.paragraphs]),
  ].join(" ").toLocaleLowerCase("en-US");
}

export function searchGameGuides(query: string): readonly GameGuide[] {
  const normalized = query.trim().toLocaleLowerCase("en-US");
  if (!normalized) return GAME_GUIDES;
  const terms = normalized.split(/\s+/u);
  return GAME_GUIDES.filter((guide) => {
    const text = searchableGuideText(guide);
    return terms.every((term) => text.includes(term));
  });
}
