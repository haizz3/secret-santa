const { handleApiRequest } = require('../lib/handler');

module.exports = async (req, res) => {
  return handleApiRequest(req, res);
};
