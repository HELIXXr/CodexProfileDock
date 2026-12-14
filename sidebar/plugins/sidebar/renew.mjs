import fs from "node:fs";
import path from "node:path";
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {pathToFileURL} from "node:url";
import {appServerArgs} from "./usage.mjs";

function readManagedAuth(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.size > 1024 * 1024) throw Error("renew_unconfirmed");
  const bytes = fs.readFileSync(file);
  const record = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, ""));
  const tokens = record.tokens;
  if (record.auth_mode !== "chatgpt" ||
      ![tokens?.access_token, tokens?.refresh_token, tokens?.id_token, tokens?.account_id]
        .every(value => typeof value === "string" && value.length > 0)) {
    throw Error("renew_unconfirmed");
  }
  return {bytes, tokens};
}

export async function renewManagedLogin(command, codexHome, args = appServerArgs) {
  const auth = path.join(codexHome, "auth.json");
  const before = readManagedAuth(auth).tokens;
  const env = {...process.env, CODEX_HOME: codexHome, RUST_LOG: "off", RUST_BACKTRACE: "0"};
  for (const key of Object.keys(env)) {
    if (/^(?:CODEX_(?!HOME$)|OPENAI_|CHATGPT_|NODE_OPTIONS$|NODE_PATH$|DYLD_)/i.test(key)) delete env[key];
  }
  const child = spawn(command, args, {env, cwd: codexHome, windowsHide: true, stdio: ["pipe", "pipe", "ignore"]});
  child.on("error", () => {});
  child.stdin.on("error", () => {});
  const closed = new Promise(resolve => child.once("close", resolve));
  const timer = setTimeout(() => child.kill(), 60000);
  const send = (method, params, id) => child.stdin.write(JSON.stringify({jsonrpc: "2.0", method, params, id}) + "\n");
  let failure = "renew_unconfirmed";
  try {
    send("initialize", {clientInfo: {name: "profile_dock", title: "Profile Dock", version: "0.10.5"}}, 1);
    for await (const line of createInterface({input: child.stdout, crlfDelay: Infinity})) {
      let reply;
      try { reply = JSON.parse(line); } catch { continue; }
      if (reply?.method || ![1, 2].includes(reply?.id)) continue;
      if (reply.error) {
        if (reply.id === 2 && /refresh.token.{0,50}(?:revoked|expired|invalidated|reused|already used)/i.test(reply.error.message ?? "")) {
          failure = "renew_relogin";
        }
        break;
      }
      if (reply.id === 2) break;
      send("initialized", {});
      send("account/read", {refreshToken: true}, 2);
    }
  } finally {
    clearTimeout(timer);
    child.stdin.end();
    child.kill();
    await closed;
  }
  // A lost RPC reply can follow a successful rotation. Trust the credential
  // that Codex actually persisted, and never restore the previous token.
  const after = readManagedAuth(auth);
  if (before.account_id !== after.tokens.account_id ||
      (before.access_token === after.tokens.access_token && before.refresh_token === after.tokens.refresh_token)) {
    throw Error(failure);
  }
  return after.bytes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, codexHome] = process.argv.slice(2);
  try {
    if (!command || !codexHome || !path.isAbsolute(command) || !path.isAbsolute(codexHome)) throw Error();
    await renewManagedLogin(command, codexHome);
  } catch (error) {
    // Exit codes are the only output the Windows worker consumes.
    process.exitCode = error.message === "renew_relogin" ? 11 : 12;
  }
}
