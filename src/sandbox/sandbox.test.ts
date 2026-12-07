import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkNearbySecrets,
  findPairedPortal,
  stepHostileEntities,
  stepLivingEcosystem,
} from './ecosystem';
import { BASE_ELEMENTS, combineElements } from './elements';
import { isValidWorldId, WorldRoomStore } from './roomStore';
import {
  addItemToInventory,
  applyArmorMitigation,
  buildProgressionGoals,
  canCraftRecipe,
  computeArmorDefense,
  countItemInInventory,
  CRAFTING_RECIPES,
  craftRecipe,
  createEmptyEquipment,
  createStarterInventory,
  getHarvestDropsForObject,
} from './survivalData';
import { TILE_SIZE } from './types';
import {
  applySculptStamp,
  generateOpenWorld,
  getDimensionData,
  getTerrainAt,
  isWalkableTerrain,
  isWaterTerrain,
  migrateWorldData,
} from './worldGen';

test('procedural open world is deterministic, walkable at spawn, and populates all 6 biomes, 4 dimensions, and 6 secrets', () => {
  const w1 = generateOpenWorld({ id: 'test-1', name: 'Realm A', seed: 12345, preset: 'balanced', mode: 'survival' });
  const w2 = generateOpenWorld({ id: 'test-1', name: 'Realm A', seed: 12345, preset: 'balanced', mode: 'survival' });

  assert.equal(w1.terrain.length, w1.width * w1.height);
  assert.deepEqual(w1.terrain, w2.terrain);
  assert.equal(w1.secrets.length, 6);
  assert.equal(w1.mode, 'survival');

  const spawnTile = getTerrainAt(w1, Math.floor(w1.spawnX / TILE_SIZE), Math.floor(w1.spawnY / TILE_SIZE));
  assert.equal(isWalkableTerrain(spawnTile), true);

  const terrainSet = new Set(w1.terrain);
  assert.equal(terrainSet.has('grass'), true);
  assert.equal(terrainSet.has('sand'), true);
  assert.equal(terrainSet.has('snow'), true);
  assert.equal(terrainSet.has('crystal_floor'), true);
  assert.equal(terrainSet.has('obsidian'), true);
  assert.equal(terrainSet.has('shallow_water'), true);

  // All 4 dimensions are generated with walkable spawns, ores, chests, and bosses in Hell & Aether
  const cavern = getDimensionData(w1, 'cavern');
  const hell = getDimensionData(w1, 'hell');
  const aether = getDimensionData(w1, 'aether');
  assert.ok(cavern.objects.some((o) => o.elementId.includes('vein')));
  assert.ok(hell.hostiles.some((h) => h.isBoss && h.archetype === 'boss_ashen_overlord'));
  assert.ok(aether.hostiles.some((h) => h.isBoss && h.archetype === 'boss_aether_leviathan'));
  assert.ok(w1.objects.some((o) => o.elementId === 'chest'));
  assert.ok(w1.objects.some((o) => o.elementId === 'cavern_portal'));
});

test('migrateWorldData upgrades legacy single-dimension worlds cleanly into 4-dimension worlds', () => {
  const fresh = generateOpenWorld({ id: 'legacy-1', name: 'Legacy', seed: 42, preset: 'balanced' });
  const legacyLike = { ...fresh, mode: undefined, dimensions: undefined, defeatedBosses: undefined } as unknown as typeof fresh;
  const migrated = migrateWorldData(legacyLike);
  assert.equal(migrated.mode, 'survival');
  assert.ok(migrated.dimensions?.cavern);
  assert.ok(migrated.dimensions?.hell);
  assert.ok(migrated.dimensions?.aether);
  assert.ok(Array.isArray(migrated.defeatedBosses));
});

test('survival inventory, armor mitigation, harvesting, hand/workbench/furnace crafting, and progression goals work end-to-end', () => {
  const inv = createStarterInventory();
  assert.ok(countItemInInventory(inv, 'wood_log') >= 4);

  const planksRecipe = CRAFTING_RECIPES.find((r) => r.id === 'r_planks')!;
  assert.equal(canCraftRecipe(inv, planksRecipe, false, false), true);
  assert.equal(craftRecipe(inv, planksRecipe, false, false), true);
  assert.ok(countItemInInventory(inv, 'planks') >= 4);

  // Workbench recipe requires hand station -> craftable now
  const wbRecipe = CRAFTING_RECIPES.find((r) => r.id === 'r_workbench')!;
  assert.equal(craftRecipe(inv, wbRecipe, false, false), true);
  assert.ok(countItemInInventory(inv, 'workbench') >= 1);

  // Smelting Iron Ingot requires Furnace proximity
  addItemToInventory(inv, 'iron_ore', 3);
  addItemToInventory(inv, 'coal', 2);
  const smeltIron = CRAFTING_RECIPES.find((r) => r.id === 'r_smelt_iron')!;
  assert.equal(canCraftRecipe(inv, smeltIron, true, false), false);
  assert.equal(canCraftRecipe(inv, smeltIron, false, true), true);
  assert.equal(craftRecipe(inv, smeltIron, false, true), true);
  assert.equal(countItemInInventory(inv, 'iron_ingot'), 1);

  // Armor defense & mitigation
  const eq = createEmptyEquipment();
  eq.helmet = 'iron_helmet';
  eq.chestplate = 'iron_chest';
  eq.boots = 'iron_boots';
  const def = computeArmorDefense(eq);
  assert.ok(def >= 8);
  assert.ok(applyArmorMitigation(10, def) < 10);

  // Harvesting ore veins yields expected raw materials
  const drops = getHarvestDropsForObject('crystal_vein');
  assert.ok(drops.some((d) => d.itemId === 'crystal_shard'));

  // Progression goals track milestones
  const goals = buildProgressionGoals({
    inventory: inv,
    equipment: eq,
    visitedDimensions: new Set(['overworld', 'cavern']),
    defeatedBosses: ['boss_ashen_overlord'],
    discoveredCount: 25,
    hasPlacedWorkbench: true,
    hasPlacedFurnace: true,
  });
  assert.equal(goals.length, 9);
  assert.equal(goals.find((g) => g.id === 'g_enter_cavern')?.completed, true);
  assert.equal(goals.find((g) => g.id === 'g_boss_ash')?.completed, true);
});

test('curated crafting recipes work commutatively and unlock materials, structures, creatures, portals, and wonders', () => {
  const steamAB = combineElements('water', 'fire');
  const steamBA = combineElements('fire', 'water');
  assert.ok(steamAB && steamBA);
  assert.equal(steamAB.element.id, 'steam');
  assert.equal(steamBA.element.id, 'steam');
  assert.equal(steamAB.isCurated, true);

  assert.equal(combineElements('sand', 'fire')?.element.id, 'glass');
  assert.equal(combineElements('earth', 'life')?.element.id, 'tree');
  assert.equal(combineElements('aether', 'crystal')?.element.id, 'portal');
  assert.equal(combineElements('obsidian', 'fire')?.element.id, 'hell_portal');
  assert.equal(combineElements('aether', 'portal')?.element.id, 'aether_portal');
  assert.equal(combineElements('pyramid', 'gold')?.element.id, 'sun_temple');
  assert.equal(combineElements('lava', 'life')?.element.id, 'dragon');
});

test('emergent infinite synthesis produces deterministic bilingual placeable creations for arbitrary pairs', () => {
  const r1 = combineElements('windmill', 'phoenix');
  const r2 = combineElements('phoenix', 'windmill');
  assert.ok(r1 && r2);
  assert.equal(r1.isCurated, false);
  assert.equal(r1.element.id, r2.element.id);
  assert.equal(r1.element.isSynthesized, true);
  assert.ok(r1.element.name.en.length > 2);
  assert.ok(r1.element.name.ar.length > 2);
  assert.ok(r1.element.description.en.length > 5);
  assert.ok(r1.element.description.ar.length > 5);
  assert.ok(BASE_ELEMENTS.water.name.ar.length > 0);
});

test('sculpt stamps terraform terrain and place natural or ruin objects cleanly', () => {
  const w = generateOpenWorld({ id: 'flat-test', name: 'Flat', seed: 99, preset: 'flat', mode: 'creative' });
  const initialObjects = w.objects.length;

  const oasis = applySculptStamp(w, 'oasis', 20, 20, 777);
  assert.ok(oasis.tiles.length > 0);
  assert.ok(oasis.objects.length >= 2);
  assert.equal(getTerrainAt(w, 20, 20), 'shallow_water');
  assert.ok(w.objects.length > initialObjects);
});

test('living ecosystem keeps aquatic fish in water, pairs portals, unlocks secrets once, and steps bosses safely', () => {
  const w = generateOpenWorld({ id: 'eco-test', name: 'Eco', seed: 42108, preset: 'balanced', mode: 'survival' });
  const fish = w.creatures.find((c) => c.elementId === 'fish');
  assert.ok(fish, 'World should contain at least one fish');

  for (let i = 0; i < 40; i++) {
    stepLivingEcosystem(w, 0.05, w.spawnX, w.spawnY, false);
  }
  const fishTile = getTerrainAt(w, Math.floor(fish.x / TILE_SIZE), Math.floor(fish.y / TILE_SIZE));
  assert.equal(isWaterTerrain(fishTile), true);

  // Boss AI steps cleanly in Hell dimension
  const hell = getDimensionData(w, 'hell');
  const boss = hell.hostiles.find((h) => h.isBoss)!;
  assert.ok(boss);
  const res = stepHostileEntities(hell, 0.1, boss.x + 120, boss.y, true);
  assert.ok(Array.isArray(res.spawnedProjectiles));

  // Portal pairing
  const p1 = { id: 'p1', elementId: 'portal', x: 400, y: 400, scale: 1, lit: true, variant: 0 };
  const p2 = { id: 'p2', elementId: 'portal', x: 2400, y: 2400, scale: 1, lit: true, variant: 0 };
  w.objects.push(p1, p2);
  assert.equal(findPairedPortal(w, p1)?.id, 'p2');

  // Secret discovery
  const secret = w.secrets[0];
  const found = checkNearbySecrets(w, secret.x, secret.y);
  assert.equal(found?.id, secret.id);
  assert.equal(checkNearbySecrets(w, secret.x, secret.y), null);
});

test('WorldRoomStore validates IDs, supports Survival & Creative modes, and syncs dimension-scoped mutations & bosses', () => {
  assert.equal(isValidWorldId('sunlit-realm'), true);
  assert.equal(isValidWorldId('../etc/passwd'), false);
  assert.equal(isValidWorldId('bad/id'), false);

  const store = new WorldRoomStore(undefined, false);
  assert.equal(store.getWorld('sunlit-realm')?.mode, 'survival');
  assert.equal(store.getWorld('creative-atelier')?.mode, 'creative');

  const created = store.createWorld({ name: 'Co-op Survival', seed: 555, preset: 'archipelago', mode: 'survival' });
  assert.equal(created.mode, 'survival');
  assert.ok(store.getWorld(created.id));
  assert.equal(store.getWorldByRoomCode(created.roomCode)?.id, created.id);

  // Dimension-scoped object placement idempotency (in Cavern)
  const obj = { id: 'cavern-torch-1', elementId: 'torch', x: 1000, y: 1000, scale: 1, lit: true, variant: 0 };
  assert.ok(store.addObjectIdempotent(created, obj, 'cavern'));
  assert.equal(store.addObjectIdempotent(created, obj, 'cavern'), null);
  assert.ok(getDimensionData(created, 'cavern').objects.some((o) => o.id === 'cavern-torch-1'));

  // Chest loot idempotency & persistent storage sanitization
  const chest = created.objects.find((o) => o.elementId === 'chest');
  assert.ok(chest);
  assert.equal(store.markChestLooted(created, chest.id, 'overworld'), true);
  assert.equal(store.markChestLooted(created, chest.id, 'overworld'), false);
  const stored = store.setChestStorage(
    created,
    chest.id,
    [{ itemId: 'iron_sword', count: 1, durability: 80 }, { itemId: 'wood_log', count: 16 }, { itemId: '', count: -3 }],
    'overworld',
  );
  assert.ok(stored);
  assert.equal(stored.length, 18);
  assert.equal(stored[0]?.itemId, 'iron_sword');
  assert.equal(stored[1]?.count, 16);
  assert.equal(stored[2], null);

  // Boss damage (capped per hit) & defeat sync in Hell
  const hellBoss = getDimensionData(created, 'hell').hostiles.find((h) => h.isBoss)!;
  let dmgRes = store.damageHostile(created, hellBoss.id, 100, 'hell');
  while (dmgRes && !dmgRes.defeated) {
    dmgRes = store.damageHostile(created, hellBoss.id, 100, 'hell');
  }
  assert.ok(dmgRes);
  assert.equal(dmgRes.defeated, true);
  assert.equal(dmgRes.archetype, 'boss_ashen_overlord');
  assert.equal(created.defeatedBosses?.includes('boss_ashen_overlord'), true);

  // Discovery sync
  const newly = store.unlockDiscovery(created, 'glass');
  assert.equal(newly, true);
  assert.equal(store.unlockDiscovery(created, 'glass'), false);

  // Tile delta validation rejects unknown terrains and applies valid new dimension terrains
  const applied = store.applyTileDeltas(
    created,
    [
      { tx: 10, ty: 10, terrain: 'hell_ash' },
      { tx: 11, ty: 11, terrain: 'invalid_tile' as never },
    ],
    'hell',
  );
  assert.equal(applied.length, 1);
  assert.equal(applied[0].terrain, 'hell_ash');

  // Dimension-unique wildlife & dormant survival portal gating
  assert.ok(created.creatures.some((c) => c.elementId === 'sheep'));
  assert.ok(getDimensionData(created, 'cavern').creatures.some((c) => c.elementId === 'crystal_beetle'));
  assert.ok(getDimensionData(created, 'hell').creatures.some((c) => c.elementId === 'magma_hound'));
  const starterPortal = created.objects.find((o) => o.elementId === 'cavern_portal');
  assert.ok(starterPortal);
  assert.equal(starterPortal.lit, false);
});
