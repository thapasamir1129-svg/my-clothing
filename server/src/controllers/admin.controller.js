import { listUsers, setUserStatus } from '../services/user.service.js'

export async function getUsers(req, res) {
  res.json(await listUsers(req.valid.query))
}

export async function putUserStatus(req, res) {
  const user = await setUserStatus(req.user._id, req.valid.params.id, req.valid.body.status)
  res.json({ data: user.toPublic() })
}
