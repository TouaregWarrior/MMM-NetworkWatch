const test = require("node:test");
const assert = require("node:assert/strict");
const {valid, probe, state} = require("./monitor");
const config = {slowThreshold:100, failureThreshold:3};

test("validate targets", () => {
  assert(valid({name:"Router",host:"router.local"}));
  assert(!valid({name:"Bad",host:"-x"}));
  assert(!valid({name:"Bad",type:"tcp",host:"localhost",port:0}));
  assert(!valid({name:"Bad",type:"http",url:"file:///tmp"}));
});
test("failures, duration, recovery and slow threshold", () => {
  let row;
  for (let i=0;i<3;i++) {
    row = state(row,{ok:false},config,100+i);
    assert.equal(row.status,i<2?"Retry":"Offline");
  }
  assert.equal(row.since,100);
  row = state(row,{ok:true,ms:100},config,200);
  assert.equal(row.status,"Slow");
  assert.equal(state(row,{ok:true,ms:1},config,300).status,"Online");
  assert.equal(state(row,{ok:false},config,300).failures,1);
});
test("HTTP, timeout, TCP and refused connection", async t => {
  const server = require("node:http").createServer((req,res) => {
    if (req.url !== "/hang") res.writeHead(Number(req.url.slice(1))).end();
  });
  const host = "127.0.0.1";
  await new Promise(resolve => server.listen(0,host,resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const tcp = {type:"tcp", host, port};
  assert((await probe(tcp,500)).ok);
  for (const code of [200,302,503,"hang"]) {
    const result = await probe({type:"http",url:"http://"+host+":"+port+"/"+code},300);
    assert.equal(result.ok,code<400);
  }
  await new Promise(resolve => server.close(resolve));
  assert(!(await probe(tcp,500)).ok);
});
test("ping parser and missing utility", async t => {
  const fs = require("node:fs");
  const dir = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(),"nw-"));
  const path = process.env.PATH;
  t.after(() => {process.env.PATH = path; fs.rmSync(dir,{recursive:true});});
  process.env.PATH = dir;
  const device = {host:"localhost"};
  assert.equal((await probe(device,500)).error,"Ping unavailable");
  fs.writeFileSync(dir+"/ping","#!/bin/sh\necho '64 bytes time=2.7 ms'\n",{mode:0o700});
  assert.equal((await probe(device,500)).ms,3);
});
test("helper reads server configuration and replays the last report", async t => {
  const Module = require("node:module");
  const load = Module._load;
  Module._load = function(name,...args) {
    return name === "node_helper" ? {create: x => x} : load.call(this,name,...args);
  };
  const helper = require("./node_helper");
  Module._load = load;
  t.after(() => {helper.stop(); delete global.config;});
  global.config = {modules:[{module:"clock"},{module:"MMM-NetworkWatch",
    config:{devices:[{name:"Test",type:"http",url:"http://127.0.0.1:1/"}]}}]};
  const reports = [];
  await new Promise(resolve => {
    helper.sendSocketNotification = (_,r) => {reports.push(r);resolve();};
    helper.start();
  });
  helper.socketNotificationReceived("NW_READY");
  assert.equal(reports.length,2);
  assert.equal(reports[0].index,1);
  assert.equal(reports[0].rows[0].status,"Retry");
});
