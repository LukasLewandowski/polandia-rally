# Proof of the licence of RallyBench

rally-one is built on [RallyBench](https://github.com/matthewthedude/rallybench) by Matthew Abides. This folder keeps what he published about its licence, in case the repository changes or disappears.

`LICENSE`, `CREDITS.md` and `README.md` are unchanged copies from commit `1c97e5c` of the original, taken on 30 December 2026. Links between them point to files of the original.

| | Licence | Where he says so |
| --- | --- | --- |
| Code: `src`, `pipeline`, `test`, `tools`, `functions` | MIT | `LICENSE`; `CREDITS.md`, last section; `README.md`, *Licence*; `license` in his `package.json` |
| `public/assets`, pictures in `docs/`, the film | CC BY 4.0 | `CREDITS.md`, last section; `README.md`, *Licence* |
| Scans, sky, recordings of crashes | CC0 | `CREDITS.md` |

## Commits of the original

| Commit | Date (UTC) | |
| --- | --- | --- |
| `2fd8ee054521183c04aafb52b4aebd849251e096` | 2026-12-22 | first public release, already with both licences |
| `bc4fea4e4b72cfe994044d596d581c7ef6bd2fae` | 2026-12-23 | carries a signature of GitHub, which covers all files including `LICENSE` |
| `1c97e5ceb38945f9bf8508d483ff9243247f8154` | 2026-12-26 | newest one in rally-one |

`LICENSE` is the same file in all three: git blob `dca7343ee6832b22f504c3e1663411d5eca6e511`, SHA-256 `76b5fa2c854dd0852e583cc1f3285e379556fc5ec8c4cf7d6a1c65dda5d78b98`.

The history of rally-one contains his commits. Those up to `5f73c30` have the same hash as in the original. The later ones have the same content but other hashes, because they were replayed without their signatures: `1c97e5c` is `0662e8a` here, and both have the tree `efd9e16553dd71c925eb43f6b9c68c999f156e4b`.

## If he changes the licence

A new licence counts for what he publishes under it. CC BY 4.0 says that it is irrevocable (section 2(a)(1)) and that it stays when the author stops handing out the work (section 6(c)). MIT has no clause for taking it back.

So before every merge from the original: compare its `LICENSE` and the last section of its `CREDITS.md` with the copies here. If they differ, do not merge before the new terms are clear.
