// Import the previous storage namespace without replacing current settings.
try{
 for(const key of ['editor.v1','factories.v2','progress.v1','lastScene','autoFit']){
  if(localStorage.getItem('pioneergrid.'+key)!==null)continue
  const old=localStorage.getItem('modeler.'+key)
  if(old!==null)localStorage.setItem('pioneergrid.'+key,old)
 }
}catch{/* Browser storage can be disabled. Account-backed plans still work. */}
