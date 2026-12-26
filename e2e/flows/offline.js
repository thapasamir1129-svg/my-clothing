import { SITE } from '../helpers.js'

export default ({ api }) => ({
  'server off shows a clear message': async (p) => {
    await api.stop()
    await p.goto(`${SITE}/shop`)
    await p.getByRole('button', { name: 'Try again' }).waitFor()
  },
})
