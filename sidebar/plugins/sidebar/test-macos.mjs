import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createMacVault, applyMacAccountAction } from "./macos.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "profile-dock-mac-test-"));
try {
  const secrets = new Map();
  const keychain = async (action, id, data) => {
    if (action === "put") secrets.set(id, Buffer.from(data));
    else if (action === "get") {
      if (!secrets.has(id)) throw Error("mac_keychain_unavailable");
      return secrets.get(id);
    } else if (action === "delete") secrets.delete(id);
  };
  const fixture = (id, suffix) => Buffer.from(JSON.stringify({
    auth_mode: "chatgpt",
    tokens: {
      id_token: "fixture." + Buffer.from(JSON.stringify({ iss: "fixture", sub: id })).toString("base64url") + ".fixture",
      account_id: id,
      access_token: "fixture-access-" + suffix,
      refresh_token: "fixture-refresh-" + suffix,
    },
  }));
  const vault = createMacVault(path.join(root, "profiles"), keychain);
  const auth = path.join(root, "auth.json");
  const first = fixture("one", "old");
  const updated = fixture("one", "new");
  const second = fixture("two", "current");
  let allowWrite = true;
  const active = () => fs.readFileSync(auth);
  const run = (action, name) => applyMacAccountAction({
    action, name, auth, vault,
    assertClosed: async () => { if (!allowWrite) throw Error("mac_codex_running"); },
  });

  fs.writeFileSync(auth, first);
  await run("Save", "Personal");
  assert.deepEqual(await vault.read("Personal"), first);
  assert.equal(fs.readFileSync(path.join(root, "profiles", "Personal.keychain"), "utf8").includes("fixture"), false);
  await vault.rename("Personal", "Archive");
  assert.deepEqual(await vault.read("Archive"), first);

  fs.writeFileSync(auth, second);
  await assert.rejects(run("Save", "archive"), {message:"mac_alias_taken"});
  await run("Save", "Work");
  const before=fs.readFileSync(path.join(root,"profiles","Archive.keychain"));
  const other=fs.readFileSync(path.join(root,"profiles","Work.keychain"));
  fs.writeFileSync(path.join(root,"profiles","Archive.keychain"),other);
  await assert.rejects(vault.read("Archive"),{message:"profile_changed"});
  fs.writeFileSync(path.join(root,"profiles","Archive.keychain"),before);
  fs.writeFileSync(auth, updated);
  allowWrite = false;
  await assert.rejects(run("Switch", "Work"), {message:"mac_codex_running"});
  assert.deepEqual(active(), updated);
  assert.deepEqual(await vault.read("Archive"), first);
  allowWrite = true;
  await run("Switch", "Work");
  assert.deepEqual(active(), second);
  assert.deepEqual(await vault.read("Archive"), updated);
  assert.deepEqual(vault.info(active()).current,["Work"]);
  assert.equal(vault.info(first).activeState,"saved");
  function withExpiry(bytes, exp) {
    const json = JSON.parse(bytes);
    json.tokens.access_token = "fixture." + Buffer.from(JSON.stringify({exp})).toString("base64url") + ".fixture";
    return Buffer.from(JSON.stringify(json));
  }
  await vault.write("Work", withExpiry(second, 1700000000));
  assert.equal(vault.info(first).tokenExpiries.Work, 1700000000000);
  assert.equal(vault.info(withExpiry(second, 4102444800)).tokenExpiries.Work, 4102444800000);
  assert.equal(vault.info(active()).tokenExpiries.Work, undefined);
  const metadata=fs.readdirSync(path.join(root,"profiles")).filter(name=>name.endsWith(".info")).map(name=>fs.readFileSync(path.join(root,"profiles",name),"utf8")).join("");
  assert.equal(metadata.includes("fixture"),false);
  const count=secrets.size;
  await vault.remove("Work");
  assert.equal(secrets.size,count-1);
  assert.deepEqual(active(),second);
  assert.equal(vault.info(active()).activeState,"unsaved");
  if (process.platform !== "win32") assert.equal(fs.statSync(auth).mode & 0o777, 0o600);
  console.log("PASS macOS account records, alias conflicts, refreshed credentials, and closed-app write guard");
} finally {
  fs.rmSync(root, {recursive:true, force:true});
}
