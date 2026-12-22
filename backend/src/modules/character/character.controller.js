const { findByUser, saveForUser } = require('./character.model');
const { validateCharacter } = require('./character.validation');

exports.getMine = async (req, res) => {
  const configuration = await findByUser(req.user.id);
  if (!configuration) {
    return res.status(404).json({ code: 'CHARACTER_NOT_FOUND', message: 'No saved character yet.' });
  }
  return res.json({ configuration });
};

exports.putMine = async (req, res) => {
  const input = validateCharacter(req.body);
  const configuration = await saveForUser(req.user.id, input);
  return res.json({ configuration });
};
