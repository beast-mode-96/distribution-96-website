import test from "node:test";
import assert from "node:assert/strict";
import {readRecoveryStatus} from "./recovery-status.mjs";
const id="0123456789abcdef0123456789abcdef";
const valid={ok:true,id,status:"pending",approvals:2,threshold:2,noticesQueued:2,noticesDelivered:2,noticeDelivery:"awaiting-required-receipts",eligibleAt:null,waitingComplete:false,vetoed:false,soloRecovery:false,productionReady:false};
test("rejects impossible calendar dates in recovery-status eligibleAt", async () => {
  const invalid = { ...valid, noticeDelivery: "required-receipts-confirmed", eligibleAt: "2026-02-30T00:00:00.000Z" };
  await assert.rejects(readRecoveryStatus(id, { fetchImpl: () => response(invalid) }), /Recovery status mismatch/);
});
const response=(r,status=200)=>new Response(JSON.stringify(r),{status,headers:{"content-type":"application/json"}});
test("status binds exact opaque ID and cannot return a grant or arbitrary response fields",async()=>{
  const s=await readRecoveryStatus(id,{fetchImpl:async(url,o)=>{
    assert.equal(url,"https://msr4096.com/api96/custodian/recovery/status?id="+id);
    assert.equal(o.method,"GET");assert.equal(o.redirect,"error");assert.equal(o.credentials,"omit");assert.equal(o.cache,"no-store");
    return response({...valid,secret:"do not render",approval_token:"do not render"});
  }});
  assert.equal(s.status,"pending");assert.equal(s.granted,false);assert.equal(s.productionReady,false);assert.equal("approval_token" in s,false);
});
test("invalid ID never makes network request; inconsistent status, malformed, oversized and refusal all fail closed",async()=>{
  await assert.rejects(readRecoveryStatus("not valid",{fetchImpl:()=>assert.fail("unexpected fetch")}));
  for(const r of [{...valid,id:"other"},{...valid,threshold:1},{...valid,approvals:4},{...valid,soloRecovery:true},{...valid,waitingComplete:true},{...valid,productionReady:true},{...valid,status:"vetoed"},{...valid,noticeDelivery:"required-receipts-confirmed",eligibleAt:"bad"},{...valid,data:"a".repeat(17000)}]){
    await assert.rejects(readRecoveryStatus(id,{fetchImpl:async()=>response(r)}));
  }
  await assert.rejects(readRecoveryStatus(id,{fetchImpl:async()=>response({ok:false},503)}));
  await assert.rejects(readRecoveryStatus(id,{fetchImpl:async()=>new Response("<html>")}));
});
