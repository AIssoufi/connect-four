const { SERVER_ERROR_STATUS, SERVER_ERROR_MESSAGE } = require('../routes/constants/http');
const {
  CONTENT_TYPE_OPTIONS_HEADER, NO_SNIFF,
  STRICT_TRANSPORT_SECURITY_HEADER, HTTPS_ONLY_FOR_A_YEAR,
  PERMISSIONS_POLICY_HEADER, NO_UNUSED_FEATURES,
  CROSS_ORIGIN_OPENER_POLICY_HEADER, SAME_ORIGIN_OPENER,
} = require('../routes/constants/headers');

/** The headers of the 500, the same as those of every answer of the Express app. */
const SERVER_ERROR_HEADERS = Object.freeze({
  [CONTENT_TYPE_OPTIONS_HEADER]: NO_SNIFF,
  [STRICT_TRANSPORT_SECURITY_HEADER]: HTTPS_ONLY_FOR_A_YEAR,
  [PERMISSIONS_POLICY_HEADER]: NO_UNUSED_FEATURES,
  [CROSS_ORIGIN_OPENER_POLICY_HEADER]: SAME_ORIGIN_OPENER,
});

/**
 * Answers a request, and answers 500 when that fails outside the Express app, such as for the
 * page of an online game or its live socket. An error that left the Worker would be logged by the
 * host with the address of the request, which holds the code of the game.
 * @param {object} params
 * @param {() => Response | Promise<Response>} params.answer - Answers the request.
 * @param {(error: unknown) => void} params.reportError - Sends an error to the logs. See
 *   `createErrorReporter()`.
 * @returns {Promise<Response>} The answer, or a 500 in JSON without the details of the error.
 */
const answerRequest = async ({ answer, reportError }) => {
  try {
    return await answer();
  } catch (error) {
    reportError(error);

    return Response.json(
      { message: SERVER_ERROR_MESSAGE },
      { status: SERVER_ERROR_STATUS, headers: SERVER_ERROR_HEADERS },
    );
  }
};

module.exports = answerRequest;
