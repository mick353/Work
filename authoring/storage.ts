import type { AuthoringDraft } from "./draft";

const DATABASE = "product-practice-course-workshop";
const STORE = "drafts";
const CURRENT = "current";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }
    const request = window.indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onerror = () => reject(request.error ?? new Error("Browser storage could not be opened."));
    request.onsuccess = () => resolve(request.result);
  });
}

export async function readBrowserDraft(): Promise<unknown | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, "readonly");
      const request = transaction.objectStore(STORE).get(CURRENT);
      request.onsuccess = () => resolve(request.result as unknown | undefined);
      request.onerror = () => reject(request.error ?? new Error("Browser draft could not be read."));
    });
  } finally {
    database.close();
  }
}

export class DraftConflict extends Error {}

export function savedRevision(value: unknown): string {
  if (!value) return "empty";
  const record = value as AuthoringDraft;
  return record.saveToken ?? ("legacy:" + record.savedAt);
}

// Read and compare in the same read/write transaction. A second tab cannot
// slip a write between checking the previous revision and replacing it.
export async function writeBrowserDraft(draft: AuthoringDraft, expected: string): Promise<void> {
  await changeShelf(expected,(store,list,previous)=>{
    const latest=describe(draft,"course","");
    const existing=list.find(x=>x.key===latest.key);
    const prior=previous?.lineage?.draftId && previous.package?.manifest && previous.lineage.draftId!==latest.id
      ? describe(previous,"course","") : undefined;
    // A pre-library v2 course still gets saved on its first switch.
    if(prior && !list.some(x=>x.key===prior.key)) {
      store.put(previous,prior.key);
      list.push(prior);
    }
    const autos=list.filter(x=>x.id===latest.id && x.kind==="automatic").sort((a,b)=>b.at.localeCompare(a.at));
    const old=existing && store.get(latest.key);
    if(old) old.onsuccess=()=>{
      const before:AuthoringDraft=old.result;
      if(!before?.lineage) return;
      const changed=before.lineage.draftId!==previous?.lineage?.draftId ||
        before.lineage.revision!==draft.lineage.revision ||
        before.package.content.modules.map(m=>m.id).join(",")!==draft.package.content.modules.map(m=>m.id).join(",") ||
        before.package.content.slides.length!==draft.package.content.slides.length ||
        before.release.releaseApproved!==draft.release.releaseApproved;
      if(!changed && autos.length && Date.parse(before.savedAt)-Date.parse(autos[0].at)<300000) return;
      const backup=describe(before,"automatic",changed?"Before a change":"Earlier edit");
      store.put(before,backup.key);
      const expired=new Set(autos.slice(4).map(x=>x.key));
      expired.forEach(k=>store.delete(k));
      store.put([backup,...next.filter(x=>!expired.has(x.key))],LIST);
    };
    store.put(draft, CURRENT);
    store.put(draft, latest.key);
    const next=[latest,...list.filter(x=>x.key!==latest.key)];
    return next;
  });
}

export async function clearBrowserDraft(): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).delete(CURRENT);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Browser draft could not be cleared."));
    });
  } finally {
    database.close();
  }
}

// Use the existing store so old recovery records and open tabs remain readable.
// The catalogue holds labels only. Opening the list never loads every deck.
const LIST = "library:v1";
export type ShelfItem = {
  key:string; id:string; name:string; version:string; revision:number; at:string;
  kind:"course"|"automatic"|"checkpoint"; note:string; review?:string; reviewLog?:ReviewLog;
};
function describe(d:AuthoringDraft, kind:ShelfItem["kind"], note:string): ShelfItem {
  const id = d.lineage.draftId;
  return {key:kind==="course" ? "course:"+id : "restore:"+crypto.randomUUID(), id, kind,
    name:d.package.manifest.title || "Untitled training course", version:d.package.manifest.version,
    revision:d.lineage.revision, at:d.savedAt, note, review:d.lineage.reviewBy};
}
async function get<T>(key:string):Promise<T|undefined> {
  const db=await openDatabase();
  try {
    return await new Promise<T|undefined>((resolve,reject)=>{
      const r=db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess=()=>resolve(r.result);
      r.onerror=()=>reject(r.error);
    });
  } finally {db.close();}
}
export async function listShelf() {
  return (await get<ShelfItem[]>(LIST) ?? []).sort((a,b)=>b.at.localeCompare(a.at));
}
export async function openShelf(item:ShelfItem) {
  const record=await get<AuthoringDraft>(item.key);
  if(!record || record.savedAt!==item.at) throw Error("This copy has changed. Reopen My courses.");
  return record;
}
export async function changeShelf(expected:string, update:(store:IDBObjectStore,list:ShelfItem[],current:AuthoringDraft)=>ShelfItem[]) {
  const db=await openDatabase();
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE,"readwrite");
      const store=tx.objectStore(STORE);
      const current=store.get(CURRENT);
      const index=store.get(LIST);
      index.onsuccess=()=>{
        try {
          if(savedRevision(current.result)!==expected) throw new DraftConflict("A newer draft was saved. Download your edits and reload.");
          store.put(update(store,index.result ?? [],current.result),LIST);
        } catch(e) {reject(e);tx.abort();}
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error ?? Error("Save interrupted. Download your draft before leaving."));
    });
  } finally {db.close();}
}
export function checkpoint(expected:string,note:string){
  return changeShelf(expected,(store,list,current)=>{
    if(!current?.lineage) throw Error("Save your course first.");
    const item=describe(current,"checkpoint",note);
    store.put(current,item.key);
    return [item,...list];
  });
}
export type ReviewLog={
  digest:string; reviewer:string;
  items:{section:string;title:string;text:string;resolved:boolean;response:string}[];
};
export function saveReview(expected:string,reviewLog:ReviewLog,previous?:ShelfItem){
  return changeShelf(expected,(store,list,current)=>{
    if(!current?.lineage)throw Error("Save this course before adding feedback.");
    if(previous){
      const row=list.find(r=>r.key===previous.key && r.id===current.lineage.draftId);
      if(!row || JSON.stringify(row.reviewLog)!==JSON.stringify(previous.reviewLog))
        throw Error("This review changed. Reopen Course tools before saving.");
      return list.map(r=>r===row?{...row,reviewLog}:r);
    }
    if(list.some(r=>r.id===current.lineage.draftId && r.reviewLog?.digest===reviewLog.digest &&
        r.reviewLog.reviewer===reviewLog.reviewer &&
        JSON.stringify(r.reviewLog.items.map(i=>[i.section,i.text]))===JSON.stringify(reviewLog.items.map(i=>[i.section,i.text]))))
      throw Error("These comments are already on your review list.");
    const row=describe(current,"checkpoint","Review · "+reviewLog.reviewer);
    store.put(current,row.key);
    return [{...row,reviewLog},...list];
  });
}
export function forget(expected:string,item:ShelfItem) {
  return changeShelf(expected,(store,list,current)=>{
    if(!list.some(r=>r.key===item.key && r.at===item.at) || (item.kind==="course" && item.id===current.lineage.draftId))
      throw Error("This copy changed. Reopen My courses.");
    store.delete(item.key);
    return list.filter(row=>row.key!==item.key);
  });
}
