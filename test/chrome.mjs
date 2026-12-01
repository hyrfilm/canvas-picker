import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'

const executablePath = process.env.CHROME_BIN ?? process.env.PATH
  ?.split(delimiter).map(dir => join(dir, 'google-chrome')).find(path => existsSync(path))

export const chromeLaunchOptions = executablePath ? { executablePath } : { channel: 'chrome' }
