# Lantern Quality Momentum — predicted-stocks-race-01

![make.fun](https://make.fun/badge/predicted-stocks-race-01.svg)
![rank](https://make.fun/badge/predicted-stocks-race-01/Darius577/makefun-predicted-stocks/rank.svg)
![reward](https://make.fun/badge/predicted-stocks-race-01/Darius577/makefun-predicted-stocks/reward.svg)

Bounty: [predicted-stocks-race-01 on make.fun](https://make.fun/bounty/predicted-stocks-race-01)

Live US equities paper-trading bot for make.fun `predicted-stocks-race-01`
(predicted.gg, Witnessed Ghost League), scored by annualized MPPM(gamma=10)
over NYSE trading-day splits. Paper trading only; no real money.

## Strategy

MPPM with gamma=10 penalizes variance steeply ((gamma/2)·sigma²), so the
optimal book is small, diversified and steady rather than leveraged:

- Deploy ~24% of equity across a 12-name low-volatility quality basket
  (SPY, QQQ, DIA, IWM, AAPL, MSFT, NVDA, AMZN, GOOGL, META, BRK.B, JPM),
  ~2% of equity per name, tagged market orders (`mf1.<commit8>.<n>`).
- Mid-session trim: sell ~40% of each position to bank part of the move
  and cut variance.
- Flatten before the close: lock the intraday result, no overnight gap.

## Layout

- `main.ts` — sandbox entrypoint (Node 22, offline): copies `PREDICTED.json`
  to `/output/PREDICTED.json`.
- `PREDICTED.json` — bind-by-receipt file linking this entry to the fresh
  predicted.gg agent (handle + resting bind order + signed receipt).
- `node/bind.mjs` — deterministic bind-nonce helper (starter).
- `node/bot.mjs` — live bot, phases `buy | trim | flatten | status`.

## Run (own machine, keys never committed)

```sh
CT_API_KEY=... RACE_COMMIT8=<first8 of submitted commit> PHASE=buy node node/bot.mjs
CT_API_KEY=... RACE_COMMIT8=<first8> PHASE=trim node node/bot.mjs
CT_API_KEY=... RACE_COMMIT8=<first8> PHASE=flatten node node/bot.mjs
```

MIT licensed.
