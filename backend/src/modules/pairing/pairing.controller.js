const model = require('./pairing.model');
const service = require('./pairing.service');

exports.generate = async (req, res) => res.json({ pairingCode: await service.generateCode(req.user.id) });
exports.getCode = async (req, res) => res.json({ pairingCode: await model.getCode(req.user.id) });
exports.connect = async (req, res) => res.json(await service.connect(req.user.id, req.body?.code));
exports.getStatus = async (req, res) => res.json(await service.getStatus(req.user.id));
