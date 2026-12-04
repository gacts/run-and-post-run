import { randomBytes } from 'node:crypto'
import { constants as fsConstants, promises as fsp } from 'node:fs'
import { join as pathJoin } from 'node:path'
import { tmpdir } from 'node:os'

// Owner read/write/execute permissions (0o700) so generated scripts can be executed directly.
const fileMode = fsConstants.S_IRUSR | fsConstants.S_IWUSR | fsConstants.S_IXUSR
// Create exclusively (O_CREAT | O_EXCL) to guarantee no existing file is overwritten.
const fileFlags = fsConstants.O_CREAT | fsConstants.O_RDWR | fsConstants.O_EXCL

/**
 * Create a uniquely named temporary file with the given suffix.
 *
 * Retries on `EEXIST` filename collisions up to 10,000 times before failing.
 *
 * @param suffix - File extension or suffix to append (e.g. `.sh`, `.ps1`)
 * @param tmpDir - Directory in which to create the file (defaults to `os.tmpdir()`)
 * @throws {Error} if the file could not be created
 */
export default async function createTmpFile(suffix: string, tmpDir: string = '') {
  if (tmpDir === '') {
    tmpDir = tmpdir()
  }

  const prefix = pathJoin(tmpDir, 'tmpfile-')

  for (let i = 0; i < 10000; i++) {
    const name = prefix + randomBytes(6).toString('hex') + suffix

    try {
      return {
        handl: await fsp.open(name, fileFlags, fileMode),
        name: name,
        delete: async () => fsp.rm(name),
      }
    } catch (err: unknown) {
      // retry with a new random name if this path already exists.
      if (isErrnoException(err) && err.code === 'EEXIST') {
        continue
      }

      const code = isErrnoException(err) ? err.code : 'UNKNOWN'

      throw new Error(`Failed to create temporary file, code: ${code}`, {
        cause: err,
      })
    }
  }

  throw new Error('Failed to create temporary file, too many attempts')
}

function isErrnoException(err: unknown): err is NodeJS.ErrnoException {
  return typeof err === 'object' && err !== null && 'code' in err
}
