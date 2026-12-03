// Dependencies
const express = require('express');
const { ERROR_CODES } = require('../app/constants');
const { hasNonJsonBody, isStartAllowed, isParamDecodingError } = require('./utils');
const {
  NO_CONTENT_STATUS,
  NOT_FOUND_STATUS,
  METHOD_NOT_ALLOWED_STATUS,
  UNSUPPORTED_MEDIA_TYPE_STATUS,
  TOO_MANY_REQUESTS_STATUS,
  TOO_MANY_STARTS_MESSAGE,
  METHOD_NOT_ALLOWED_MESSAGE,
  UNSUPPORTED_MEDIA_TYPE_MESSAGE,
  JSON_MEDIA_TYPE,
} = require('./constants/http');
const { CLIENT_IP_HEADER, ALLOW_HEADER } = require('./constants/headers');

/**
 * Parses the JSON body of a request. A body of the API is a few bytes, so the parser reads plain
 * bodies only: a compressed one (a `Content-Encoding` other than `identity`) gets 415 and is
 * never inflated. It takes any JSON value, not only objects and arrays, so that each route
 * answers its own code to valid JSON that is not an object, such as `null` or `"red"`.
 */
const parseJsonBody = express.json({ inflate: false, strict: false, type: JSON_MEDIA_TYPE });

/**
 * Answers 415 to a request whose body comes with a type other than JSON, which `parseJsonBody`
 * would skip: the client then learns to fix its `Content-Type` rather than its body.
 * @type {express.RequestHandler}
 */
const refuseNonJsonBody = (req, res, next) => {
  if (!hasNonJsonBody(req)) {
    next();
    return;
  }

  res.status(UNSUPPORTED_MEDIA_TYPE_STATUS).json({
    code: ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
    message: UNSUPPORTED_MEDIA_TYPE_MESSAGE,
  });
};

/** The method that asks a path which methods it serves. */
const OPTIONS_METHOD = 'OPTIONS';

/** Methods of the paths that start a game, join one or play a move. */
const WRITE_METHODS = ['POST'];

/** Methods of the paths that read a game: Express answers `HEAD` with the `GET` handler. */
const READ_METHODS = ['GET', 'HEAD'];

/**
 * Builds the handler that ends a path with the methods its other handlers do not serve. Both of
 * its answers list in `Allow` the methods of the path, `OPTIONS` included: `OPTIONS` gets 204,
 * any other method 405 with the JSON error. It replaces the automatic `OPTIONS` answer of
 * Express, which `.all()` turns off.
 * @param {string[]} methods - The methods that the other handlers of the path serve.
 * @returns {express.RequestHandler} The handler, to pass to `router.route(...).all()`.
 */
const answerOtherMethods = (methods) => {
  const allowedMethods = [...methods, OPTIONS_METHOD].join(', ');

  return (req, res) => {
    res.set(ALLOW_HEADER, allowedMethods);
    const isOptionsRequest = req.method === OPTIONS_METHOD;
    if (isOptionsRequest) {
      res.status(NO_CONTENT_STATUS).end();
      return;
    }

    res.status(METHOD_NOT_ALLOWED_STATUS).json({
      code: ERROR_CODES.METHOD_NOT_ALLOWED,
      message: METHOD_NOT_ALLOWED_MESSAGE,
    });
  };
};

/**
 * Builds the handler that answers 429 to a visitor over the start limit, before a route starts
 * or joins a game. See `isStartAllowed()`.
 * @param {object} [startLimiter] - The Rate Limiting binding. Without it, nothing is limited.
 * @returns {express.RequestHandler} The handler, to put before the one of the route.
 */
const limitStarts = (startLimiter) => async (req, res, next) => {
  const isAllowed = await isStartAllowed({
    limiter: startLimiter,
    clientIp: req.get(CLIENT_IP_HEADER),
  });
  if (isAllowed) {
    next();
    return;
  }

  res.status(TOO_MANY_REQUESTS_STATUS).json({
    code: ERROR_CODES.TOO_MANY_STARTS,
    message: TOO_MANY_STARTS_MESSAGE,
  });
};

/**
 * Builds the error handler of a router whose path parameter names a game: a parameter whose
 * percent-encoding cannot be decoded names no game, so it gets 404, as an unknown one, rather
 * than a 500.
 * @param {string} message - The message of the 404, such as `GAME_NOT_FOUND_MESSAGE`.
 * @returns {express.ErrorRequestHandler} The handler, to put after the routes.
 */
const answerUndecodableParam = (message) => (error, req, res, next) => {
  if (!isParamDecodingError(error)) {
    next(error);
    return;
  }

  res.status(NOT_FOUND_STATUS).json({ code: ERROR_CODES.GAME_NOT_FOUND, message });
};

module.exports = {
  parseJsonBody,
  refuseNonJsonBody,
  WRITE_METHODS,
  READ_METHODS,
  answerOtherMethods,
  limitStarts,
  answerUndecodableParam,
};
