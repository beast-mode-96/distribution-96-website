import {readRecoveryStatus} from "./api/recovery-status.mjs";
const form=document.querySelector("#recovery-status-form");
const input=document.querySelector("#recovery-reference");
const output=document.querySelector("#recovery-result");
const button=form.querySelector("button");
input.addEventListener("input",()=>{output.textContent="";});
form.addEventListener("submit",async event=>{
  event.preventDefault();
  const ref=input.value.trim();
  if(!/^[A-Za-z0-9_-]{16,64}$/.test(ref)){output.textContent="Enter a valid opaque recovery reference.";return;}
  input.disabled=true;button.disabled=true;output.textContent="Checking recovery status…";
  try{
    const status=await readRecoveryStatus(ref);
    const label={pending:"Pending",vetoed:"Vetoed — stopped",finalized:"Finalized"}[status.status];
    const receipt=status.noticeDelivery==="required-receipts-confirmed"?"Required notice receipts confirmed":"Waiting for required notice receipts";
    const date=status.eligibleAt?new Date(status.eligibleAt).toLocaleString():"Not available until required notices are confirmed";
    output.textContent=label+"\nApprovals recorded: "+status.approvals+" of 3 (2 required)\n"+receipt+"\nEarliest eligibility: "+date+"\nWaiting period: "+(status.waitingComplete?"Complete":"Not complete")+"\nThis is status only, not approval or account access.";
  }catch{output.textContent="Status could not be verified. No account change or approval was made. Try again later or contact support.";}
  finally{input.disabled=false;button.disabled=false;}
});
