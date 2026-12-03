// Dependencies
const express = require('express');
const { ERROR_CODES } = require('../app/constants');
const { parseMove } = require('./utils');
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
  GAME_NOT_FOUND_MESSAGE,
} = require('./constants/http');

/**
 * Builds the router of the `/game` routes, which start, read and play games by their id. Each
 * path answers a method it does not serve with 405 and its methods in `Allow`, and a game id
 * whose percent-encoding cannot be decoded with 404, as an id that no game has.
 * `public/api/v1/openapi.yaml` documents these routes: keep both in step.
 * @param {object} params
 * @param {import('../worker/createGameStore').GameStore} params.games - The games to serve.
 * @param {object} [params.startLimiter] - The Rate Limiting binding that limits the games each
 *   visitor starts. See `isStartAllowed()`.
 * @returns {express.Router} The router, to mount on `/game`.
 */
const createGameRouter = ({ games, startLimiter }) => {
  const router = express.Router();

  router.route('/').post(limitStarts(startLimiter), async (req, res) => {
    const { gameId, status } = await games.create();

    res.status(CREATED_STATUS)
      .location(`${req.baseUrl}/${gameId}/status`)
      .json({ id: gameId, ...status });
  }).all(answerOtherMethods(WRITE_METHODS));

  router.route('/:gameId/status').get(async (req, res) => {
    const { gameId } = req.params;
    const status = await games.getStatus(gameId);
    if (!status) {
      res.status(NOT_FOUND_STATUS).json({
        code: ERROR_CODES.GAME_NOT_FOUND,
        message: GAME_NOT_FOUND_MESSAGE,
      });
      return;
    }

    res.status(OK_STATUS).json({ id: gameId, ...status });
  }).all(answerOtherMethods(READ_METHODS));

  router.route('/:gameId/play').post(refuseNonJsonBody, parseJsonBody, async (req, res) => {
    const move = parseMove(req.body);
    if (move.error) {
      res.status(BAD_REQUEST_STATUS).json(move.error);
      return;
    }

    const { gameId } = req.params;
    const result = await games.play({ gameId, move });
    if (!result) {
      res.status(NOT_FOUND_STATUS).json({
        code: ERROR_CODES.GAME_NOT_FOUND,
        message: GAME_NOT_FOUND_MESSAGE,
      });
      return;
    }

    if (result.refusal) {
      res.status(BAD_REQUEST_STATUS).json(result.refusal);
      return;
    }

    res.status(OK_STATUS).json({ id: gameId, ...result.status });
  }).all(answerOtherMethods(WRITE_METHODS));

  router.use(answerUndecodableParam(GAME_NOT_FOUND_MESSAGE));

  return router;
};

module.exports = createGameRouter;
