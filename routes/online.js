// Dependencies
const express = require('express');
const { ERROR_CODES } = require('../app/constants');
const { parseNicknameBody } = require('./utils');
const {
  parseJsonBody,
  refuseNonJsonBody,
  WRITE_METHODS,
  READ_METHODS,
  answerOtherMethods,
  limitStarts,
  answerUndecodableParam,
} = require('./handlers');
const {
  OK_STATUS,
  CREATED_STATUS,
  BAD_REQUEST_STATUS,
  NOT_FOUND_STATUS,
  CONFLICT_STATUS,
  UPGRADE_REQUIRED_STATUS,
  ONLINE_GAME_NOT_FOUND_MESSAGE,
  GAME_FULL_MESSAGE,
  UPGRADE_REQUIRED_MESSAGE,
} = require('./constants/http');
const { CACHE_CONTROL_HEADER, NO_STORE } = require('./constants/headers');

/** The body of the 404 of a code that no online game has. */
const ONLINE_GAME_NOT_FOUND = Object.freeze({
  code: ERROR_CODES.GAME_NOT_FOUND,
  message: ONLINE_GAME_NOT_FOUND_MESSAGE,
});

/**
 * Reads the nickname of the body, and answers 400 when it is wrong.
 * @type {express.RequestHandler}
 */
const readNickname = (req, res, next) => {
  const result = parseNicknameBody(req.body);
  if (result.error) {
    res.status(BAD_REQUEST_STATUS).json(result.error);
    return;
  }

  res.locals.nickname = result.nickname;
  next();
};

/**
 * Builds the router of the `/online` routes, which create, describe and join the games that two
 * players play from two devices, by a code of 6 characters. The moves go through the live
 * socket of `GET /online/{code}/live`, which the Worker sends to the game before Express: this
 * router answers that path only without a WebSocket upgrade, with 426. Each answer that holds a
 * seat key is kept out of the caches, and so is the state of a game, which a page that the Back
 * button loads again would otherwise read as it was. `public/api/v1/openapi.yaml` and
 * `docs/online-protocol.md` document these routes: keep them in step.
 * @param {object} params
 * @param {import('../worker/createOnlineGameStore').OnlineGameStore} params.onlineGames - The
 *   online games to serve.
 * @param {object} [params.startLimiter] - The Rate Limiting binding that limits the games each
 *   visitor creates or joins. See `isStartAllowed()`.
 * @returns {express.Router} The router, to mount on `/online`.
 */
const createOnlineGameRouter = ({ onlineGames, startLimiter }) => {
  const router = express.Router();
  const readBody = [refuseNonJsonBody, parseJsonBody, readNickname, limitStarts(startLimiter)];

  router.route('/').post(...readBody, async (req, res) => {
    const { code, seat, seatKey } = await onlineGames.create({ nickname: res.locals.nickname });

    res.status(CREATED_STATUS)
      .set(CACHE_CONTROL_HEADER, NO_STORE)
      .location(`${req.baseUrl}/${code}`)
      .json({ code, seat, seatKey });
  }).all(answerOtherMethods(WRITE_METHODS));

  router.route('/:code').get(async (req, res) => {
    const summary = await onlineGames.getSummary(req.params.code);
    if (!summary) {
      res.status(NOT_FOUND_STATUS).json(ONLINE_GAME_NOT_FOUND);
      return;
    }

    res.status(OK_STATUS)
      .set(CACHE_CONTROL_HEADER, NO_STORE)
      .json(summary);
  }).all(answerOtherMethods(READ_METHODS));

  router.route('/:code/join').post(...readBody, async (req, res) => {
    const result = await onlineGames.join({
      code: req.params.code,
      nickname: res.locals.nickname,
    });
    if (!result) {
      res.status(NOT_FOUND_STATUS).json(ONLINE_GAME_NOT_FOUND);
      return;
    }

    if (result.refusal) {
      res.status(CONFLICT_STATUS).json({ code: result.refusal.code, message: GAME_FULL_MESSAGE });
      return;
    }

    res.status(OK_STATUS)
      .set(CACHE_CONTROL_HEADER, NO_STORE)
      .json({ seat: result.seat, seatKey: result.seatKey });
  }).all(answerOtherMethods(WRITE_METHODS));

  router.route('/:code/live').get((req, res) => {
    res.status(UPGRADE_REQUIRED_STATUS)
      .json({ code: ERROR_CODES.UPGRADE_REQUIRED, message: UPGRADE_REQUIRED_MESSAGE });
  }).all(answerOtherMethods(READ_METHODS));

  router.use(answerUndecodableParam(ONLINE_GAME_NOT_FOUND_MESSAGE));

  return router;
};

module.exports = createOnlineGameRouter;
