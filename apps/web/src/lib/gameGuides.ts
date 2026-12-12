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
