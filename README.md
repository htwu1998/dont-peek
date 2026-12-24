# Don't Peek

A three-minute game about why stopping an A/B test the moment it looks like a winner will fool you.

**[Play it](https://htwu1998.github.io/dont-peek/)**

<img src="docs/round.gif" width="320" alt="A soufflé bakes behind an oven door. Each peek makes it sink and complain. An early winner turns out to be a false win. Then 1,000 tests with no real difference are baked, and the baker who peeks gets about four times as many false wins as the one who looks once.">

## The idea

Every A/B test is a soufflé in an oven, and checking the result early is opening the door. The peek doesn't change the data, but every extra look gives luck another chance to pass for a winner. Wait for the timer, or use a rule built for peeking.

## More on the menu

Four one-minute lessons, each with its own link:

| Lesson | Teaches | The point |
| --- | --- | --- |
| [How Many Tasters?](https://htwu1998.github.io/dont-peek/#sample-size) | Sample size | Half the difference needs four times the customers |
| [The Luck Stamp](https://htwu1998.github.io/dont-peek/#significance) | Statistical significance | Significant doesn't mean big, and no stamp doesn't mean no difference |
| [Blame the Umbrella](https://htwu1998.github.io/dont-peek/#causation) | Correlation and causation | A coin flip breaks the link to hidden causes |
| [Burnt Bottoms](https://htwu1998.github.io/dont-peek/#guardrails) | Guardrails | Choose what must not get worse, and the limit, before you start |

## How often peeking fools you

These tests have no real difference. You check at evenly spaced times and stop at the first result under 5% (two-sided).

| Looks | False wins, exact | False wins, simulated | With the sequential rule, simulated |
| ---: | ---: | ---: | ---: |
| 1 | 5.0% | 5.05% | 4.99% |
| 2 | 8.3% | 8.21% | 4.99% |
| 5 | 14.2% | 14.01% | 4.97% |
| 10 | 19.3% | 19.25% | 5.09% |
| 20 | 24.8% | 24.65% | 5.02% |
| 50 | 32.0% | 31.99% | 4.97% |

Each simulated figure comes from 200,000 tests. The sequential rule's exact rate is never above 5%, and its simulated rates wobble around that.

## The rule that lets you peek

The "glass door" in the game is **alpha spending** (Lan and DeMets, 1983), with their O'Brien–Fleming-type spending function. It treats the 5% risk of a false win as a budget and spends almost none of it early, so an early winner needs much stronger proof than a late one.

It has a cost. With 14 looks at a real difference that one final look would find 80% of the time:

| | Average day called, of 14 | Real winners found |
| --- | ---: | ---: |
| Peek and stop at 5% | 5.6 | about 87% |
| Peek with the sequential rule | 9.8 | about 78% |
| One look at the end | 14 | 80% |

Sources:

- K. K. Gordon Lan and David L. DeMets, "Discrete Sequential Boundaries for Clinical Trials", *Biometrika* 70(3), 1983, [doi:10.2307/2336502](https://doi.org/10.2307/2336502)
- University of Wisconsin, [Programs for Computing Group Sequential Boundaries Using the Lan-DeMets Method](https://biostat.wiscweb.wisc.edu/resources/software/programs-for-computing-group-sequential-boundaries-using-the-lan-demets-method/), whose published bars the tests check against

## Run the tests

You need Node 20 or later. There is nothing to install.

```sh
npm test
```

The tests check the six rates above to within half a point, the sequential bars against published values, and that the sequential rule stays at or below 5%. They also check that each lesson's story matches its numbers.

To play it on your own machine:

```sh
python3 -m http.server
```

Then open <http://localhost:8000>.

## Good to know

- "Chance this is luck" is the game's short name for the p-value: how often pure luck alone would make a gap at least this big.
- The four rounds are picked, so that everyone meets a dud that looks like a winner. The 1,000-test bake is not: every bake is fresh and random.
- The soufflé's height falls with the exact chance that a test with no difference would have fooled you by now, given the days you looked.
- The bakery and its results are invented. The dots in Blame the Umbrella are simulated, with fixed seeds, so everyone sees the same days.
- The menu remembers which lessons you've finished in your own browser. Nothing is sent anywhere.

## What's in here

| File | What it does |
| --- | --- |
| `stats.js` | All the math, shared by the page, the worker and the tests |
| `game.js` | The four rounds |
| `batch.js` | The 1,000-test bake, the glass door and the takeaway card |
| `menu.js` | The menu and the four one-minute lessons |
| `lessons.js` | The facts and rules behind those lessons, with no page code |
| `bake-worker.js` | Runs the big bakes off the main thread |
| `souffle.js` | Draws the soufflé |

The fonts are DynaPuff and Figtree, under the SIL Open Font License. Their licenses are in `fonts/`.
