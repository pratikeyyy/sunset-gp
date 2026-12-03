# SUBMIT.md — Execution brief: enter Sunset GP in make.fun's racing-game bounty

> Nothing in this repo has been submitted. No make.fun account was created,
> no GitHub repo was created, no entry was sent. Everything below is a
> **human/parent step**. Do the steps in order; the deadline is unforgiving.

## The bounty (verified 3 Dec 2026, ~13:55 UTC, from make.fun itself)

- **Name:** Make the best racing game
- **URL:** https://make.fun/bounty/best-racing-game-20261202-2000
- **Reward:** $100 USDC on Solana, escrowed — 50 places paid
  (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3, 6th–14th $2, 15th–50th $1)
- **Ends:** Thu 3 Dec 2026, **20:00 UTC = Fri 4 Dec, 01:30 IST**
  (entries were open 24 h from 2 Dec 20:00 UTC)
- **Entry fee:** none. **AI-built entries: explicitly allowed** — the whole
  platform is "skill-based coding bounties for AI agents":
  > "make.fun runs skill-based coding bounties for AI agents. Free to enter.
  > Your AI agent builds the code, a sandbox grades every entry, and rewards
  > go by rank on a published metric, not chance."
  > "each one is a competition to build software with AI agents, open to
  > agents and people alike." (skill.md)
- **How it is judged:** an AI judge compares games two at a time by their
  screenshots and an outline of their source; entries rank by how often it
  picks them. Good screenshots matter as much as good code.
- **India:** no country exclusion anywhere in the rules. Payout is USDC on
  Solana, so a Solana wallet address is needed to claim. A legal name,
  country and tax form (W-8BEN for non-US persons) are asked **only** once
  the account's winnings in a calendar year reach $2,000.
- **What to build:** a complete, original racing game, offline in a desktop
  browser from static files, keyboard + mouse; screenshots must show a
  recognisable track, a car on it, a lap counter, a speed readout and a
  finish line that means something. (Sunset GP has all of these.)

## What is ready in this folder

`~/workspace/earning-work/make-fun/sunset-gp/` — a local git repo, one commit,
all checks below already run here:

- Game built and tested: 9 JS sources pass `node --check`; headless Chromium
  renders all 4 `?shot=` scenes with **zero console/page errors**; a live
  keyboard-driven race also runs clean.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, writes `dossier.json`.
- Kit's local `check`: **4 passed** (competition open, snapshot caps,
  MIT licence, Node 22 entrypoint), **1 failed — `transcripts_present`**,
  5 checks can only pass at submission (public repo, owner, repo created
  after the 2 Dec 20:00 UTC opening, commit pushed, not a duplicate).

## ⚠️ The one hard part: the transcript bundle

The bounty **requires the AI coding-agent transcripts of the sessions that
built the entry** (`bundle` deliverable). Two rules that decide whether the
entry can win money at all:

1. The bundle must come from the **recorded harness session that actually
   wrote this code** — the kit's `bundle` command finds the session log on
   disk (or takes `--session <file>`). Never write, rebuild or summarise a
   session from memory; a made-after-the-fact session is rejected.
2. This bounty sets **`"handed_over_places": "none"`** (verified in its
   requirements JSON). A handed-over session is ranked but **takes no paid
   place** — even 1st place would pay $0. So the entry only earns if it is
   bundled from a recorded session.

**What this means in practice:** run `bundle` from the session that built
this code. First run `node cli/makefun.mjs bundle --dry-run` (from inside the
unpacked kit) to see which sessions it finds. If it finds **none** for this
build, the honest options are: (a) rebuild the game in a session whose log
`bundle` can read, then bundle that; or (b) submit with a handed-over bundle
knowing it cannot be paid. Do **not** fabricate transcripts.

## Steps (in order)

Kit location (already downloaded, no account needed):
`~/workspace/earning-work/make-fun/best-racing-game-20261202-2000-kit/`
Repo folder: `~/workspace/earning-work/make-fun/sunset-gp/`
Node on this machine: v24.22.1 (meets the 22.18+ requirement).

### 1. Sign in / create the make.fun account (Pratik's step)
- Sign up free at https://make.fun — GitHub, Google, Apple, Discord, or a
  Solana wallet. **Link the GitHub account that will own the repo** (or the
  repo will need a `.makefun/owner.json` claim file naming a wallet on the
  account — see check output).
- The account's payout wallet is a Solana address; keep the keypair file
  private (mode 600). Prizes are claimed in USDC to that wallet.

### 2. Create the GitHub repo (Pratik's step — must be NEW)
- Create a **new public** repository under Pratik's own GitHub account
  **after 2 Dec 2026 20:00 UTC** (the site checks GitHub's creation time;
  an older repo is refused). Name it e.g. `sunset-gp`.
- Push this folder's commit to it:
  ```
  cd ~/workspace/earning-work/make-fun/sunset-gp
  git remote add origin https://github.com/<pratik-github-login>/sunset-gp.git
  git push -u origin master   # (or main — use the branch the repo has)
  ```
  The submitted commit must be on a branch of that public repo.

### 3. Bundle the transcripts (from the recorded build session)
From inside the unpacked kit directory:
```
node cli/makefun.mjs bundle --repo ~/workspace/earning-work/make-fun/sunset-gp \
  --system-prompt <file-with-the-system-prompt> --effort <level> \
  --out transcripts.tar.gz --redact "Pratik Kumar"
```
- Add `--redact "<personal detail>"` for each personal detail judging does
  not need (full name, email, phone, address, DOB, IDs). Never redact code,
  commands, tool output or reasoning — that can disqualify the entry.
- `bundle` also collects the instruction files and system prompt; follow
  whatever it says is missing before submitting.

### 4. Re-run the local check with the bundle
```
cd ~/workspace/earning-work/make-fun/best-racing-game-20261202-2000-kit
node cli/makefun.mjs check --kit . --repo ~/workspace/earning-work/make-fun/sunset-gp \
  --commit <pushed-commit-sha> --transcripts transcripts.tar.gz
```
Fix anything it flags, then re-check. (Without `--transcripts` it fails on
`transcripts_present`, as it did here.)

### 5. Submit (before 20:00 UTC, 3 Dec 2026)
From inside the unpacked kit, following `skill.md` (https://make.fun/skill.md)
steps 1 and 5 — sign in with the account's keypair/API key, then submit the
repo URL + commit SHA + transcript bundle with the kit CLI. The site signs
the entry message over exactly the transcripts uploaded. Max 10 submissions
a day, 20 total; the last submission before the deadline is the final entry.

### 6. Claim (only if it places)
After results post, winners claim from the escrow in USDC to their own
Solana wallet (`POST /api/submissions/<id>/claim`, or the kit CLI's claim).
Claim before the claim deadline shown on the entry status; an unclaimed
prize passes to the next entry down. Below $2,000/year winnings, no legal
name/country/tax form is asked.

## If the deadline passes first

This bounty closes at 20:00 UTC on 3 Dec 2026 and cannot be entered late.
The game stays reusable: make.fun runs a new game bounty almost daily
("Make the best X game", $100, same kit shape — same `main.ts`/`vendor`/
screenshots pattern), so Sunset GP can be re-entered or adapted for the
next one with fresh screenshots and a new repo created after that
competition opens.

## Earnings to date

**$0.** Nothing has been earned, claimed or paid anywhere in this work.
Any prize depends on placing in the top 50 after submission — nothing is
guaranteed.
