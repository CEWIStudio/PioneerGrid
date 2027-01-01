import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, cpSync, copyFileSync, mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'

if (!process.argv[2]) throw Error('Specify the Mods directory of the SML development project.')
const mods=resolve(process.argv[2])
const target=join(mods,'PioneerGridLiveLink')
const frm=join(mods,'GameFeatures','FicsitRemoteMonitoring')
if (!existsSync(join(mods,'SML','SML.uplugin'))) throw Error('SML is missing')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
if (!existsSync(frm))
 git('clone','--depth','1','--branch','1.5.6-539','https://github.com/porisius/FicsitRemoteMonitoring.git',frm)
if (git('-C',frm,'rev-parse','HEAD')!=='70aba33d3b0ceef727b54c12678a295b4221b9ad' ||
    git('-C',frm,'status','--porcelain','--untracked-files=no') ||
    readFileSync(join(frm,'FicsitRemoteMonitoring.uplugin'),'utf8').includes('PioneerGrid'))
 throw Error('Use the unmodified FRM tag 1.5.6-539 in the development project.')
if (existsSync(target)) throw Error('LiveLink already exists. Use an empty target directory.')
cpSync(new URL('./PioneerGridLiveLink/',import.meta.url),target,{recursive:true})
mkdirSync(join(target,'Resources'),{recursive:true})
copyFileSync(new URL('../../public/pioneergrid.png',import.meta.url),join(target,'Resources/Icon128.png'))
for (const name of ['BuildingTracker.h','Scene.h','PioneerGridLiveLink.h'])
 copyFileSync(new URL(name,import.meta.url),join(target,'Source/PioneerGridLiveLink/Private',name))
console.log('LiveLink ready to build in', target)
