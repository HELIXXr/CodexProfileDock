import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {renewManagedLogin} from "./renew.mjs";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dock-renew-"));
const auth = path.join(temp, "auth.json");
const fixture = path.join(temp, "app-server.mjs");
const initial = {auth_mode:"chatgpt",tokens:{account_id:"fixture",id_token:"identity",access_token:"old-access",refresh_token:"old-refresh"}};
fs.writeFileSync(fixture, "import fs from \"node:fs\";\nimport path from \"node:path\";\nimport {createInterface} from \"node:readline\";\nconst mode = process.argv[2];\nconst auth = path.join(process.env.CODEX_HOME, \"auth.json\");\nfor await (const line of createInterface({input:process.stdin})) {\n const {id,method,params} = JSON.parse(line);\n if (method === \"initialize\") console.log(JSON.stringify({id,result:{}}));\n if (method === \"account/read\" && params.refreshToken === true) {\n  if (mode === \"revoked\") {\n   console.log(JSON.stringify({id,error:{message:\"Your refresh token was revoked.\"}}));\n  } else {\n   if (mode !== \"unchanged\") {\n    const record = JSON.parse(fs.readFileSync(auth));\n    record.tokens.access_token = \"new-access\";\n    record.tokens.refresh_token = \"new-refresh\";\n    if (mode === \"wrong-account\") record.tokens.account_id = \"other\";\n    fs.writeFileSync(auth,JSON.stringify(record));\n   }\n   console.log(JSON.stringify({id,result:{account:{type:\"chatgpt\"}}}));\n  }\n }\n}");
async function run(mode) {
 fs.writeFileSync(auth, JSON.stringify(initial));
 return renewManagedLogin(process.execPath, temp, [fixture,mode]);
}
try {
 const renewed = JSON.parse(await run("success"));
 assert.equal(renewed.tokens.access_token, "new-access");
 assert.equal(renewed.tokens.refresh_token, "new-refresh");
 await assert.rejects(run("revoked"), {message:"renew_relogin"});
 assert.deepEqual(JSON.parse(fs.readFileSync(auth)), initial);
 await assert.rejects(run("unchanged"), {message:"renew_unconfirmed"});
 await assert.rejects(run("wrong-account"), {message:"renew_unconfirmed"});
 console.log("PASS managed renewal requires stored new credentials for the same account");
} finally {
 for (const file of [fixture,auth]) fs.rmSync(file,{force:true});
 fs.rmdirSync(temp);
}
