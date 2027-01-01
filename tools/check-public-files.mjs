import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

// Keep private deployment names out of public diagnostics and source.
const privateNames = new Set([
  'c622696a605efe160e8cc0c9bfbf429ff0de550be04747df3f040e2d41c7761b'
])
const checked = new Set()
const localFile = /\bcompose\.[\w.-]+\.ya?ml\b/i
function check(text, source) {
  if (localFile.test(text)) throw Error('Host-specific Compose reference in ' + source)
  for (const token of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (checked.has(token)) continue
    if (privateNames.has(createHash('sha256').update(token).digest('hex')))
      throw Error('Private deployment name in ' + source)
    checked.add(token)
  }
}

const git = (...args) => execFileSync('git', args, {maxBuffer: 64 * 1024 * 1024})
const [head = 'HEAD', base] = process.argv.slice(2)
const tip = git('rev-parse', '--verify', '--end-of-options', head + '^{commit}').toString().trim()
const ancestors = new Set(git('rev-list', tip).toString().split('\n'))
const range = [tip]
// New branches and rewritten history may have no reachable event base.
const baseline = '58c108ad416b2f209dbb890fc668d76e5630c8a2'
if (ancestors.has(base)) range.push('^' + base)
else if (ancestors.has(baseline)) range.push('^' + baseline)

// Inspect the final snapshot and additions in intermediate commits, even if reverted.
check(git('log', '--format=%B', '--diff-merges=first-parent', '-p', '--no-ext-diff',
  '--no-textconv', '--unified=0', ...range).toString().split('\n')
  .filter(line => !line.startsWith('-')).join('\n'), 'commit history')
const paths = git('ls-tree', '-r', '-z', '--name-only', tip).toString().split('\0').filter(Boolean)
check(paths.join('\n'), 'tracked filenames')
check(git('grep', '-I', '-h', '--no-textconv', '-e', '.', tip, '--').toString(), 'tracked text')
console.log('Public file policy passed for', paths.length, 'files')
