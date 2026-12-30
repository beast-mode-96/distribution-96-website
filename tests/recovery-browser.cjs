const assert=require("node:assert/strict");
const {createServer}=require("node:http");
const {readFile}=require("node:fs/promises");
const {resolve,extname,sep}=require("node:path");
const {chromium}=require("playwright");
const root=resolve(__dirname,"..");
const types={".html":"text/html",".css":"text/css",".mjs":"text/javascript"};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost"),p=resolve(root,"."+ (url.pathname==="/" ? "/index.html":url.pathname));
    if(!p.startsWith(root+sep)||!types[extname(p)]){res.writeHead(404).end();return;}
    res.writeHead(200,{"content-type":types[extname(p)]});res.end(await readFile(p));
  }catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const local=process.env.CHROMIUM_PATH;
  const browser=await chromium.launch({headless:true,...(local?{executablePath:local}:{}),args:["--no-sandbox"]});
  try{
    const id="0123456789abcdef0123456789abcdef";
    for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
      const page=await browser.newPage({viewport});
      let calls=0,refuse=false;
      await page.route("https://msr4096.com/api96/custodian/recovery/status?*",async route=>{
        calls++;const request=route.request();assert.equal(request.method(),"GET");
        assert.equal(new URL(request.url()).searchParams.get("id"),id);
        await route.fulfill({status:refuse?503:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(refuse?{ok:false}:{ok:true,id,status:"pending",approvals:2,threshold:2,noticesQueued:2,noticesDelivered:2,noticeDelivery:"awaiting-required-receipts",eligibleAt:null,waitingComplete:false,vetoed:false,soloRecovery:false,productionReady:false})});
      });
      await page.goto("http://127.0.0.1:"+server.address().port);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"no horizontal scroll");
      const input=page.locator("#recovery-reference"),button=page.getByRole("button",{name:"Check status"});
      await input.fill("short");await button.click();assert.equal(calls,0);
      await input.fill(id);await button.click();
      await page.waitForFunction(()=>document.querySelector("#recovery-result").textContent.includes("Approvals recorded: 2 of 3"));
      assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
      refuse=true;await button.click();
      await page.waitForFunction(()=>document.querySelector("#recovery-result").textContent.includes("No account change"));
      assert.equal(calls,2);
      await page.close();
    }
    console.log("PASS recovery status responsive desktop/mobile, exact read-only request, unavailable state, no storage");
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
