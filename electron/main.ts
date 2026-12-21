import {app,BrowserWindow,WebContentsView,session,ipcMain,dialog,shell} from 'electron';
import path from 'node:path';import fs from 'node:fs';import {randomUUID} from 'node:crypto';
import {PROVIDERS,providerById,validateCustomUrl,validateNavigationUrl} from '../shared/providers';
import {partitionFor,type Account,type Snapshot,type ViewState} from '../shared/types';
import {WarmPool} from '../shared/lru';import {AccountStore} from './store';import {isUuid,cleanAlias,cleanRect} from './validation';

let win:BrowserWindow;let store:AccountStore;let notice:string|undefined;
const views=new Map<string,WebContentsView>();const states=new Map<string,ViewState>();
const pool=new WarmPool(5);let bounds={x:320,y:56,width:900,height:700};
const sorted=()=>[...store.data.accounts].sort((a,b)=>a.sortOrder-b.sortOrder);
function snapshot():Snapshot{return{providers:PROVIDERS,accounts:sorted(),settings:store.data.settings,activeAccountId:store.data.activeAccountId,views:Object.fromEntries(states),notice}}
function emit(){win?.webContents.send('chayakada-bench:state',snapshot())}
function account(id:unknown):Account{if(!isUuid(id))throw new Error('Invalid account id');const a=store.data.accounts.find(x=>x.id===id);if(!a)throw new Error('Account not found');return a}
function layout(){for(const[id,view]of views){const active=id===store.data.activeAccountId;view.setVisible(active);if(active)view.setBounds(bounds);}}
function updateState(a:Account,view:WebContentsView,patch:Partial<ViewState>={}){const wc=view.webContents;states.set(a.id,{accountId:a.id,url:wc.getURL()||a.entryUrl,title:wc.getTitle()||a.alias,loading:wc.isLoading(),canGoBack:wc.navigationHistory.canGoBack(),canGoForward:wc.navigationHistory.canGoForward(),warm:true,...patch});emit()}
function closeView(id:string){const view=views.get(id);if(view){win.contentView.removeChildView(view);view.webContents.close();views.delete(id);}pool.remove(id);const s=states.get(id);if(s)states.set(id,{...s,warm:false,loading:false});}
function evict(ids:string[]){for(const id of ids)if(id!==store.data.activeAccountId)closeView(id)}
function ensureView(a:Account){let view=views.get(a.id);if(view){evict(pool.touch(a.id));return view}
 const ses=session.fromPartition(partitionFor(a.id));
 ses.setPermissionRequestHandler((_wc,_perm,cb)=>cb(false));ses.setPermissionCheckHandler(()=>false);
 ses.on('will-download',async(_e,item)=>{const result=await dialog.showSaveDialog(win,{defaultPath:item.getFilename()});if(result.canceled||!result.filePath){item.cancel();return}item.setSavePath(result.filePath);item.once('done',(_ev,state)=>{notice=state==='completed'?`Download saved: ${item.getFilename()}`:`Download ${state}: ${item.getFilename()}`;emit()});});
 view=new WebContentsView({webPreferences:{session:ses,contextIsolation:true,nodeIntegration:false,sandbox:true}});
 views.set(a.id,view);win.contentView.addChildView(view);evict(pool.touch(a.id));
 const wc=view.webContents;
 const guard=(e:Electron.Event,url:string)=>{if(!validateNavigationUrl(url,a.allowedHosts)){e.preventDefault();notice=`Blocked navigation outside ${a.alias} allowed hosts.`;updateState(a,view!,{error:notice});}};
 wc.on('will-navigate',guard);wc.on('will-redirect',guard);
 wc.setWindowOpenHandler(({url})=>{if(validateNavigationUrl(url,a.allowedHosts)){void wc.loadURL(url);}else if(/^https:\/\//i.test(url)){void dialog.showMessageBox(win,{type:'question',buttons:['Open in system browser','Cancel'],defaultId:1,message:'Open external link?',detail:new URL(url).hostname}).then(r=>{if(r.response===0)void shell.openExternal(url)});}return{action:'deny'}});
 wc.on('did-start-loading',()=>updateState(a,view!));wc.on('did-stop-loading',()=>updateState(a,view!));
 wc.on('did-navigate',()=>updateState(a,view!));wc.on('did-navigate-in-page',()=>updateState(a,view!));
 wc.on('page-title-updated',()=>updateState(a,view!));
 wc.on('did-fail-load',(_e,code,desc,url,isMain)=>{if(isMain&&code!==-3)updateState(a,view!,{loading:false,error:`Load failed (${code}): ${desc}`});});
 wc.on('certificate-error',(e)=>{e.preventDefault();updateState(a,view!,{error:'Certificate error — navigation blocked.'});});
 void wc.loadURL(a.entryUrl);updateState(a,view);return view}
async function clearPartition(a:Account){closeView(a.id);const ses=session.fromPartition(partitionFor(a.id));await ses.clearStorageData();await ses.clearCache();await ses.cookies.flushStore().catch(()=>undefined);states.delete(a.id)}
function registerIpc(){
 ipcMain.handle('chayakada-bench:get-state',()=>snapshot());
 ipcMain.handle('chayakada-bench:set-bounds',(_e,rect)=>{bounds=cleanRect(rect);layout()});
 ipcMain.handle('chayakada-bench:create-account',(_e,input)=>{if(!input||typeof input!=='object')throw new Error('Invalid account');const provider=providerById(String(input.providerId));if(!provider)throw new Error('Unknown provider');let entryUrl=provider.entryUrl,allowedHosts=[...provider.allowedHosts];if(provider.id==='custom'){const v=validateCustomUrl(input.customUrl);entryUrl=v.url;allowedHosts=[v.host];}const count=store.data.accounts.filter(a=>a.providerId===provider.id).length;const now=new Date().toISOString();const a:Account={id:randomUUID(),providerId:provider.id,alias:cleanAlias(input.alias,`${provider.name} ${count+1}`),entryUrl,allowedHosts,createdAt:now,updatedAt:now,sortOrder:store.data.accounts.length};store.add(a);store.data.activeAccountId=a.id;store.save();ensureView(a);layout();emit();return snapshot()});
 ipcMain.handle('chayakada-bench:select-account',(_e,id)=>{const a=account(id);store.data.activeAccountId=a.id;store.update(a.id,{lastOpenedAt:new Date().toISOString()});ensureView(a);layout();emit();return snapshot()});
 ipcMain.handle('chayakada-bench:rename-account',(_e,id,alias)=>{const a=account(id);store.update(a.id,{alias:cleanAlias(alias,a.alias)});emit();return snapshot()});
 ipcMain.handle('chayakada-bench:move-account',(_e,id,dir)=>{const a=account(id);const list=sorted();const i=list.findIndex(x=>x.id===a.id);const j=i+(dir===-1?-1:1);if(j>=0&&j<list.length){[list[i],list[j]]=[list[j],list[i]];list.forEach((x,n)=>x.sortOrder=n);store.save();}emit();return snapshot()});
 ipcMain.handle('chayakada-bench:clear-account',async(_e,id)=>{const a=account(id);await clearPartition(a);notice=`Cleared local site data for ${a.alias}.`;emit();return snapshot()});
 ipcMain.handle('chayakada-bench:delete-account',async(_e,id)=>{const a=account(id);await clearPartition(a);store.remove(a.id);notice=`Deleted ${a.alias}.`;layout();emit();return snapshot()});
 ipcMain.handle('chayakada-bench:navigate',(_e,id,action)=>{const a=account(id);const view=ensureView(a);const wc=view.webContents;if(action==='back'&&wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();else if(action==='forward'&&wc.navigationHistory.canGoForward())wc.navigationHistory.goForward();else if(action==='reload')wc.reload();else if(action==='home')void wc.loadURL(a.entryUrl);else throw new Error('Invalid navigation action');return snapshot()});
 ipcMain.handle('chayakada-bench:update-settings',(_e,input)=>{if(!input||typeof input!=='object')throw new Error('Invalid settings');store.data.settings={warmPoolSize:Math.max(1,Math.min(5,Number(input.warmPoolSize)||5)),restoreLastAccount:input.restoreLastAccount!==false};store.save();evict(pool.setCapacity(store.data.settings.warmPoolSize));emit();return snapshot()});
 ipcMain.handle('chayakada-bench:export-accounts',async()=>{const r=await dialog.showSaveDialog(win,{defaultPath:'chayakada-bench-accounts.json',filters:[{name:'JSON',extensions:['json']}]});if(r.canceled||!r.filePath)return snapshot();fs.writeFileSync(r.filePath,JSON.stringify({format:'chayakada-bench-accounts-v1',accounts:sorted()},null,2));notice='Account metadata exported. Cookies and passwords were not included.';emit();return snapshot()});
 ipcMain.handle('chayakada-bench:import-accounts',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});if(r.canceled)return snapshot();const raw=JSON.parse(fs.readFileSync(r.filePaths[0],'utf8'));const imported=store.importAccounts(raw.accounts??raw);notice=`Imported ${imported.length} account(s). Log in manually in each isolated profile.`;emit();return snapshot()});
}
function createWindow(){win=new BrowserWindow({width:1280,height:820,minWidth:900,minHeight:600,title:'Chayakada Bench',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.on('resize',layout);
 const dev=process.env.VITE_DEV_SERVER_URL;if(dev)void win.loadURL(dev);else void win.loadFile(path.join(__dirname,'../../dist/index.html'));
 win.webContents.once('did-finish-load',()=>{if(store.data.settings.restoreLastAccount&&store.data.activeAccountId){const a=store.data.accounts.find(x=>x.id===store.data.activeAccountId);if(a)ensureView(a);}layout();emit()});}
app.setName('Chayakada Bench');
app.whenReady().then(()=>{store=new AccountStore(path.join(app.getPath('userData'),'chayakada-bench-store.json'));pool.setCapacity(store.data.settings.warmPoolSize);registerIpc();createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
