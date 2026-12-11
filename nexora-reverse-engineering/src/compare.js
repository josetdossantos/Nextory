function indexBy(items, keyFn) {
  return new Map(items.map(item => [keyFn(item), item]));
}

export function compareReports(before, after) {
  if (before?.schema !== "nexora.apk-analysis.v1" || after?.schema !== "nexora.apk-analysis.v1") {
    throw new Error("Comparação exige dois relatórios nexora.apk-analysis.v1.");
  }
  const oldComponents = indexBy(before.manifest.components ?? [], c => c.type + ":" + c.name);
  const newComponents = indexBy(after.manifest.components ?? [], c => c.type + ":" + c.name);
  const addedComponents = [], removedComponents = [], changedComponents = [];
  for (const [key, item] of newComponents) {
    if (!oldComponents.has(key)) addedComponents.push(item);
    else {
      const old = oldComponents.get(key);
      const fields = ["exported","permission","process","authorities","targetActivity","intentFilters"];
      const changes = fields.filter(field => old[field] !== item[field]).map(field => ({ field, before: old[field], after: item[field] }));
      if (changes.length) changedComponents.push({ type: item.type, name: item.name, changes });
    }
  }
  for (const [key, item] of oldComponents) if (!newComponents.has(key)) removedComponents.push(item);

  const oldPermissions = new Set((before.manifest.permissions ?? []).map(p => p.name));
  const newPermissions = new Set((after.manifest.permissions ?? []).map(p => p.name));
  const addedPermissions = [...newPermissions].filter(p => !oldPermissions.has(p)).sort();
  const removedPermissions = [...oldPermissions].filter(p => !newPermissions.has(p)).sort();
  const oldM = before.manifest, newM = after.manifest;
  const metadataChanges = ["packageName","versionCode","versionCodeMajor","versionName","compileSdkVersion","usesSdk"]
    .filter(key => JSON.stringify(oldM[key]) !== JSON.stringify(newM[key]))
    .map(key => ({ field: key, before: oldM[key], after: newM[key] }));

  return {
    schema: "nexora.apk-diff.v1",
    generatedAt: new Date().toISOString(),
    before: { filename: before.artifact.filename, sha256: before.artifact.sha256 },
    after: { filename: after.artifact.filename, sha256: after.artifact.sha256 },
    summary: {
      addedComponents: addedComponents.length, removedComponents: removedComponents.length,
      changedComponents: changedComponents.length, addedPermissions: addedPermissions.length,
      removedPermissions: removedPermissions.length, metadataChanges: metadataChanges.length
    },
    changes: { addedComponents, removedComponents, changedComponents, addedPermissions, removedPermissions, metadataChanges }
  };
}
