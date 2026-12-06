/* global SwaggerUIBundle */

// Shows the API spec next to this page, with a "Try it out" button that calls this site. The
// examples and the answers stay plain: their colors come from the tokens of api-docs.css, rather
// than from a theme of the highlighter of Swagger UI.
window.addEventListener('DOMContentLoaded', () => {
  SwaggerUIBundle({
    url: 'openapi.yaml',
    dom_id: '#swagger-ui',
    syntaxHighlight: { activated: false },
  });
});
