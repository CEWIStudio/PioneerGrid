import {createHash} from 'node:crypto'
import {copyFileSync,createWriteStream,existsSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {layers,tiles} from './tiles.mjs'

const source=process.argv[2]
const run=(script,...args)=>execFileSync(process.execPath,[fileURLToPath(new URL(script,import.meta.url)),...args],{stdio:'inherit'})
const checksum='69a150d77f6da95f9e244c22f803dfd83e269ff9c3b163e54deb87d5bbfa6275'
async function terrain(){
  const url='https://tiles.ficsit-atlas.com/v2/downloads/map_16cm.pmtiles?v=69a150d77f'
  const response=await fetch(url,{signal:AbortSignal.timeout(900000)})
  if(!response.ok)throw Error('FICSIT Atlas HTTP '+response.status)
  const hash=createHash('sha256')
  const dir=mkdtempSync(join(tmpdir(),'pg-atlas-'))
  const archive=join(dir,'map_16cm.pmtiles')
  try{
    await pipeline(response.body,async function* (chunks){
      for await(const chunk of chunks){hash.update(chunk);yield chunk}
    },createWriteStream(archive,{flags:'wx'}))
    if(hash.digest('hex')!==checksum)throw Error('Unexpected Atlas archive checksum')
    run('terrain.mjs',archive)
  }finally{rmSync(archive,{force:true});rmSync(dir,{recursive:true})}
}

for(const layer of layers){
  let local=0,missing=0
  for(const path of tiles(layer)){
    const file=join('public/maps',path)
    if(!existsSync(join(source,path))){missing++;continue}
    mkdirSync(dirname(file),{recursive:true})
    copyFileSync(join(source,path),file)
    local++
  }
  console.log(layer.name,{local,missing})
  if(!missing)continue
  if(layer.name==='realisticLayer')await terrain()
  else run('relief.mjs')
}
