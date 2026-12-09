import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const permissionManager = readFileSync(
  new URL("../app/src/main/java/com/nexora/superapp/PermissionManager.kt", import.meta.url),
  "utf8"
);
const mainActivity = readFileSync(
  new URL("../app/src/main/java/com/nexora/superapp/MainActivity.kt", import.meta.url),
  "utf8"
);

test("Android Permission Manager denies operations outside the explicit allowlist", () => {
  assert.match(permissionManager, /private val allowedOperations = mapOf\(/);
  assert.match(
    permissionManager,
    /allowedOperations\[module\]\?\.contains\(action\) != true/
  );
  assert.match(permissionManager, /throw SecurityException\(/);
});

test("Android native operations are explicitly listed in the central policy", () => {
  for (const [module, action] of [
    ["device", "read_basic_status"],
    ["apps", "list_launcher_apps"],
    ["files", "open_document_picker"],
    ["settings", "open_app_settings"],
    ["audit", "read_summary"],
    ["platform", "run_self_test"],
    ["link_manager", "copy_link"],
    ["link_manager", "share_link"],
    ["deep_link", "open_route"]
  ]) {
    assert.match(
      permissionManager,
      new RegExp(`"${module}" to setOf\\([^\\n]*"${action}"`)
    );
  }
});

test("deep links and clipboard/share actions pass through Permission Manager", () => {
  assert.match(mainActivity, /permissionManager\.resolveDeepLinkRoute\(route\)/);
  assert.match(mainActivity, /permissionManager\.track\("link_manager", "copy_link"\)/);
  assert.match(mainActivity, /permissionManager\.track\("link_manager", "share_link"\)/);
  assert.match(mainActivity, /permissionManager\.track\("platform", "run_self_test"\)/);
});
