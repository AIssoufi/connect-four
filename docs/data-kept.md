# Data kept

[Back to Architecture](architecture.md)

`public/privacy.html` tells the players this in French. A change to a line of these tables changes
the page in the same pull request.

On the server:

| Data | Until | Where in the code |
| --- | --- | --- |
| Online game: its moves, the rounds won, both nicknames, and a hash of the key of each seat | 7 days after the last action: create, join, play, offer, answer or cancel a rematch, quit before the end of a round; or as soon as the server receives the cancellation of the host, before the guest joins | `worker/StoredOnlineGame.js`, `GAME_TTL_MS` and `quit` |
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
| Erasing mark: the time at which a page was first left with a text in « Ton pseudo » other than the nickname kept, never the text | No end date | `localStorage`, `public/nickname-field.js` |

« Effacer de ce navigateur », on the privacy page, ends all five at once, whatever their « Until »
([#277](https://github.com/AIssoufi/connect-four/issues/277)). `forgetBrowserData` of
`public/browser-storage.js` empties the two storages whole, so a key added later goes too;
`public/browser-storage.test.js` fails when the site keeps something anywhere else, such as a
cookie. Two things stay out of its reach: the games on the server, and another open tab, which keeps
its own score, and its seat in memory until it closes.

The erasing mark lets a page that the Back button brings back from the memory of the browser know
that everything was erased meanwhile, and so forget a nickname that was typed on it and never kept
([#340](https://github.com/AIssoufi/connect-four/issues/340)). It says nothing of the player and
goes to no server.

The site sets no cookie and measures no audience. Only the API docs load files from another company:
Swagger UI, from jsDelivr.
