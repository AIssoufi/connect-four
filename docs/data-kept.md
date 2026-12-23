# Data kept

[Back to Architecture](architecture.md)

`public/privacy.html` tells the players this in French. A change to a line of these tables changes
the page in the same pull request.

On the server:

| Data | Until | Where in the code |
| --- | --- | --- |
| Online game: its moves, the rounds won, both nicknames, and a hash of the key of each seat | 7 days after the last action: create, join, play, offer, answer or cancel a rematch, quit before the end of a round | `worker/StoredOnlineGame.js`, `GAME_TTL_MS` |
| Local or computer game: its moves | 7 days after its start or its last move | `worker/Game.js`, `GAME_TTL_MS` |
| Logs of the host: the errors alone | 7 days at most | [Logs](deployment.md#logs) |

Both nicknames are in the state of the game, which anyone who has its code can read. The IP address
is the key of the start rate limit (`GAME_START_LIMITER`), and the application saves it nowhere.

In the browser:

| Data | Until | Where in the code |
| --- | --- | --- |
| Nickname | No end date | `localStorage`, `public/seat-store.js` |
| Last settings against the computer | No end date | `localStorage`, `public/computer-settings.js` |
| Seat of each online game, with its key | The player quits before the end of a round or cancels the invitation, or the page says that the game is no longer available; otherwise no end date | `localStorage`, `public/seat-store.js` |
| Score against the computer | The tab closes | `sessionStorage`, `public/computer-settings.js` |

The site sets no cookie and measures no audience. Only the API docs load files from another company:
Swagger UI, from jsDelivr.
