// Dependencies
const express = require('express');
const { ERROR_CODES } = require('../app/constants');
const createGameRouter = require('./index');
const createOnlineGameRouter = require('./online');
const { isExposedClientError, getClientErrorCode } = require('./utils');
const {
  NOT_FOUND_STATUS,
  SERVER_ERROR_STATUS,
  ROUTE_NOT_FOUND_MESSAGE,
  SERVER_ERROR_MESSAGE,
} = require('./constants/http');
const {
  CONTENT_TYPE_OPTIONS_HEADER,
  NO_SNIFF,
  STRICT_TRANSPORT_SECURITY_HEADER,
  HTTPS_ONLY_FOR_A_YEAR,
  CONTENT_SECURITY_POLICY_HEADER,
  SAME_ORIGIN_ONLY_POLICY,
  ACCEPT_HEADER,
  REFERRER_POLICY_HEADER,
  ORIGIN_ONLY_ACROSS_SITES,
  PERMISSIONS_POLICY_HEADER,
  NO_UNUSED_FEATURES,
  CROSS_ORIGIN_OPENER_POLICY_HEADER,
  SAME_ORIGIN_OPENER,
} = require('./constants/headers');
const {
  NOT_FOUND_FORMATS,
  HTML_FORMAT,
} = require('./constants/notFoundFormats');
const NOT_FOUND_PAGE = require('./notFoundPage');

/**
 * Writes an unexpected error to the console, for an app that runs outside the Worker.
 * @param {unknown} error - The error.
 */
const logToConsole = (error) => {
  // eslint-disable-next-line no-console
  console.error(error);
};

/**
 * Builds the Express app of the API: the `/game` routes, the `/online` routes, a 404 for any other
 * path (an HTML page when `Accept` prefers it, as a browser does, JSON otherwise), and an error
 * handler that answers JSON without the stack trace. Every answer sends
 * `X-Content-Type-Options: nosniff`, `Strict-Transport-Security: max-age=31536000`,
 * `Permissions-Policy` and `Cross-Origin-Opener-Policy: same-origin`. The Worker
 * serves the files of `public/` before any request reaches this app.
 * @param {object} params
 * @param {import('../worker/createGameStore').GameStore} params.games - The games to serve.
 * @param {import('../worker/createOnlineGameStore').OnlineGameStore} [params.onlineGames] - The
 *   online games to serve. Without them, `/online` is not served.
 * @param {object} [params.startLimiter] - The Rate Limiting binding that limits the games each
 *   visitor starts or joins. Without it, nothing is limited.
 * @param {(error: unknown) => void} [params.reportError] - Sends an unexpected error to the logs.
 *   The Worker passes one that leaves the request out of them, see `createErrorReporter()`. The
 *   console by default.
 * @returns {express.Express} The app, ready to listen.
 */
const createApp = ({
  games, onlineGames, startLimiter, reportError = logToConsole,
}) => {
  const app = express();
  app.disable('x-powered-by');

  // Set before any route, so that the 404 and the error answers carry it too.
  app.use((req, res, next) => {
    res.set(CONTENT_TYPE_OPTIONS_HEADER, NO_SNIFF);
    res.set(STRICT_TRANSPORT_SECURITY_HEADER, HTTPS_ONLY_FOR_A_YEAR);
    res.set(PERMISSIONS_POLICY_HEADER, NO_UNUSED_FEATURES);
    res.set(CROSS_ORIGIN_OPENER_POLICY_HEADER, SAME_ORIGIN_OPENER);
    next();
  });

  app.use('/game', createGameRouter({ games, startLimiter }));
  if (onlineGames) {
    app.use('/online', createOnlineGameRouter({ onlineGames, startLimiter }));
  }

  app.use((req, res) => {
    res.vary(ACCEPT_HEADER);
    res.status(NOT_FOUND_STATUS);

    const prefersPage = req.accepts(NOT_FOUND_FORMATS) === HTML_FORMAT;
    if (prefersPage) {
      res.set(CONTENT_SECURITY_POLICY_HEADER, SAME_ORIGIN_ONLY_POLICY);
      res.set(REFERRER_POLICY_HEADER, ORIGIN_ONLY_ACROSS_SITES);
      res.type(HTML_FORMAT).send(NOT_FOUND_PAGE);
      return;
    }

    res.json({
      code: ERROR_CODES.ROUTE_NOT_FOUND,
      message: ROUTE_NOT_FOUND_MESSAGE,
    });
  });

  // Express tells an error handler from the others by its four parameters.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    // A response already sent cannot change, so it is cut short. The default handler of Express
    // would do the same, but it also writes the error to the console, with the request.
    if (res.headersSent) {
      reportError(error);
      res.destroy();
      return;
    }

    if (isExposedClientError(error)) {
      res.status(error.status).json({ code: getClientErrorCode(error), message: error.message });
      return;
    }

    reportError(error);
    res.status(SERVER_ERROR_STATUS).json({ message: SERVER_ERROR_MESSAGE });
  });

  return app;
};

module.exports = createApp;
