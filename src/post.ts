import { post } from './common'
import { setFailed } from '@actions/core'

// Post entrypoint: execute the `post` commands after the workflow job ends.
post().catch(setFailed)
