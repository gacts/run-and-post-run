import { DefaultArtifactClient } from '@actions/artifact'
import { getInput } from '@actions/core'  // https://github.com/actions/toolkit/tree/main/packages/core
import * as process from 'node:process'

const artifact = new DefaultArtifactClient()

await artifact
  .uploadArtifact(
    getInput('name'),
    [getInput('file')],
    process.env.GITHUB_WORKSPACE || process.cwd(),
    {
      retentionDays: 1,
      skipArchive: true,
    },
  )
  .catch((err) => console.error(err))
