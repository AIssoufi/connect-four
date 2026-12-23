# 0026. Log the errors without the request

- Date: 2026-12-23
- Status: Accepted

## Context

The logs of the host kept one entry per request for up to 7 days, with its address, which holds
the code of an online game, its headers, which hold the IP address and the browser, and a rough
location. The owner decided to keep the errors of the server alone
([#274](https://github.com/AIssoufi/connect-four/issues/274)).

`invocation_logs: false` removes the entries of the requests. Real errors, provoked on a Preview,
showed that it is not enough: the host adds the event that ran the code to each entry, and the
event of a request holds its address. The entry of `console.error(error)` also lost the message
of the error and kept its stack alone.

## Decision

- `wrangler.jsonc` sets `invocation_logs: false`, for production and for the Previews.
- `ErrorLog`, an entrypoint of the same Worker, is the only code that writes to the console. The
  Worker calls it over RPC through its own `exports`: the event of the entry is then the call of
  `write`, which holds no address.
- `createErrorReporter()` sends it the name, the message and the stack of the error, and no other
  property, since some hold a part of the request.
- `answerRequest()` answers 500 to the errors thrown outside Express, which the host would log
  with the address.

## Alternatives considered

- **The setting alone**: the code of the online game stays in the entry of each error.
- **`console.error` with chosen fields in the error handler**: the host still adds the address.
- **A second Worker for the errors, with the logs of this one off**: it would also hide the
  address when the host stops the Worker, but these failures would leave no trace at all.
  [#292](https://github.com/AIssoufi/connect-four/issues/292) asks the owner.

## Consequences

- An error can no longer be tied to its request: its stack is what remains to find its cause.
- When the call of `ErrorLog` fails, the error leaves no trace, since the fallback would log the
  address. A test of `index.test.js` provokes a real error and reads its entry.
- The failures that the host writes itself keep what it puts in them:
  [docs/deployment.md](../deployment.md#logs) lists them.
