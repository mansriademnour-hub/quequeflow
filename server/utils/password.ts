// Password hashing helpers (bcryptjs). Auto-imported by Nitro. Used by admin agent
// creation and auth login.
import bcrypt from 'bcryptjs'

export const hashPassword = (plain: string) => bcrypt.hashSync(plain, 10)
export const verifyPassword = (plain: string, hash: string) => {
  try {
    return bcrypt.compareSync(plain, hash)
  } catch {
    return false
  }
}
