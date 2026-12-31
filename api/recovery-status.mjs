// Read-only recovery status. A matching opaque reference is not proof of
// ownership and status is never an authorization, mutation or login token.
const BASE="https://msr4096.com/api96/custodian/recovery/status";
const ID=/^[A-Za-z0-9_-]{16,64}$/;
const statuses=["pending","vetoed","finalized"];
const stages=["awaiting-required-receipts","required-receipts-confirmed"];
const integer=(n,limit)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
export async function readRecoveryStatus(reference,{fetchImpl=(...a)=>fetch(...a)}={}){
  if(typeof reference!=="string"||!ID.test(reference))throw Error("Invalid recovery reference");
  const url=new URL(BASE);url.searchParams.set("id",reference);
  const response=await fetchImpl(url.href,{method:"GET",redirect:"error",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{accept:"application/json"},signal:AbortSignal.timeout(10000)});
  if(!response?.ok||response.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")throw Error("Recovery status unavailable");
  const reader=response.body?.getReader();if(!reader)throw Error("Recovery status unavailable");
  let bytes=0;const chunks=[];
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384){void reader.cancel().catch(()=>{});throw Error("Recovery status unavailable");}chunks.push(value);}
  }finally{reader.releaseLock();}
  const data=new Uint8Array(bytes);let offset=0;for(const b of chunks){data.set(b,offset);offset+=b.byteLength;}
  let r;try{r=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));}catch{throw Error("Recovery status unavailable");}
  if(!r||typeof r!=="object"||Array.isArray(r)||r.ok!==true||r.id!==reference||!statuses.includes(r.status)||
    r.threshold!==2||!integer(r.approvals,3)||!integer(r.noticesQueued,12)||!integer(r.noticesDelivered,12)||
    !stages.includes(r.noticeDelivery)||typeof r.waitingComplete!=="boolean"||r.vetoed!==(r.status==="vetoed")||
    r.soloRecovery!==false||r.productionReady!==false)throw Error("Recovery status mismatch");
  const date=r.eligibleAt;
  if(r.noticeDelivery==="awaiting-required-receipts"?(date!==null||r.waitingComplete):
    (typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(Date.parse(date)).toISOString()!==date))throw Error("Recovery status mismatch");
  return Object.freeze({status:r.status,approvals:r.approvals,threshold:2,noticesQueued:r.noticesQueued,
    noticesDelivered:r.noticesDelivered,noticeDelivery:r.noticeDelivery,eligibleAt:date,waitingComplete:r.waitingComplete,
    vetoed:r.vetoed,granted:false,productionReady:false});
}
